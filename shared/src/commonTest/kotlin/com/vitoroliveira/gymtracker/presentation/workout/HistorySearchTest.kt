package com.vitoroliveira.gymtracker.presentation.workout

import kotlin.test.Test
import kotlin.test.assertEquals

class HistorySearchTest {
    private val sets = listOf(
        HistorySet("Supino Inclinado", 8, 42.5, "2026-12-01T10:03:00Z"),
        HistorySet("Supino Reto", 10, 40.0, "2026-12-01T10:01:00Z"),
        HistorySet("Supino Reto", 10, 40.0, "2026-12-01T10:02:00Z"),
        HistorySet("Elevação Lateral", 12, 8.0, "2026-12-01T10:04:00Z"),
    )

    @Test
    fun acha_sem_ligar_para_acento_e_na_ordem_em_que_foi_feito() {
        assertEquals(listOf(10, 10, 8), setsMatching(sets, " SUPINO ").map { it.reps })
        assertEquals(listOf(12), setsMatching(sets, "elevacao").map { it.reps })
        assertEquals(emptyList(), setsMatching(sets, "   "))
        assertEquals(emptyList(), setsMatching(sets, "agachamento"))
    }

    @Test
    fun descreve_juntando_series_iguais() {
        assertEquals("2 séries de 10 × 40 kg · 8 × 42,5 kg", describeSets(setsMatching(sets, "supino")))
    }
}
