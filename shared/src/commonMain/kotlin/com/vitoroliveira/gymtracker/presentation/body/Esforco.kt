package com.vitoroliveira.gymtracker.presentation.body

import com.vitoroliveira.gymtracker.data.catalog.ExerciseCatalog
import kotlin.math.roundToInt
import kotlin.time.Duration.Companion.days
import kotlin.time.Instant
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.daysUntil
import kotlinx.datetime.minus
import kotlinx.datetime.plus
import kotlinx.datetime.toLocalDateTime

/**
 * Esforço, sono e fadiga (porte de `web/src/insights.ts`, `training.ts` e `wellness.ts`).
 * RPE, cadência e bem-estar ficam guardados só no aparelho; aqui entram já prontos, para as contas serem puras.
 */
data class Wellness(val sleepH: Int? = null, val energy: Int? = null)

private fun monday(d: LocalDate): LocalDate = d.minus(d.dayOfWeek.ordinal, DateTimeUnit.DAY)

private fun AnalysisSet.workoutDay(zone: TimeZone): LocalDate = (startedAt ?: at).toLocalDateTime(zone).date

// ───────── intensidade (RPE) por semana ─────────
data class IntensityWeek(val start: LocalDate, val avgRpe: Double?, val rated: Int, val hard: Int)

fun intensityByWeek(sets: List<AnalysisSet>, rpe: Map<String, Int>, today: LocalDate, zone: TimeZone, n: Int = 4): List<IntensityWeek> {
    val cur = monday(today)
    val sum = IntArray(n); val rated = IntArray(n); val hard = IntArray(n)
    for (s in sets) {
        val v = s.setId?.let { rpe[it] } ?: continue
        if (v <= 0) continue
        val i = n - 1 - monday(s.workoutDay(zone)).daysUntil(cur) / 7
        if (i < 0 || i >= n) continue
        sum[i] += v; rated[i]++; if (v >= 9) hard[i]++
    }
    return List(n) { i ->
        IntensityWeek(cur.minus((n - 1 - i) * 7, DateTimeUnit.DAY), if (rated[i] > 0) sum[i].toDouble() / rated[i] else null, rated[i], hard[i])
    }
}

/** Fadiga acumulada: as duas últimas semanas com RPE médio ≥ 8,5. */
fun fatigued(weeks: List<IntensityWeek>): Boolean = weeks.size >= 2 && weeks.takeLast(2).all { (it.avgRpe ?: 0.0) >= 8.5 }

// ───────── fadiga semanal (RPE + sono + energia) ─────────
data class FatigueWeek(val start: LocalDate, val avgRpe: Double?, val avgSleep: Double?, val avgEnergy: Double?, val score: Int?)

/** Por semana (a atual por último); [FatigueWeek.score] vai de 0 a 100 (mais alto = mais cansado). */
fun fatigueWeeks(sets: List<AnalysisSet>, rpe: Map<String, Int>, wellness: Map<LocalDate, Wellness>, today: LocalDate, zone: TimeZone, n: Int = 6): List<FatigueWeek> {
    val cur = monday(today)
    val r = List(n) { mutableListOf<Int>() }; val sl = List(n) { mutableListOf<Int>() }; val en = List(n) { mutableListOf<Int>() }
    fun idx(d: LocalDate) = n - 1 - monday(d).daysUntil(cur) / 7
    for (s in sets) {
        val v = s.setId?.let { rpe[it] } ?: continue
        val i = idx(s.workoutDay(zone))
        if (v > 0 && i in 0 until n) r[i].add(v)
    }
    for ((day, w) in wellness) {
        val i = idx(day)
        if (i !in 0 until n) continue
        w.sleepH?.takeIf { it > 0 }?.let { sl[i].add(it) }
        w.energy?.takeIf { it > 0 }?.let { en[i].add(it) }
    }
    return List(n) { i ->
        val ar = r[i].takeIf { it.isNotEmpty() }?.average()
        val asl = sl[i].takeIf { it.isNotEmpty() }?.average()
        val ae = en[i].takeIf { it.isNotEmpty() }?.average()
        val parts = listOfNotNull(
            ar?.let { (it - 6) / 4 * 100 },                        // RPE 6→0, 10→100
            asl?.let { (9 - it.coerceIn(5.0, 9.0)) / 4 * 100 },    // sono 9 h→0, 5 h→100
            ae?.let { (5 - it) / 4 * 100 }                         // energia 5→0, 1→100
        )
        FatigueWeek(cur.plus((i - (n - 1)) * 7, DateTimeUnit.DAY), ar, asl, ae, if (parts.isEmpty()) null else parts.average().roundToInt())
    }
}

// ───────── energia × desempenho ─────────
data class EnergyCompare(val highDays: Int, val lowDays: Int, val highVolumeKg: Double, val lowVolumeKg: Double)

/** Volume médio por treino nos dias de energia alta (≥ 4) e baixa (≤ 2). Precisa de pelo menos 2 treinos em cada grupo. */
fun energyCompare(sets: List<AnalysisSet>, wellness: Map<LocalDate, Wellness>, zone: TimeZone): EnergyCompare? {
    val hi = mutableListOf<Double>(); val lo = mutableListOf<Double>()
    for ((_, list) in sets.filter { it.workoutId != null }.groupBy { it.workoutId }) {
        val first = list.minBy { it.startedAt ?: it.at }
        val e = wellness[first.workoutDay(zone)]?.energy ?: continue
        val volume = list.sumOf { it.reps * it.kg }
        if (e >= 4) hi.add(volume) else if (e in 1..2) lo.add(volume)
    }
    if (hi.size < 2 || lo.size < 2) return null
    return EnergyCompare(hi.size, lo.size, hi.average(), lo.average())
}

// ───────── tempo sob tensão por músculo ─────────
data class MuscleTut(val muscle: String?, val seconds: Int)

/** TUT (reps × soma da cadência) dos últimos [days] dias por músculo; só entram séries com cadência registrada. */
fun weeklyTutByMuscle(sets: List<AnalysisSet>, tempoOf: (String) -> List<Int>?, now: Instant, days: Int = 7): List<MuscleTut> {
    val from = now - days.days
    val by = LinkedHashMap<String?, Int>()
    for (s in sets) {
        if (s.at < from || s.at > now) continue
        val tempo = s.setId?.let(tempoOf) ?: continue
        val muscle = ExerciseCatalog.find(s.exercise)?.muscle?.label
        by[muscle] = (by[muscle] ?: 0) + maxOf(0, s.reps) * tempo.sum()
    }
    return by.entries.map { MuscleTut(it.key, it.value) }.sortedByDescending { it.seconds }
}
