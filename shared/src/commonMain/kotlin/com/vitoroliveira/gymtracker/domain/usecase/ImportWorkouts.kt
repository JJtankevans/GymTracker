// Grava no banco o que veio da planilha (#589), com as regras de web/src/importApply.ts: só acrescenta; treino que já existe no
// mesmo minuto não entra de novo; um lote que falha é apagado inteiro (nada de treino pela metade); o que entrou pode ser desfeito.

package com.vitoroliveira.gymtracker.domain.usecase

import com.vitoroliveira.gymtracker.domain.repository.ImportExercise
import com.vitoroliveira.gymtracker.domain.repository.ImportRepository
import com.vitoroliveira.gymtracker.domain.repository.ImportSetRow
import com.vitoroliveira.gymtracker.domain.repository.ImportWorkoutRow
import com.vitoroliveira.gymtracker.presentation.importcsv.CsvFile
import com.vitoroliveira.gymtracker.presentation.importcsv.newOnes
import com.vitoroliveira.gymtracker.presentation.importcsv.normName
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext
import kotlin.time.Instant

data class ImportResult(
    val workouts: Int = 0,
    val sets: Int = 0,
    val exercises: Int = 0,
    val repeated: Int = 0,
    val error: String? = null,
    /** Séries de aquecimento gravadas: o app marca no aparelho. */
    val warmupSetIds: List<String> = emptyList()
)

private const val BATCH = 20

private fun iso(ms: Long) = Instant.fromEpochMilliseconds(ms).toString()

class ImportWorkouts(private val repo: ImportRepository) {

    /**
     * [match]: nome da planilha → id existente, ou "" para criar um exercício com esse nome.
     * [remember] recebe os treinos que podem ter sido gravados, ANTES de gravar (o que ficar pela metade ainda dá para desfazer).
     */
    suspend operator fun invoke(
        file: CsvFile,
        match: Map<String, String>,
        newId: () -> String,
        remember: (List<String>) -> Unit,
        onProgress: (done: Int, total: Int) -> Unit = { _, _ -> },
        /** nome do grupo normalizado → id, para o treino voltar no grupo certo. */
        groups: Map<String, String> = emptyMap()
    ): ImportResult {
        val me = repo.userId() ?: throw IllegalStateException("Sessão expirada. Entre de novo.")
        val have = repo.startsBetween(iso(file.workouts.first().startedAtMs - 60_000), iso(file.workouts.last().startedAtMs + 60_000))
            .mapNotNull { runCatching { Instant.parse(it).toEpochMilliseconds() }.getOrNull() }
        val list = newOnes(file.workouts, have)
        var out = ImportResult(repeated = file.workouts.size - list.size)
        if (list.isEmpty()) return out

        // exercícios que faltam (um por nome, mesmo que a planilha escreva de dois jeitos)
        val ids = mutableMapOf<String, String>()
        val created = LinkedHashMap<String, ImportExercise>()
        for (name in list.flatMap { w -> w.sets.map { it.exercise } }.distinct()) {
            val existing = match[name].orEmpty()
            ids[name] = existing.ifEmpty {
                created.getOrPut(normName(name)) { ImportExercise(newId(), me, name, defaultSets = 3, defaultReps = 10) }.id
            }
        }
        if (created.isNotEmpty()) repo.insertExercises(created.values.toList())
        out = out.copy(exercises = created.size)

        val done = mutableListOf<String>()
        for (chunk in list.chunked(BATCH)) {
            val batch = chunk.map { it to newId() }
            val warmups = mutableListOf<String>()
            val rows = batch.flatMap { (w, id) ->
                val count = mutableMapOf<String, Int>()
                val step = (w.finishedAtMs - w.startedAtMs) / (w.sets.size + 1)
                w.sets.mapIndexed { k, s ->
                    val exerciseId = ids.getValue(s.exercise)
                    val n = (count[exerciseId] ?: 0) + 1
                    count[exerciseId] = n
                    val setId = newId()
                    if (s.warmup) warmups.add(setId)
                    ImportSetRow(setId, id, exerciseId, n, s.reps, s.kg, iso(w.startedAtMs + step * (k + 1)))
                }
            }
            val batchIds = batch.map { it.second }
            remember(done + batchIds)
            try {
                // já nasce finalizado: o feed só publica quando um treino é finalizado por atualização, então nada vai para lá
                repo.insertWorkouts(batch.map { (w, id) -> ImportWorkoutRow(id, me, iso(w.startedAtMs), iso(w.finishedAtMs), w.title.ifBlank { null }, w.groupName?.let { groups[normName(it)] }) })
                repo.insertSets(rows)
            } catch (e: Exception) {
                // vale também se a tela fechar no meio: apaga o lote antes de sair
                val cleaned = withContext(NonCancellable) { runCatching { repo.deleteWorkouts(batchIds) }.isSuccess }
                if (cleaned) remember(done.toList())
                if (e is CancellationException) throw e
                var message = e.message ?: "falha ao gravar"
                if (!cleaned) message += ". Podem ter ficado treinos incompletos: use \"Desfazer a última importação\" antes de tentar de novo"
                return out.copy(error = message)
            }
            done.addAll(batchIds)
            out = out.copy(workouts = out.workouts + batch.size, sets = out.sets + rows.size, warmupSetIds = out.warmupSetIds + warmups)
            onProgress(out.workouts, list.size)
        }
        return out
    }

    /** Apaga os treinos da última importação. Os exercícios criados ficam. */
    suspend fun undo(ids: List<String>): Int {
        ids.chunked(BATCH * 5).forEach { repo.deleteWorkouts(it) }
        return ids.size
    }
}
