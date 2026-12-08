package com.vitoroliveira.gymtracker.presentation.workout

import com.vitoroliveira.gymtracker.data.model.WorkoutSet
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class VersusLastTest {
    private fun set(ex: String, reps: Int, kg: Double) = WorkoutSet(workoutId = "w", exerciseId = ex, setNumber = 1, reps = reps, weightKg = kg)
    private val names = mapOf("a" to "Supino", "b" to "Crucifixo", "c" to "Flexão", "d" to "Tríceps")

    @Test
    fun diz_o_que_subiu_caiu_ficou_igual_e_mudou() {
        val r = versusLast(
            "01/12",
            listOf(set("a", 10, 40.0), set("b", 12, 14.0), set("c", 15, 0.0), set("d", 10, 20.0)),
            listOf(set("a", 10, 42.5), set("b", 10, 14.0), set("c", 15, 0.0), set("x", 8, 30.0)),
            names
        )
        assertEquals(listOf("Supino: 40 kg × 10 → 42,5 kg × 10"), r.up)
        assertEquals(listOf("Crucifixo: 14 kg × 12 → 14 kg × 10"), r.down)
        assertEquals(1, r.same)
        assertEquals(1, r.fresh)
        assertEquals(1, r.skipped)
        assertEquals(768.0, r.before)
        assertEquals(805.0, r.volume)
        assertEquals(5, r.percent)
    }

    @Test
    fun sem_carga_antes_nao_inventa_porcentagem() {
        assertNull(versusLast("01/12", listOf(set("c", 10, 0.0)), listOf(set("c", 12, 0.0)), names).percent)
    }
}
