package com.vitoroliveira.gymtracker.presentation.schedule

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlinx.datetime.LocalDateTime

class NextReminderTest {
    private fun at(s: String) = LocalDateTime.parse(s)
    private val segunda = at("2026-12-07T09:00") // 07/12/2026 é segunda

    @Test fun hojeSeOHorarioAindaNaoPassou() =
        assertEquals(at("2026-12-07T18:30"), nextReminder(setOf(1, 3), segunda, 18, 30))

    @Test fun passouOHorarioVaiParaOProximoDiaDaAgenda() =
        assertEquals(at("2026-12-09T08:00"), nextReminder(setOf(1, 3), segunda, 8, 0))

    @Test fun jaTreinouHojePulaHoje() =
        assertEquals(at("2026-12-09T18:30"), nextReminder(setOf(1, 3), segunda, 18, 30, trainedToday = true))

    @Test fun umDiaSoVoltaNaSemanaSeguinte() =
        assertEquals(at("2026-12-14T08:00"), nextReminder(setOf(1), segunda, 8, 0))

    @Test fun agendaVaziaNaoLembra() = assertNull(nextReminder(emptySet(), segunda, 8, 0))
}
