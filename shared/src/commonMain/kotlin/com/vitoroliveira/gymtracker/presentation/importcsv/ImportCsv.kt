// Leitura da planilha exportada por outros apps (#589): Hevy e Strong. Mesmas regras de web/src/importCsv.ts.
// Só interpreta o arquivo; quem grava é domain/usecase/ImportWorkouts.kt. As datas vêm sem fuso: valem como horário do aparelho.

package com.vitoroliveira.gymtracker.presentation.importcsv

import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toInstant
import kotlin.math.roundToInt
import kotlin.math.roundToLong

data class CsvSet(val exercise: String, val reps: Int, val kg: Double, val warmup: Boolean)
data class CsvWorkout(
    val startedAtMs: Long,
    val finishedAtMs: Long,
    val title: String,
    val sets: List<CsvSet>,
    /** Grupo do treino (só o backup do próprio app traz). */
    val groupName: String? = null
)
data class CsvFile(
    val source: String,
    /** null = o arquivo não diz a unidade da carga: a pessoa escolhe. */
    val unit: String?,
    val workouts: List<CsvWorkout>,
    /** linhas deixadas de fora (cardio, descanso, sem repetições ou sem data). */
    val skipped: Int
)

const val LB_TO_KG = 0.45359237

private val accents = mapOf(
    'á' to 'a', 'à' to 'a', 'â' to 'a', 'ã' to 'a', 'ä' to 'a', 'é' to 'e', 'ê' to 'e', 'è' to 'e', 'ë' to 'e',
    'í' to 'i', 'î' to 'i', 'ì' to 'i', 'ï' to 'i', 'ó' to 'o', 'ô' to 'o', 'õ' to 'o', 'ò' to 'o', 'ö' to 'o',
    'ú' to 'u', 'û' to 'u', 'ù' to 'u', 'ü' to 'u', 'ç' to 'c', 'ñ' to 'n'
)

fun normName(s: String): String =
    s.lowercase().map { accents[it] ?: it }.joinToString("").replace(Regex("\\s+"), " ").trim()

/** CSV com aspas, quebras de linha dentro de aspas e separador vírgula ou ponto e vírgula. */
fun parseRows(text: String): List<List<String>> {
    val t = text.removePrefix("﻿")
    val first = t.substringBefore('\n')
    val sep = if (first.count { it == ';' } > first.count { it == ',' }) ';' else ','
    val rows = mutableListOf<List<String>>()
    var row = mutableListOf<String>()
    val cell = StringBuilder()
    var quoted = false
    var i = 0
    while (i < t.length) {
        val c = t[i]
        when {
            quoted -> when {
                c != '"' -> cell.append(c)
                i + 1 < t.length && t[i + 1] == '"' -> { cell.append('"'); i++ }
                else -> quoted = false
            }
            c == '"' -> quoted = true
            c == sep -> { row.add(cell.toString()); cell.clear() }
            c == '\n' -> { row.add(cell.toString()); rows.add(row); row = mutableListOf(); cell.clear() }
            c != '\r' -> cell.append(c)
        }
        i++
    }
    if (cell.isNotEmpty() || row.isNotEmpty()) { row.add(cell.toString()); rows.add(row) }
    return rows.filter { r -> r.any { it.isNotBlank() } }
}

private val months = mapOf(
    "jan" to 1, "feb" to 2, "fev" to 2, "mar" to 3, "apr" to 4, "abr" to 4, "may" to 5, "mai" to 5, "jun" to 6, "jul" to 7,
    "aug" to 8, "ago" to 8, "sep" to 9, "set" to 9, "oct" to 10, "out" to 10, "nov" to 11, "dec" to 12, "dez" to 12
)
private val isoDate = Regex("""^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?""")
private val wordDate = Regex("""^(\d{1,2})(?: de)? ([A-Za-zç]{3})[a-zç]*\.?(?: de)? (\d{4}),? (\d{1,2}):(\d{2})""")

/** "2023-01-05 18:00:00" (Strong) ou "28 Mar 2025, 17:29" (Hevy). Data impossível (31/02) devolve null. */
fun parseDate(value: String): LocalDateTime? {
    val v = value.trim()
    fun build(y: Int, mo: Int, d: Int, h: Int, mi: Int, s: Int) =
        if (y <= 1990) null else runCatching { LocalDateTime(y, mo, d, h, mi, s) }.getOrNull()
    isoDate.find(v)?.let { m ->
        val g = m.groupValues
        return build(g[1].toInt(), g[2].toInt(), g[3].toInt(), g[4].toIntOrNull() ?: 12, g[5].toIntOrNull() ?: 0, g[6].toIntOrNull() ?: 0)
    }
    val m = wordDate.find(v) ?: return null
    val g = m.groupValues
    val month = months[g[2].lowercase()] ?: return null
    return build(g[3].toInt(), month, g[1].toInt(), g[4].toInt(), g[5].toInt(), 0)
}

/** "1h 5m", "45m", "3600" (segundos) → milissegundos, ou 0. */
fun parseDuration(value: String): Long {
    val v = value.trim()
    if (v.isNotEmpty() && v.all { it.isDigit() }) return (v.toLongOrNull() ?: 0L) * 1000
    fun part(unit: String) = Regex("(\\d+)\\s*$unit").find(v)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
    return ((part("h") * 60 + part("m(?!s)")) * 60 + part("s")) * 1000
}

private fun num(s: String?): Double? {
    val v = s?.trim().orEmpty()
    if (v.isEmpty()) return null
    return (if (',' in v && '.' !in v) v.replace(',', '.') else v).toDoubleOrNull()?.takeIf { it.isFinite() }
}

