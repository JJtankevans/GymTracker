package com.vitoroliveira.gymtracker.data.repository

import com.vitoroliveira.gymtracker.data.model.WorkoutSet
import com.vitoroliveira.gymtracker.domain.repository.WorkoutRepository
import com.vitoroliveira.gymtracker.presentation.viewmodel.FakeWorkoutRepository
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNotNull
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

private class HttpRequestException(message: String) : Exception(message)
private class PostgrestRestException(message: String) : Exception(message)

/** Servidor de mentira que guarda o id mandado pelo aparelho, como o Postgres. */
private class Server(val base: FakeWorkoutRepository = FakeWorkoutRepository()) : WorkoutRepository by base {
    val rows = mutableListOf<WorkoutSet>()
    var offline = false
    var refuse = false
    /** Grava e "perde" a resposta, como quando o sinal cai no meio. */
    var loseAnswer = false
    /** Roda enquanto a série está "a caminho": a pessoa mexendo durante o envio. */
    var duringAdd: (suspend () -> Unit)? = null

    private fun network() { if (offline) throw HttpRequestException("Unable to resolve host") }

    override suspend fun addSet(workoutSet: WorkoutSet): WorkoutSet {
        network()
        if (refuse) throw PostgrestRestException("new row violates row-level security policy")
        if (rows.any { it.id == workoutSet.id }) throw PostgrestRestException("duplicate key value violates unique constraint (23505)")
        rows += workoutSet
        duringAdd?.let { duringAdd = null; it() }
        if (loseAnswer) { loseAnswer = false; throw HttpRequestException("timeout") }
        return workoutSet
    }
    override suspend fun getSetsForWorkout(workoutId: String): List<WorkoutSet> { network(); return rows.filter { it.workoutId == workoutId } }
    override suspend fun updateSet(setId: String, reps: Int, weightKg: Double): WorkoutSet {
        network()
        val i = rows.indexOfFirst { it.id == setId }
        rows[i] = rows[i].copy(reps = reps, weightKg = weightKg)
        return rows[i]
    }
    override suspend fun deleteSet(setId: String) { network(); rows.removeAll { it.id == setId } }
    override suspend fun finishWorkout(workoutId: String) { network(); base.finishWorkout(workoutId) }
}

private class Memory(var value: String? = null) : SetQueueStore {
    override fun read() = value
    override fun write(value: String) { this.value = value }
}

private fun set(n: Int, workout: String = "w1") = WorkoutSet(workoutId = workout, exerciseId = "e1", setNumber = n, reps = 10, weightKg = 40.0)

class OfflineSetRepositoryTest {

    @Test fun comRedeGravaDiretoComIdEHorarioDoAparelho() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        val saved = repo.addSet(set(1))
        assertNotNull(saved.id); assertNotNull(saved.completedAt)
        assertEquals(listOf(saved), server.rows)
        assertEquals(0, repo.pending.value)
    }

    @Test fun semRedeGuardaEEnviaDepoisSemDuplicar() = runTest {
        val server = Server(); val store = Memory(); val repo = OfflineSetRepository(server, store)
        server.offline = true
        val a = repo.addSet(set(1)); val b = repo.addSet(set(2))
        assertEquals(2, repo.pending.value)
        assertTrue(server.rows.isEmpty())
        server.offline = false
        // outro processo do app: a fila sobrevive
        val again = OfflineSetRepository(server, store)
        assertEquals(2, again.pending.value)
        again.flush(); again.flush()
        assertEquals(listOf(a, b), server.rows)
        assertEquals(0, again.pending.value)
    }

    @Test fun respostaPerdidaNaoDuplica() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.loseAnswer = true
        repo.addSet(set(1))
        assertEquals(1, repo.pending.value)
        repo.flush()
        assertEquals(1, server.rows.size)
        assertEquals(0, repo.pending.value)
    }

    @Test fun enquantoHaFilaAsNovasEntramNaOrdem() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.offline = true
        repo.addSet(set(1))
        server.offline = false
        repo.addSet(set(2))
        assertEquals(listOf(1, 2), server.rows.map { it.setNumber })
    }

    @Test fun recusaDoServidorNaoViraFila() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.refuse = true
        assertFailsWith<PostgrestRestException> { repo.addSet(set(1)) }
        assertEquals(0, repo.pending.value)
    }

    @Test fun editarEApagarNaFila() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.offline = true
        val a = repo.addSet(set(1)); val b = repo.addSet(set(2))
        assertEquals(12, repo.updateSet(a.id!!, 12, 42.5).reps)
        repo.deleteSet(b.id!!)
        assertEquals(1, repo.pending.value)
        server.offline = false
        repo.flush()
        assertEquals(listOf(12 to 42.5), server.rows.map { it.reps to it.weightKg })
    }

    @Test fun retomarJuntaServidorEFila() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        repo.addSet(set(1))
        server.offline = true
        repo.addSet(set(2))
        server.offline = false
        server.refuse = true // a segunda é recusada no reenvio: continua visível no treino
        assertEquals(listOf(1, 2), repo.getSetsForWorkout("w1").map { it.setNumber })
        assertEquals(1, repo.pending.value)
    }

    @Test fun editarDuranteOEnvioNaoSePerde() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.offline = true
        val a = repo.addSet(set(1))
        server.offline = false
        server.duringAdd = { repo.updateSet(a.id!!, 12, 50.0) }
        repo.flush()
        assertEquals(12 to 50.0, server.rows.single().let { it.reps to it.weightKg })
        assertEquals(0, repo.pending.value)
    }

    @Test fun editarDepoisDeUmEnvioSemRespostaAtualizaOServidor() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.offline = true
        val a = repo.addSet(set(1))
        server.offline = false
        server.loseAnswer = true
        repo.flush() // o servidor gravou, mas a resposta não voltou
        assertEquals(1, repo.pending.value)
        repo.updateSet(a.id!!, 8, 42.5)
        repo.flush()
        assertEquals(8 to 42.5, server.rows.single().let { it.reps to it.weightKg })
        assertEquals(0, repo.pending.value)
    }

    @Test fun naoFinalizaComSerieEsperandoRede() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.offline = true
        repo.addSet(set(1))
        val error = assertFailsWith<IllegalStateException> { repo.finishWorkout("w1") }
        assertTrue("1 série esperando" in error.message!!)
        server.offline = false
        repo.finishWorkout("w1")
        assertTrue(server.base.finished)
        assertEquals(1, server.rows.size)
    }

    @Test fun descartarOTreinoLimpaAFilaDele() = runTest {
        val server = Server(); val repo = OfflineSetRepository(server, Memory())
        server.offline = true
        repo.addSet(set(1)); repo.addSet(set(1, "w2"))
        server.offline = false
        server.refuse = true
        repo.deleteWorkout("w1")
        assertEquals(1, repo.pending.value)
    }
}
