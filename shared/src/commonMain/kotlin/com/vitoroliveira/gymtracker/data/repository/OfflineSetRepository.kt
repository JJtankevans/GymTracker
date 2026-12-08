package com.vitoroliveira.gymtracker.data.repository

import com.vitoroliveira.gymtracker.data.model.WorkoutSet
import com.vitoroliveira.gymtracker.domain.repository.WorkoutRepository
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Clock
import kotlin.uuid.ExperimentalUuidApi
import kotlin.uuid.Uuid
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json

/** Onde a fila fica guardada no aparelho. [write] tem de falhar (lançar) se não conseguir gravar. */
interface SetQueueStore {
    fun read(): String?
    fun write(value: String)
}

/** A falha foi de rede (tentar depois) e não uma recusa do servidor. */
fun isNetworkFailure(e: Throwable): Boolean {
    val type = e::class.simpleName.orEmpty()
    if (type.endsWith("RestException")) return false // o servidor respondeu e recusou
    val text = "$type ${e.message.orEmpty()} ${e.cause?.let { it::class.simpleName }.orEmpty()} ${e.cause?.message.orEmpty()}".lowercase()
    return listOf(
        "httprequestexception", "ioexception", "timeout", "unknownhost", "unable to resolve host", "failed to connect",
        "connectexception", "socketexception", "connection abort", "connection reset", "network is unreachable", "no address associated"
    ).any { it in text }
}

private fun isDuplicate(e: Throwable) = e.message.orEmpty().let { "duplicate key" in it || "23505" in it }

/**
 * Fila de séries sem internet (#596, #345; porte de `web/src/offline.ts`). Só séries: o treino precisa ter começado com rede.
 *
 * Regras: nunca tirar uma série da fila sem o servidor confirmar (ou a pessoa apagar); o id nasce no aparelho, então
 * reenviar não duplica; o horário é o de quando a série foi registrada, não o do envio; enquanto há algo na fila de um
 * treino, as séries novas dele também entram nela (a ordem é mantida).
 */