private fun cents(v: Double) = (v * 100).roundToLong() / 100.0

private class Group(val start: Long, val end: Long?, val duration: Long, val title: String, val sets: MutableList<CsvSet> = mutableListOf())

/** @throws IllegalArgumentException com a mensagem que a tela mostra. */
fun parseWorkoutCsv(text: String, zone: TimeZone = TimeZone.currentSystemDefault()): CsvFile {
    val rows = parseRows(text)
    require(rows.size >= 2) { "A planilha está vazia." }
    val head = rows[0].map { it.trim().lowercase() }
    fun col(vararg names: String) = head.indexOfFirst { it in names }
    val hevy = col("exercise_title") >= 0 && col("start_time") >= 0
    val strong = col("exercise name") >= 0 && col("date") >= 0
    require(hevy || strong) { "Não reconheci a planilha. Use o CSV exportado pelo Hevy ou pelo Strong." }

    val cStart = if (hevy) col("start_time") else col("date")
    val cEnd = if (hevy) col("end_time") else -1
    val cTitle = if (hevy) col("title") else col("workout name")
    val cEx = if (hevy) col("exercise_title") else col("exercise name")
    val cReps = col("reps")
    val cKg = if (hevy) col("weight_kg") else col("weight (kg)")
    val cLb = if (hevy) col("weight_lbs") else col("weight (lbs)", "weight (lb)")
    val cPlain = if (hevy) -1 else col("weight")
    val cType = if (hevy) col("set_type") else -1
    val cOrder = if (hevy) -1 else col("set order")
    val cDur = if (hevy) -1 else col("duration", "workout duration", "duration (sec)")
    val cUnit = if (hevy) -1 else col("weight unit")
    require(cReps >= 0) { "A planilha não tem a coluna de repetições." }

    var unit: String? = if (cKg >= 0) "kg" else if (cLb >= 0) "lb" else null
    if (unit == null && cUnit >= 0) {
        val u = rows[1].getOrNull(cUnit).orEmpty().lowercase()
        unit = if (u.startsWith("lb")) "lb" else if (u.startsWith("kg")) "kg" else null
    }
    val weight = if (cKg >= 0) cKg else if (cLb >= 0) cLb else cPlain
    val factor = if (unit == "lb") LB_TO_KG else 1.0

    fun ms(d: LocalDateTime) = d.toInstant(zone).toEpochMilliseconds()
    val groups = LinkedHashMap<String, Group>()
    var skipped = 0
    for (r in rows.drop(1)) {
        fun at(i: Int) = if (i >= 0) r.getOrNull(i).orEmpty() else ""
        val start = parseDate(at(cStart))
        val exercise = at(cEx).replace(Regex("\\s+"), " ").trim()
        val reps = num(at(cReps))?.roundToInt() ?: 0
        val order = at(cOrder).trim()
        val raw = num(at(weight))
        val kg = cents(if (raw != null && raw > 0) raw * factor else 0.0)
        if (start == null || exercise.isEmpty() || reps <= 0 || reps > 10000 || kg > 9999 || order.contains("rest", ignoreCase = true)) { skipped++; continue }
        val title = at(cTitle).trim()
        val startMs = ms(start)
        val group = groups.getOrPut("$startMs|$title") {
            Group(startMs, if (cEnd >= 0) parseDate(at(cEnd))?.let(::ms) else null, if (cDur >= 0) parseDuration(at(cDur)) else 0L, title)
        }
        val type = (if (cType >= 0) at(cType) else order).trim().lowercase()
        group.sets.add(CsvSet(exercise.take(80), reps, kg, type == "warmup" || type == "w"))
    }

    val workouts = groups.values.sortedBy { it.start }.map { w ->
        // o banco exige fim depois do início; sem duração no arquivo, estima 3 min por série
        val span = if (w.end != null) w.end - w.start else w.duration
        val length = if (span > 0 && span < 12 * 3_600_000L) span else w.sets.size * 180_000L
        CsvWorkout(w.start, w.start + length, w.title.take(500), w.sets)
    }
    require(workouts.isNotEmpty()) { "Nenhuma série com repetições foi encontrada na planilha." }
    return CsvFile(if (hevy) "Hevy" else "Strong", unit, workouts, skipped)
}

/** Converte para kg um arquivo sem unidade que a pessoa disse estar em libras. */
fun CsvFile.inPounds(): CsvFile =
    copy(unit = "lb", workouts = workouts.map { w -> w.copy(sets = w.sets.map { it.copy(kg = cents(it.kg * LB_TO_KG)) }) })

fun CsvFile.exerciseNames(): List<String> =
    workouts.flatMap { w -> w.sets.map { it.exercise } }.distinct().sortedBy(::normName)

/** Nome da planilha → id do exercício que já existe (sem acento e sem diferenciar maiúsculas), ou "" para criar. */
fun autoMatch(file: CsvFile, mine: List<Pair<String, String>>): Map<String, String> {
    val byName = mine.associate { (id, name) -> normName(name) to id }
    return file.exerciseNames().associateWith { byName[normName(it)].orEmpty() }
}

/** Treinos da planilha que ainda não estão no histórico (comparados pelo minuto em que começaram). */
fun newOnes(workouts: List<CsvWorkout>, existingStartsMs: List<Long>): List<CsvWorkout> {
    val have = existingStartsMs.map { it / 60_000 }.toSet()
    return workouts.filter { it.startedAtMs / 60_000 !in have }
}
