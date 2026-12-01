package com.vitoroliveira.gymtracker.presentation.achievements

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.vitoroliveira.gymtracker.domain.repository.ProfileRepository
import com.vitoroliveira.gymtracker.domain.repository.SocialRepository
import com.vitoroliveira.gymtracker.domain.repository.WorkoutRepository
import com.vitoroliveira.gymtracker.presentation.toUserMessage
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.minus
import kotlinx.datetime.TimeZone
import kotlinx.datetime.atStartOfDayIn
import kotlinx.datetime.toLocalDateTime
import kotlin.coroutines.cancellation.CancellationException
import kotlin.time.Clock
import kotlin.time.Instant

data class AchievementsUiState(
    val isLoading: Boolean = true,
    val achievements: List<Achievement> = emptyList(),
    val errorMessage: String? = null,
    /** Dados do desafio de 30 dias: o dia de cada treino, (dia, kg) das séries recentes (null = não carregou) e hoje. */
    val workoutDays: List<LocalDate> = emptyList(),
    val recentVolume: List<Pair<LocalDate, Double>>? = null,
    val today: LocalDate? = null
) {
    val unlockedCount: Int get() = achievements.count { it.unlocked }
}

class AchievementsViewModel(
    private val workouts: WorkoutRepository,
    private val profiles: ProfileRepository,
    private val social: SocialRepository? = null,
    private val zone: TimeZone = TimeZone.currentSystemDefault(),
    private val clock: Clock = Clock.System
) : ViewModel() {
    private val _state = MutableStateFlow(AchievementsUiState())
    val state: StateFlow<AchievementsUiState> = _state.asStateFlow()

    init { load() }

    fun load() {
        viewModelScope.launch {
            _state.value = _state.value.copy(isLoading = true, errorMessage = null)
            try {
                val sessions = workouts.getHistory().mapNotNull { w ->
                    val start = w.startedAt?.let { runCatching { Instant.parse(it) }.getOrNull() } ?: return@mapNotNull null
                    val end = w.finishedAt?.let { runCatching { Instant.parse(it) }.getOrNull() }
                    SessionInfo(start.toLocalDateTime(zone), end?.let { (it - start).inWholeMinutes })
                }
                val dates = sessions.map { it.start.date }
                // os extras abaixo são opcionais: se falharem, a família correspondente só não aparece
                val goal = optional { profiles.getCurrentProfile().weeklyGoal } ?: 3
                val volume = optional { social?.let { s -> s.profileStats(s.currentUserId())?.volumeKg } }
                val records = optional { workouts.getRecordsSummary().size }
                val today = clock.now().toLocalDateTime(zone).date
                val monthStart = LocalDate(today.year, today.month, 1)
                // uma busca só atende o selo do mês e o desafio: desde o começo do mês ou 31 dias atrás, o que for mais antigo
                val since = minOf(monthStart, today.minus(31, DateTimeUnit.DAY))
                val recent = optional {
                    workouts.getSetsSince(since.atStartOfDayIn(zone).toString()).mapNotNull { s ->
                        val at = s.workouts?.startedAt?.let { runCatching { Instant.parse(it) }.getOrNull() } ?: return@mapNotNull null
                        at.toLocalDateTime(zone).date to s.reps * s.weightKg
                    }
                }
                val monthVolume = recent?.filter { it.first >= monthStart }?.sumOf { it.second }
                _state.value = AchievementsUiState(
                    isLoading = false,
                    achievements = Achievements.compute(AchievementInput(dates, goal, volume, records, sessions, today, monthVolume)),
                    workoutDays = dates, recentVolume = recent, today = today
                )
            } catch (e: Exception) {
                if (e is CancellationException) throw e
                _state.value = AchievementsUiState(isLoading = false, errorMessage = e.toUserMessage("Erro ao carregar as conquistas"))
            }
        }
    }

    private suspend fun <T> optional(block: suspend () -> T?): T? =
        try { block() } catch (e: Exception) { if (e is CancellationException) throw e; null }
}