class OfflineSetRepository(
    private val remote: WorkoutRepository,
    private val store: SetQueueStore,
    private val clock: Clock = Clock.System
) : WorkoutRepository by remote {

    private val serializer = ListSerializer(WorkoutSet.serializer())
    private val json = Json { ignoreUnknownKeys = true }
    private val access = Mutex()   // leitura e gravação da fila (curto)
    private val sending = Mutex()  // um envio por vez

    private fun read(): List<WorkoutSet> = store.read()?.let { runCatching { json.decodeFromString(serializer, it) }.getOrNull() }.orEmpty()

    private val _pending = MutableStateFlow(read().size)
    /** Quantas séries ainda esperam a rede. */
    val pending: StateFlow<Int> = _pending.asStateFlow()

    private fun write(list: List<WorkoutSet>) {
        store.write(json.encodeToString(serializer, list))
        _pending.value = list.size
    }

    private suspend fun queued(workoutId: String) = access.withLock { read().filter { it.workoutId == workoutId } }
    private suspend fun enqueue(set: WorkoutSet) = access.withLock { write(read().filter { it.id != set.id } + set) }
    /** Tira da fila; true se estava lá. */
    private suspend fun dequeue(id: String): Boolean = access.withLock {
        val list = read()
        val next = list.filter { it.id != id }
        if (next.size == list.size) false else { write(next); true }
    }

    /** Envia o que der. Para na primeira falha de rede; o que o servidor recusar continua guardado. */
    suspend fun flush() {
        sending.withLock {
            for (item in access.withLock { read() }) {
                if (access.withLock { read().none { it.id == item.id } }) continue
                var onServer: WorkoutSet? = item
                try {
                    remote.addSet(item)
                } catch (e: Exception) {
                    if (e is CancellationException) throw e
                    if (isNetworkFailure(e)) return
                    if (!isDuplicate(e)) continue // recusada: fica na fila
                    onServer = null // já estava lá, talvez com os valores de antes de uma edição
                }
                if (!settle(item.id!!, onServer)) return
            }
        }
    }

    /**
     * A série [id] chegou ao servidor com os valores de [onServer] (null = não se sabe). Leva para lá o que a pessoa mudou
     * enquanto isso (edição ou exclusão) e só então tira da fila. False se a rede caiu (fica na fila para depois).
     */
    private suspend fun settle(id: String, onServer: WorkoutSet?): Boolean {
        var known = onServer
        while (true) {
            val current = access.withLock { read().firstOrNull { it.id == id } }
            if (current == null) { // apagada enquanto era enviada: apaga também no servidor
                runCatching { remote.deleteSet(id) }
                return true
            }
            if (known != null && known.reps == current.reps && known.weightKg == current.weightKg) {
                val removed = access.withLock {
                    val list = read()
                    if (list.firstOrNull { it.id == id } == current) { write(list.filter { it.id != id }); true } else false
                }
                if (removed) return true else continue // mudou neste instante: confere de novo
            }
            try {
                remote.updateSet(id, current.reps, current.weightKg)
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                return !isNetworkFailure(e) // recusada: fica na fila e segue para a próxima
            }
            known = current
        }
    }

    @OptIn(ExperimentalUuidApi::class)
    override suspend fun addSet(workoutSet: WorkoutSet): WorkoutSet {
        val row = workoutSet.copy(
            id = workoutSet.id ?: Uuid.random().toString(),
            completedAt = workoutSet.completedAt ?: clock.now().toString()
        )
        if (queued(row.workoutId).isNotEmpty()) {
            enqueue(row)
            flush()
            return row
        }
        return try {
            remote.addSet(row)
        } catch (e: Exception) {
            if (e is CancellationException) throw e
            if (!isNetworkFailure(e)) throw e
            enqueue(row)
            row
        }
    }

    override suspend fun getSetsForWorkout(workoutId: String): List<WorkoutSet> {
        flush()
        val server = remote.getSetsForWorkout(workoutId)
        val have = server.mapNotNull { it.id }.toSet()
        return server + queued(workoutId).filter { it.id !in have }
    }

    override suspend fun updateSet(setId: String, reps: Int, weightKg: Double): WorkoutSet {
        val local = access.withLock {
            val list = read()
            val found = list.firstOrNull { it.id == setId }?.copy(reps = reps, weightKg = weightKg)
            if (found != null) write(list.map { if (it.id == setId) found else it })
            found
        }
        return local ?: remote.updateSet(setId, reps, weightKg)
    }

    override suspend fun deleteSet(setId: String) {
        if (dequeue(setId)) {
            // a gravação pode ter chegado ao servidor sem a resposta voltar
            try { remote.deleteSet(setId) } catch (e: Exception) { if (e is CancellationException) throw e }
            return
        }
        remote.deleteSet(setId)
    }

    private suspend fun requireSent(workoutId: String) {
        flush()
        val left = queued(workoutId).size
        // recusadas pelo servidor não travam o treino; as que só esperam rede, sim
        if (left > 0 && !reachable(workoutId)) {
            throw IllegalStateException("Há $left ${if (left == 1) "série esperando" else "séries esperando"} a internet. Conecte para finalizar.")
        }
    }

    private suspend fun reachable(workoutId: String): Boolean = try {
        remote.getSetsForWorkout(workoutId)
        true
    } catch (e: Exception) {
        if (e is CancellationException) throw e
        !isNetworkFailure(e)
    }

    override suspend fun finishWorkout(workoutId: String) {
        requireSent(workoutId)
        remote.finishWorkout(workoutId)
    }

    override suspend fun finishWorkoutAt(workoutId: String, finishedAtIso: String) {
        requireSent(workoutId)
        remote.finishWorkoutAt(workoutId, finishedAtIso)
    }

    override suspend fun deleteWorkout(workoutId: String) {
        remote.deleteWorkout(workoutId)
        access.withLock { write(read().filter { it.workoutId != workoutId }) }
    }
}
