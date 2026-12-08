package com.vitoroliveira.gymtracker.presentation.schedule

import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.LocalTime
import kotlinx.datetime.atTime
import kotlinx.datetime.plus

/**
 * Próximo lembrete de treino (#566): o primeiro dia da agenda (ISO, 1 = segunda) cujo horário ainda não passou.
 * Com [trainedToday], hoje fica de fora. Null se a agenda está vazia.
 */
fun nextReminder(planDays: Set<Int>, now: LocalDateTime, hour: Int, minute: Int, trainedToday: Boolean = false): LocalDateTime? {
    val at = LocalTime(hour, minute)
    for (offset in 0..7) {
        val date = now.date.plus(offset, DateTimeUnit.DAY)
        if (date.dayOfWeek.ordinal + 1 !in planDays) continue
        val candidate = date.atTime(at)
        if (offset == 0 && (trainedToday || candidate <= now)) continue
        return candidate
    }
    return null
}
