// Histórico de um backup JSON do GymTracker (#538) no mesmo formato da planilha, para usar o mesmo importador (não repete
// treino do mesmo minuto e dá para desfazer). Aceita o arquivo do app (série com `workouts` embutido e `exercise_id`) e o da web
// (`workout_id` e o nome em `exercise`).

package com.vitoroliveira.gymtracker.presentation.importcsv

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlin.time.Instant

private fun JsonElement?.obj(): JsonObject? = this as? JsonObject
private fun JsonElement?.list(): List<JsonObject> = (this as? JsonArray)?.mapNotNull { it as? JsonObject }.orEmpty()
private fun JsonObject.text(key: String): String? = (this[key] as? JsonPrimitive)?.contentOrNull?.takeIf { it.isNotBlank() }
private fun ms(iso: String?): Long? = iso?.let { runCatching { Instant.parse(it).toEpochMilliseconds() }.getOrNull() }

private class Row(val order: Long, val number: Int, val set: CsvSet)

/** @throws IllegalArgumentException com a mensagem que a tela mostra. */
fun historyFromBackup(text: String): CsvFile {
    val root = runCatching { Json.parseToJsonElement(text) }.getOrNull().obj()
    require(root != null) { "O arquivo não é um JSON válido." }
    require(root.text("app") == "GymTracker") { "Este arquivo não é um backup do GymTracker." }
    require((root.text("version")?.toIntOrNull() ?: 99) <= 1) { "Versão de backup desconhecida. Atualize o app." }

    val exercises = root["exercises"].list().mapNotNull { e -> e.text("id")?.let { id -> e.text("name")?.let { id to it } } }.toMap()
    val groups = root["groups"].list().mapNotNull { g -> g.text("id")?.let { id -> g.text("name")?.let { id to it } } }.toMap()

    var skipped = 0
    val sets = mutableMapOf<String, MutableList<Row>>()
    for (s in root["sets"].list()) {
        val workout = s.text("workout_id") ?: s["workouts"].obj()?.text("id")
        val name = (s.text("exercise") ?: exercises[s.text("exercise_id")])?.replace(Regex("\\s+"), " ")?.trim()
        val reps = s.text("reps")?.toIntOrNull() ?: 0
        val kg = s.text("weight_kg")?.toDoubleOrNull() ?: 0.0
        if (workout == null || name.isNullOrEmpty() || reps <= 0 || reps > 10000 || kg < 0 || kg > 9999) { skipped++; continue }
        sets.getOrPut(workout) { mutableListOf() }
            .add(Row(ms(s.text("completed_at")) ?: 0L, s.text("set_number")?.toIntOrNull() ?: 0, CsvSet(name.take(80), reps, kg, false)))
    }

    val workouts = root["workouts"].list().mapNotNull { w ->
        val id = w.text("id") ?: return@mapNotNull null
        val start = ms(w.text("started_at")) ?: return@mapNotNull null
        val rows = sets[id] ?: return@mapNotNull null // treino sem série não entra
        val end = ms(w.text("finished_at"))
        // sem fim (treino que ficou aberto): estima 3 min por série
        val finish = if (end != null && end > start) end else start + rows.size * 180_000L
        CsvWorkout(
            start, finish, w.text("notes").orEmpty().take(500),
            rows.sortedWith(compareBy({ it.order }, { it.number })).map { it.set },
            groupName = w.text("muscle_group_name") ?: groups[w.text("muscle_group_id")]
        )
    }.sortedBy { it.startedAtMs }

    require(workouts.isNotEmpty()) { "O backup não tem treinos com séries." }
    return CsvFile("GymTracker", "kg", workouts, skipped)
}
