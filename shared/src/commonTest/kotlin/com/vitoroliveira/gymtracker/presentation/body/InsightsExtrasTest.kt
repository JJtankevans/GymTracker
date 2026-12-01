package com.vitoroliveira.gymtracker.presentation.body

import kotlinx.datetime.TimeZone
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlin.time.Instant

class InsightsExtrasTest {
    private val zone = TimeZone.UTC
    private val now = Instant.parse("2026-11-25T12:00:00Z") // quarta-feira
    private fun set(at: String, kg: Double, reps: Int = 10, ex: String = "Supino Reto com Barra", w: String? = at.take(10)) =
        AnalysisSet(ex, reps, kg, Instant.parse(at), w)

    @Test fun comparaSemanaAtualComAAnterior() {
        val c = compareWeeks(
            listOf(set("2026-11-23T10:00:00Z", 50.0), set("2026-11-23T10:05:00Z", 50.0), set("2026-11-22T10:00:00Z", 40.0), set("2026-11-02T10:00:00Z", 90.0)),
            now, zone
        )
        assertEquals(1 to 1, c.workouts)
        assertEquals(2 to 1, c.sets)
        assertEquals(1000.0 to 400.0, c.volumeKg)
        assertEquals(150, percentChange(c.volumeKg.first, c.volumeKg.second))
        assertNull(percentChange(10.0, 0.0))
    }

    @Test fun treinoQueViraASemanaContaNaSemanaEmQueComecou() {
        val c = compareWeeks(listOf(set("2026-11-22T23:50:00Z", 10.0, w = "x"), set("2026-11-23T00:10:00Z", 10.0, w = "x")), now, zone)
        assertEquals(0 to 1, c.workouts)
        assertEquals(0 to 2, c.sets)
    }

    @Test fun volumePorExercicioEOrdem() {
        val pts = listOf(set("2026-11-24T10:00:00Z", 10.0), set("2026-11-24T10:00:00Z", 5.0, 5, "Remada"), set("2026-09-01T10:00:00Z", 999.0, ex = "Antigo"))
        assertEquals(listOf(0.0, 0.0, 0.0, 100.0), exerciseWeeklyVolume(pts, "Supino Reto com Barra", now, zone, 4))
        assertEquals(listOf("Supino Reto com Barra", "Remada"), exercisesByVolume(pts, now, zone))
    }

    @Test fun variacoesDoMesmoMusculo() {
        val v = variationsFor("Supino Reto com Barra")
        assertTrue(v.isNotEmpty() && "Supino Reto com Barra" !in v)
        assertEquals(emptyList(), variationsFor("Exercício que não existe"))
    }
}
