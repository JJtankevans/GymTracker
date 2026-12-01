package com.vitoroliveira.gymtracker.presentation.achievements

import kotlinx.datetime.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class PersonalChallengeTest {
    private val start = LocalDate(2026, 11, 1)
    private fun d(day: Int, month: Int = 11) = LocalDate(2026, month, day)

    @Test fun contaSoDentroDosTrintaDias() {
        val dates = listOf(d(31, 10), d(1), d(1), d(15), d(30), d(1, 12))
        val w = challengeStatus(ChallengeKind.WORKOUTS, start, dates, emptyList(), d(20))
        assertEquals(4, w.progress)
        assertEquals(11, w.daysLeft)
        assertFalse(w.done || w.expired)
        assertEquals(3, challengeStatus(ChallengeKind.DAYS, start, dates, emptyList(), d(20)).progress)
    }

    @Test fun volumeEmToneladasEPrazoVencido() {
        val v = listOf(d(2) to 12_500.0, d(3) to 7_600.0, d(2, 12) to 99_000.0)
        val ok = challengeStatus(ChallengeKind.VOLUME, start, emptyList(), v, d(10))
        assertEquals(20, ok.progress)
        assertTrue(ok.done)
        val late = challengeStatus(ChallengeKind.WORKOUTS, start, listOf(d(2)), emptyList(), d(1, 12))
        assertTrue(late.expired)
        assertEquals(0, late.daysLeft)
    }
}
