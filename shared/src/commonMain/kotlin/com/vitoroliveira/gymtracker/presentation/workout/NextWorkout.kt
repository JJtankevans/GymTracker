package com.vitoroliveira.gymtracker.presentation.workout

import com.vitoroliveira.gymtracker.data.model.Exercise
import com.vitoroliveira.gymtracker.data.model.MuscleGroup
import com.vitoroliveira.gymtracker.data.model.RecentSet
import com.vitoroliveira.gymtracker.presentation.body.LoadSuggester
import com.vitoroliveira.gymtracker.data.model.Workout

/**
 * Próximo grupo da rotação (ABC...): um grupo que ainda nunca foi treinado ou, se todos já foram, o treinado há mais tempo.
 * Null quando não há o que sugerir (menos de 2 grupos ou nenhum treino com grupo ainda).
 */
fun suggestNextGroup(groups: List<MuscleGroup>, history: List<Workout>): String? {
    val ids = groups.mapNotNull { it.id }
    if (ids.size < 2) return null
    val lastByGroup = history
        .filter { it.muscleGroupId in ids && it.startedAt != null }
        .groupBy { it.muscleGroupId!! }
        .mapValues { (_, ws) -> ws.maxOf { it.startedAt!! } }
    if (lastByGroup.isEmpty()) return null
    ids.firstOrNull { it !in lastByGroup }?.let { return it }
    return lastByGroup.minByOrNull { it.value }?.key
}

/** Uma linha do treino do dia: quantas séries e repetições, e a carga sugerida (null sem histórico). */
data class PlanLine(val name: String, val sets: Int, val reps: Int, val weightKg: Double?)

/** Treino do dia (#854): os exercícios do grupo com a carga sugerida a partir da última vez de cada um. */
fun dailyPlan(exercises: List<Exercise>, recent: List<RecentSet>): List<PlanLine> = exercises.map { ex ->
    val mine = recent.filter { it.exerciseId == ex.id }
    val lastDay = mine.mapNotNull { it.workouts?.startedAt }.maxOrNull()
    val best = mine.filter { it.workouts?.startedAt == lastDay }.maxWithOrNull(compareBy<RecentSet> { it.weightKg }.thenBy { it.reps })
    val kg = best?.let { LoadSuggester.suggest(ex.name, it.weightKg, it.reps, ex.defaultReps, null, null, null)?.weightKg }
    PlanLine(ex.name, ex.defaultSets, ex.defaultReps, kg)
}
