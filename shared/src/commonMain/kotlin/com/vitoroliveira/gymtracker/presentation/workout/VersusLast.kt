package com.vitoroliveira.gymtracker.presentation.workout

import com.vitoroliveira.gymtracker.data.model.WorkoutSet
import kotlin.math.roundToInt

/** Treino que acabou comparado com a última vez do mesmo grupo (mesmas regras da web, `versusLast`). */
data class VersusLast(
    /** "26/11" */
    val date: String,
    val volume: Double,
    val before: Double,
    /** variação do volume em % (null se da outra vez não houve carga) */
    val percent: Int?,
    val up: List<String>,
    val down: List<String>,
    val same: Int,
    val fresh: Int,
    val skipped: Int
)

/** Força estimada (Epley); sem carga, as repetições. */
private fun score(s: WorkoutSet): Double = if (s.weightKg > 0) (if (s.reps <= 1) s.weightKg else s.weightKg * (1 + s.reps / 30.0)) else s.reps.toDouble()

private fun text(s: WorkoutSet) = if (s.weightKg > 0) "${formatKgBr(s.weightKg)} kg × ${s.reps}" else "${s.reps} reps"

fun versusLast(date: String, before: List<WorkoutSet>, now: List<WorkoutSet>, names: Map<String, String>): VersusLast {
    fun volume(l: List<WorkoutSet>) = l.sumOf { it.reps * it.weightKg }
    fun best(l: List<WorkoutSet>) = l.groupBy { it.exerciseId }.mapValues { (_, sets) -> sets.maxBy { score(it) } }
    val a = best(before)
    val b = best(now)
    val up = mutableListOf<String>()
    val down = mutableListOf<String>()
    var same = 0
    var fresh = 0
    for ((id, cur) in b) {
        val old = a[id]
        if (old == null) { fresh++; continue }
        val line = "${names[id] ?: "Exercício"}: ${text(old)} → ${text(cur)}"
        when {
            score(cur) > score(old) * 1.005 -> up.add(line)
            score(cur) < score(old) * 0.995 -> down.add(line)
            else -> same++
        }
    }
    val total = volume(now)
    val old = volume(before)
    return VersusLast(
        date = date, volume = total, before = old,
        percent = if (old > 0) (((total - old) / old) * 100).roundToInt() else null,
        up = up, down = down, same = same, fresh = fresh, skipped = a.keys.count { it !in b }
    )
}
