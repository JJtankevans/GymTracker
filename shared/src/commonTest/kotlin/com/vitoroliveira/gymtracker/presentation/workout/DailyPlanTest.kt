package com.vitoroliveira.gymtracker.presentation.workout

import com.vitoroliveira.gymtracker.data.model.Exercise
import com.vitoroliveira.gymtracker.data.model.RecentSet
import com.vitoroliveira.gymtracker.data.model.WorkoutDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class DailyPlanTest {
    @Test
    fun usaAUltimaVezDeCadaExercicioESugereSubir() {
        val exercises = listOf(Exercise(id = "a", name = "Supino", defaultSets = 4, defaultReps = 10), Exercise(id = "b", name = "Crucifixo"))
        val recent = listOf(
            RecentSet("a", 10, 80.0, WorkoutDate("2026-11-01T10:00:00Z")),
            RecentSet("a", 10, 40.0, WorkoutDate("2026-12-01T10:00:00Z")),
        )
        val plan = dailyPlan(exercises, recent)
        assertEquals(4, plan[0].sets)
        // vale o treino mais recente (40 kg), não o recorde antigo; bateu a meta, então sobe
        assertTrue(plan[0].weightKg!! > 40.0 && plan[0].weightKg!! < 80.0)
        assertNull(plan[1].weightKg)
    }
}
