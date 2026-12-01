package com.vitoroliveira.gymtracker.ui.body

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.presentation.body.AnalysisSet
import com.vitoroliveira.gymtracker.presentation.body.compareWeeks
import com.vitoroliveira.gymtracker.presentation.body.exerciseWeeklyVolume
import com.vitoroliveira.gymtracker.presentation.body.exercisesByVolume
import com.vitoroliveira.gymtracker.presentation.body.percentChange
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard
import com.vitoroliveira.gymtracker.ui.utils.formatVolume
import kotlinx.datetime.TimeZone
import kotlin.time.Clock

/** "Esta semana vs. anterior" (porte da web): treinos, séries e volume lado a lado. */
@Composable
fun WeekCompareCard(points: List<AnalysisSet>) {
    val cs = MaterialTheme.colorScheme
    val week = remember(points) { compareWeeks(points, Clock.System.now(), TimeZone.currentSystemDefault()) }
    if (week.isEmpty) return
    @Composable
    fun line(label: String, now: String, before: String, delta: Int?) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(label, style = MaterialTheme.typography.bodyMedium, color = cs.onSurfaceVariant, modifier = Modifier.weight(1f))
            Text("$before → $now", style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold)
            Text(
                delta?.let { if (it > 0) "  +$it%" else "  $it%" } ?: "", style = MaterialTheme.typography.labelMedium,
                color = cs.onSurfaceVariant
            )
        }
    }
    ThemedCard(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Esta semana vs. anterior", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            line("Treinos", "${week.workouts.first}", "${week.workouts.second}", percentChange(week.workouts.first.toDouble(), week.workouts.second.toDouble()))
            line("Séries", "${week.sets.first}", "${week.sets.second}", percentChange(week.sets.first.toDouble(), week.sets.second.toDouble()))
            line("Volume", formatVolume(week.volumeKg.first), formatVolume(week.volumeKg.second), percentChange(week.volumeKg.first, week.volumeKg.second))
            Text("A semana atual ainda está em andamento.", style = MaterialTheme.typography.labelSmall, color = cs.onSurfaceVariant)
        }
    }
}

/** Volume de um exercício nas últimas 8 semanas (#580), em barras. */
@Composable
fun ExerciseVolumeCard(points: List<AnalysisSet>) {
    val cs = MaterialTheme.colorScheme
    val zone = TimeZone.currentSystemDefault()
    val names = remember(points) { exercisesByVolume(points, Clock.System.now(), zone) }
    if (names.isEmpty()) return
    var picked by rememberSaveable { mutableStateOf(names.first()) }
    val name = if (picked in names) picked else names.first()
    val weeks = remember(points, name) { exerciseWeeklyVolume(points, name, Clock.System.now(), zone) }
    val top = weeks.maxOrNull()?.takeIf { it > 0 } ?: 1.0
    ThemedCard(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Volume por exercício", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            // uma fileira só, rolável: com oito nomes compridos a lista empurrava o gráfico para fora da tela
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                names.forEach { FilterChip(selected = it == name, onClick = { picked = it }, label = { Text(it) }) }
            }
            val spoken = "Volume de $name nas últimas 8 semanas, da mais antiga à atual: " + weeks.joinToString(", ") { formatVolume(it) }
            Row(
                Modifier.fillMaxWidth().height(96.dp).semantics { contentDescription = spoken },
                horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.Bottom
            ) {
                weeks.forEachIndexed { i, v ->
                    Box(Modifier.weight(1f).fillMaxHeight(), contentAlignment = Alignment.BottomCenter) {
                        Box(
                            Modifier.fillMaxWidth().fillMaxHeight(if (v <= 0) 0.02f else (v / top).toFloat().coerceAtLeast(0.04f))
                                .background(if (i == weeks.lastIndex) cs.primary else cs.primary.copy(alpha = 0.55f), RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp))
                        )
                    }
                }
            }
            Text("Maior semana: ${formatVolume(weeks.maxOrNull() ?: 0.0)} · esta semana: ${formatVolume(weeks.last())}", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
        }
    }
}
