package com.vitoroliveira.gymtracker.ui.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.presentation.body.Wellness
import com.vitoroliveira.gymtracker.presentation.viewmodel.HomeUiState
import com.vitoroliveira.gymtracker.ui.components.prettyGroupName
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard
import com.vitoroliveira.gymtracker.ui.utils.formatVolume
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.TimeZone
import kotlinx.datetime.todayIn

private fun today() = kotlin.time.Clock.System.todayIn(TimeZone.currentSystemDefault())

/** Resumo da semana (#585): só de sexta a domingo, como na web. */
@Composable
fun WeekSummaryCard(state: HomeUiState) {
    val day = today().dayOfWeek
    if (day != DayOfWeek.FRIDAY && day != DayOfWeek.SATURDAY && day != DayOfWeek.SUNDAY) return
    val week = state.weekVolumeKg ?: return
    val cs = MaterialTheme.colorScheme
    ThemedCard(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Resumo da semana", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            val last = if (state.prevWeekWorkouts > 0) " (semana passada: ${state.prevWeekWorkouts} ${if (state.prevWeekWorkouts == 1) "treino" else "treinos"})" else ""
            Text(
                "${state.weeklyCount} ${if (state.weeklyCount == 1) "treino" else "treinos"}, ${state.weekSets} séries, ${formatVolume(week)}$last.",
                style = MaterialTheme.typography.bodyMedium, color = cs.onSurfaceVariant
            )
            val goal = if (state.weeklyCount >= state.weeklyGoal) "Meta batida: aproveite para planejar a próxima semana."
            else "Ainda dá tempo: faltam ${state.weeklyGoal - state.weeklyCount} para a meta."
            val next = state.suggestedGroupName?.let { " Sugestão para começar: ${prettyGroupName(it)}." }.orEmpty()
            Text(goal + next, style = MaterialTheme.typography.bodyMedium)
        }
    }
}

/** Sono e energia do dia (#587), guardados só neste aparelho. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WellnessCard() {
    val ctx = LocalContext.current
    val day = today()
    var value by remember(day) { mutableStateOf(WellnessStore.load(ctx)[day] ?: Wellness()) }
    fun save(next: Wellness) { value = next; WellnessStore.save(ctx, day, next) }
    val cs = MaterialTheme.colorScheme
    ThemedCard(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Como você está hoje?", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Text("Sono da noite (horas)", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                (5..9).forEach { h ->
                    FilterChip(value.sleepH == h, { save(value.copy(sleepH = h)) }, { Text(if (h == 5) "≤5" else if (h == 9) "9+" else "$h") })
                }
            }
            Text("Energia (1 baixa, 5 alta)", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                (1..5).forEach { e -> FilterChip(value.energy == e, { save(value.copy(energy = e)) }, { Text("$e") }) }
            }
        }
    }
}
