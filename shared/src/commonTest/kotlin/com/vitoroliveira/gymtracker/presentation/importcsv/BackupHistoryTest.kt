package com.vitoroliveira.gymtracker.presentation.importcsv

import com.vitoroliveira.gymtracker.data.model.Exercise
import com.vitoroliveira.gymtracker.data.model.ExportSet
import com.vitoroliveira.gymtracker.data.model.ExportWorkout
import com.vitoroliveira.gymtracker.data.model.MuscleGroup
import com.vitoroliveira.gymtracker.data.model.Workout
import com.vitoroliveira.gymtracker.presentation.workout.buildBackupJson
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

class BackupHistoryTest {

    @Test fun leOBackupFeitoPeloApp() {
        val json = buildBackupJson(
            createdAt = "2026-12-08T00:00:00Z",
            groups = listOf(MuscleGroup(id = "g", name = "Peito")),
            exercises = listOf(Exercise(id = "e", name = "Supino reto")),
            workouts = listOf(
                Workout(id = "w2", startedAt = "2026-12-02T10:00:00+00:00", muscleGroupName = "Costas"),
                Workout(id = "w1", muscleGroupId = "g", startedAt = "2026-12-01T10:00:00+00:00", finishedAt = "2026-12-01T11:00:00+00:00", notes = "bom"),
                Workout(id = "vazio", startedAt = "2026-12-03T10:00:00+00:00")
            ),
            sets = listOf(
                ExportSet("e", 2, 8, 62.5, "2026-12-01T10:20:00+00:00", ExportWorkout(id = "w1")),
                ExportSet("e", 1, 10, 60.0, "2026-12-01T10:10:00+00:00", ExportWorkout(id = "w1")),
                ExportSet("sumiu", 1, 10, 20.0, null, ExportWorkout(id = "w1")),
                ExportSet("e", 1, 5, 80.0, null, ExportWorkout(id = "w2"))
            )
        )
        val f = historyFromBackup(json)
        assertEquals("GymTracker", f.source); assertEquals("kg", f.unit); assertEquals(1, f.skipped)
        assertEquals(listOf("Peito", "Costas"), f.workouts.map { it.groupName })
        assertEquals(listOf(10, 8), f.workouts[0].sets.map { it.reps })
        assertEquals("bom", f.workouts[0].title)
        assertEquals(60 * 60_000L, f.workouts[0].finishedAtMs - f.workouts[0].startedAtMs)
        assertEquals(180_000L, f.workouts[1].finishedAtMs - f.workouts[1].startedAtMs)
    }

    @Test fun leOBackupFeitoPelaWeb() {
        val f = historyFromBackup(
            """{"app":"GymTracker","version":1,"groups":[],"exercises":[],
               "workouts":[{"id":"w","muscle_group_id":null,"muscle_group_name":null,"started_at":"2026-12-01T10:00:00Z","finished_at":null}],
               "sets":[{"id":"s","workout_id":"w","exercise":"Remada","set_number":1,"reps":10,"weight_kg":40,"completed_at":"2026-12-01T10:05:00Z"}]}"""
        )
        assertEquals("Remada", f.workouts.single().sets.single().exercise)
        assertNull(f.workouts.single().groupName)
    }

    @Test fun recusaOutroArquivo() {
        assertTrue(assertFailsWith<IllegalArgumentException> { historyFromBackup("a,b") }.message!!.contains("JSON"))
        assertTrue(assertFailsWith<IllegalArgumentException> { historyFromBackup("{\"app\":\"outro\"}") }.message!!.contains("não é um backup"))
        assertTrue(assertFailsWith<IllegalArgumentException> { historyFromBackup("{\"app\":\"GymTracker\",\"version\":1}") }.message!!.contains("não tem treinos"))
    }
}
