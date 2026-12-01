package com.vitoroliveira.gymtracker.presentation.body

import com.vitoroliveira.gymtracker.data.catalog.ExerciseCatalog
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.daysUntil
import kotlinx.datetime.minus
import kotlinx.datetime.toLocalDateTime
import kotlin.math.roundToInt
import kotlin.time.Instant

/** Mais análises da web levadas ao app (`web/src/recap.ts` e `insights.ts`): semana × semana, volume por exercício e variações. */

private fun monday(d: LocalDate): LocalDate = d.minus(d.dayOfWeek.ordinal, DateTimeUnit.DAY)

/** Cada par é (semana atual, semana anterior). */
data class WeekCompare(val workouts: Pair<Int, Int>, val sets: Pair<Int, Int>, val volumeKg: Pair<Double, Double>) {
    val isEmpty: Boolean get() = sets.first == 0 && sets.second == 0
}

fun compareWeeks(points: List<AnalysisSet>, now: Instant, zone: TimeZone): WeekCompare {
    val cur = monday(now.toLocalDateTime(zone).date)
    val prev = cur.minus(7, DateTimeUnit.DAY)
    // a semana é a do começo do treino (a primeira série dele), como na web; sem id, cada série vale pela própria data
    val starts = points.filter { it.workoutId != null }.groupBy { it.workoutId!! }.mapValues { (_, s) -> s.minOf { it.at } }
    fun weekOf(s: AnalysisSet) = monday((s.workoutId?.let { starts[it] } ?: s.at).toLocalDateTime(zone).date)
    val a = points.filter { weekOf(it) == cur }
    val b = points.filter { weekOf(it) == prev }
    fun count(l: List<AnalysisSet>) = l.mapNotNull { it.workoutId }.distinct().size
    fun volume(l: List<AnalysisSet>) = l.sumOf { it.reps * it.kg }
    return WeekCompare(count(a) to count(b), a.size to b.size, volume(a) to volume(b))
}

/** Variação em % (null quando não há base de comparação). */
fun percentChange(current: Double, previous: Double): Int? =
    if (previous <= 0.0) null else ((current - previous) / previous * 100).roundToInt()

/** Exercícios com carga nas últimas [weeks] semanas, do maior volume para o menor. */
fun exercisesByVolume(points: List<AnalysisSet>, now: Instant, zone: TimeZone, weeks: Int = 8, limit: Int = 8): List<String> {
    val first = monday(now.toLocalDateTime(zone).date).minus((weeks - 1) * 7, DateTimeUnit.DAY)
    return points.filter { it.kg > 0 && it.at.toLocalDateTime(zone).date >= first }
        .groupBy { it.exercise }.mapValues { (_, s) -> s.sumOf { it.reps * it.kg } }
        .entries.sortedByDescending { it.value }.take(limit).map { it.key }
}

/** Volume (kg) de um exercício por semana nas últimas [n] semanas (a atual por último). */
fun exerciseWeeklyVolume(points: List<AnalysisSet>, exercise: String, now: Instant, zone: TimeZone, n: Int = 8): List<Double> {
    val cur = monday(now.toLocalDateTime(zone).date)
    val out = MutableList(n) { 0.0 }
    for (s in points) {
        if (s.exercise != exercise) continue
        val week = monday(s.at.toLocalDateTime(zone).date)
        val i = n - 1 - week.daysUntil(cur) / 7
        if (week <= cur && i in 0 until n) out[i] += s.reps * s.kg
    }
    return out
}

/** Variações do mesmo músculo para sair do platô: primeiro as de outro equipamento. Vazio se o exercício não está no catálogo. */
fun variationsFor(exercise: String, n: Int = 3): List<String> {
    val cur = ExerciseCatalog.find(exercise) ?: return emptyList()
    val same = ExerciseCatalog.all.filter { it.muscle == cur.muscle && it.name != cur.name }
    return (same.filter { it.equipment != cur.equipment } + same.filter { it.equipment == cur.equipment }).take(n).map { it.name }
}

/** Séries por equipamento (#590), do mais usado para o menos; o que não está no catálogo conta como "Outros". */
fun equipmentSets(points: List<AnalysisSet>): List<Pair<String, Int>> =
    points.groupingBy { ExerciseCatalog.find(it.exercise)?.equipment?.label ?: "Outros" }.eachCount()
        .entries.sortedByDescending { it.value }.map { it.key to it.value }

/** Tendência do peso e quando a meta chega (#586). [weeksLeft] é null quando o peso está parado ou indo para o outro lado. */
data class WeightProjection(val perWeek: Double, val weeksLeft: Double?, val epochDay: Int?)

/** Reta de mínimos quadrados dos últimos [days] dias; [entries] = (dia desde 1970, kg). Precisa de 3 registros. */
fun projectWeight(entries: List<Pair<Int, Double>>, goalKg: Double, today: Int, days: Int = 56): WeightProjection? {
    val pts = entries.filter { it.first >= today - days }
    if (pts.size < 3) return null
    val mt = pts.sumOf { it.first.toDouble() } / pts.size
    val mk = pts.sumOf { it.second } / pts.size
    val den = pts.sumOf { (it.first - mt) * (it.first - mt) }
    if (den == 0.0) return null
    val slope = pts.sumOf { (it.first - mt) * (it.second - mk) } / den // kg por dia
    val perWeek = slope * 7
    val toGo = goalKg - (mk + slope * (today - mt))
    if (kotlin.math.abs(perWeek) < 0.02 || kotlin.math.sign(toGo) != kotlin.math.sign(perWeek)) return WeightProjection(perWeek, null, null)
    val daysLeft = toGo / slope
    return WeightProjection(perWeek, daysLeft / 7, today + daysLeft.roundToInt())
}
