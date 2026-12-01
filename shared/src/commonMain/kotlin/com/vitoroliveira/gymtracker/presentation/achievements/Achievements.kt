package com.vitoroliveira.gymtracker.presentation.achievements

import com.vitoroliveira.gymtracker.presentation.DashboardCalculator
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.LocalDate
import kotlinx.datetime.LocalDateTime
import kotlinx.datetime.plus

/** Uma medalha. Cada família (treinos, sequência...) tem vários níveis, um [Achievement] por nível. */
data class Achievement(
    val id: String,
    val family: AchievementFamily,
    val title: String,
    val description: String,
    val progress: Int,
    val target: Int
) {
    val unlocked: Boolean get() = progress >= target
    val fraction: Float get() = (progress.toFloat() / target).coerceIn(0f, 1f)
}

enum class AchievementFamily(val label: String) {
    WORKOUTS("Treinos"), STREAK("Dias seguidos"), WEEKS("Semanas com a meta"), VOLUME("Volume total"), RECORDS("Recordes"),
    SPECIAL("Especiais"), MONTH("Este mês")
}

/** O que a tela sabe do usuário. Null = dado indisponível (a família some em vez de mostrar 0 errado). */
data class AchievementInput(
    val workoutDates: List<LocalDate>,
    val weeklyGoal: Int,
    val totalVolumeKg: Double? = null,
    val exercisesWithRecord: Int? = null,
    /** Início (hora local) e duração de cada treino, para as medalhas especiais. Vazio = família não aparece. */
    val sessions: List<SessionInfo> = emptyList(),
    /** Hoje (fuso do aparelho). Null = sem selos do mês. */
    val today: LocalDate? = null,
    /** Volume levantado no mês corrente; null = o selo de volume do mês não aparece. */
    val monthVolumeKg: Double? = null
)

data class SessionInfo(val start: LocalDateTime, val minutes: Long?)

object Achievements {
    private val workouts = listOf(1 to "Primeiro passo", 10 to "Frequentador", 50 to "Rato de academia", 100 to "Morador da academia", 250 to "Lenda viva")
    private val streaks = listOf(3 to "Embalado", 7 to "Semana perfeita", 14 to "Imparável", 30 to "Mês de ferro")
    private val weeks = listOf(4 to "Constância", 12 to "Trimestre firme", 26 to "Meio ano no foco", 52 to "Ano de ferro")
    private val tonnes = listOf(10 to "10 toneladas", 100 to "100 toneladas", 500 to "500 toneladas", 1000 to "Mil toneladas")
    private val records = listOf(1 to "Primeiro recorde", 10 to "Colecionador de recordes", 25 to "Máquina de recordes")

    /** Maior sequência de dias seguidos com treino, em toda a história. */
    fun longestStreak(dates: List<LocalDate>): Int {
        val days = dates.distinct().sorted()
        if (days.isEmpty()) return 0
        var best = 1
        var run = 1
        for (i in 1 until days.size) {
            run = if (days[i] == days[i - 1].plus(1, DateTimeUnit.DAY)) run + 1 else 1
            best = maxOf(best, run)
        }
        return best
    }

    /** Semanas (segunda a domingo) com pelo menos [goal] treinos. */
    fun weeksMeetingGoal(dates: List<LocalDate>, goal: Int): Int =
        dates.groupingBy { DashboardCalculator.weekStart(it) }.eachCount().count { it.value >= goal.coerceAtLeast(1) }

    /** Medalhas avulsas, de um nível só: horário, duração e dia da semana dos treinos. */
    fun specials(sessions: List<SessionInfo>): List<Achievement> {
        fun special(id: String, title: String, description: String, target: Int, count: (SessionInfo) -> Boolean) =
            Achievement("SPECIAL_$id", AchievementFamily.SPECIAL, title, description, sessions.count(count), target)
        return listOf(
            special("EARLY", "Madrugador", "Comece 5 treinos antes das 7h", 5) { it.start.hour < 7 },
            special("NIGHT", "Coruja de ferro", "Comece 5 treinos depois das 21h", 5) { it.start.hour >= 21 },
            special("LONG", "Maratonista", "Faça 3 treinos de 90 minutos ou mais", 3) { (it.minutes ?: 0) >= 90 },
            special("MONDAY", "Segunda sem desculpa", "Treine em 10 segundas-feiras", 10) { it.start.dayOfWeek == DayOfWeek.MONDAY },
            special("WEEKEND", "Fim de semana sagrado", "Treine 10 vezes no sábado ou domingo", 10) {
                it.start.dayOfWeek == DayOfWeek.SATURDAY || it.start.dayOfWeek == DayOfWeek.SUNDAY
            }
        )
    }

    private val months = listOf("Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro")

    /** Selos do mês corrente (#564): treinos, dias diferentes e toneladas. Zeram a cada mês. */
    fun monthly(dates: List<LocalDate>, weeklyGoal: Int, today: LocalDate, monthVolumeKg: Double?): List<Achievement> {
        val inMonth = dates.filter { it.year == today.year && it.month == today.month }
        val name = months[today.month.ordinal]
        val target = maxOf(4, weeklyGoal * 4)
        fun badge(suffix: String, title: String, description: String, progress: Int, goal: Int) =
            Achievement("MONTH_${today.year}_${today.month.ordinal + 1}_$suffix", AchievementFamily.MONTH, title, description, progress, goal)
        return listOfNotNull(
            badge("WORKOUTS", "$name em dia", "Faça $target treinos em ${name.lowercase()}", inMonth.size, target),
            badge("DAYS", "$name constante", "Treine em 12 dias diferentes no mês", inMonth.distinct().size, 12),
            monthVolumeKg?.let { badge("VOLUME", "$name pesado", "Levante 50 toneladas no mês", (it / 1000).toInt(), 50) }
        )
    }

    fun compute(input: AchievementInput): List<Achievement> {
        fun family(f: AchievementFamily, tiers: List<Pair<Int, String>>, progress: Int, describe: (Int) -> String) =
            tiers.map { (target, title) -> Achievement("${f.name}_$target", f, title, describe(target), progress, target) }

        return buildList {
            input.today?.let { addAll(monthly(input.workoutDates, input.weeklyGoal, it, input.monthVolumeKg)) }
            addAll(family(AchievementFamily.WORKOUTS, workouts, input.workoutDates.size) {
                if (it == 1) "Termine seu primeiro treino" else "Termine $it treinos"
            })
            addAll(family(AchievementFamily.STREAK, streaks, longestStreak(input.workoutDates)) { "Treine $it dias seguidos" })
            addAll(family(AchievementFamily.WEEKS, weeks, weeksMeetingGoal(input.workoutDates, input.weeklyGoal)) {
                "Bata sua meta semanal (${input.weeklyGoal} treinos) em $it semanas"
            })
            input.totalVolumeKg?.let { kg ->
                addAll(family(AchievementFamily.VOLUME, tonnes, (kg / 1000).toInt()) { "Levante $it toneladas somando todas as séries" })
            }
            input.exercisesWithRecord?.let { n ->
                addAll(family(AchievementFamily.RECORDS, records, n) {
                    if (it == 1) "Tenha um recorde de carga registrado" else "Tenha recorde de carga em $it exercícios"
                })
            }
            if (input.sessions.isNotEmpty()) addAll(specials(input.sessions))
        }
    }
}
