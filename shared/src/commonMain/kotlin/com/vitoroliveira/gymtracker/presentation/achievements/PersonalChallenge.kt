package com.vitoroliveira.gymtracker.presentation.achievements

import kotlinx.datetime.LocalDate
import kotlinx.datetime.daysUntil

/** Desafio pessoal de 30 dias (#592, porte de `web/src/insights.ts`). O progresso sai do histórico; o desafio fica no aparelho. */
enum class ChallengeKind(val title: String, val target: Int, val unit: String) {
    WORKOUTS("12 treinos em 30 dias", 12, "treinos"),
    DAYS("20 dias ativos em 30", 20, "dias"),
    VOLUME("20 toneladas em 30 dias", 20, "t")
}

const val CHALLENGE_DAYS = 30

data class ChallengeStatus(val progress: Int, val target: Int, val daysLeft: Int, val done: Boolean, val expired: Boolean) {
    val fraction: Float get() = (progress.toFloat() / target).coerceIn(0f, 1f)
}

/**
 * [workouts] = o dia de cada treino (um item por treino); [volume] = (dia, kg da série).
 * Vale do dia [start] (incluído) até 30 dias depois.
 */
fun challengeStatus(kind: ChallengeKind, start: LocalDate, workouts: List<LocalDate>, volume: List<Pair<LocalDate, Double>>, today: LocalDate): ChallengeStatus {
    fun inside(d: LocalDate) = start.daysUntil(d) in 0 until CHALLENGE_DAYS
    val progress = when (kind) {
        ChallengeKind.WORKOUTS -> workouts.count(::inside)
        ChallengeKind.DAYS -> workouts.filter(::inside).distinct().size
        ChallengeKind.VOLUME -> (volume.filter { inside(it.first) }.sumOf { it.second } / 1000).toInt()
    }
    val done = progress >= kind.target
    val left = (CHALLENGE_DAYS - start.daysUntil(today)).coerceAtLeast(0)
    return ChallengeStatus(progress, kind.target, left, done, expired = !done && left == 0)
}
