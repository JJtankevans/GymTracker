package com.vitoroliveira.gymtracker.ui.body

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.presentation.body.AnalysisSet
import com.vitoroliveira.gymtracker.presentation.body.energyCompare
import com.vitoroliveira.gymtracker.presentation.body.estimateKcal
import com.vitoroliveira.gymtracker.presentation.body.fatigueWeeks
import com.vitoroliveira.gymtracker.presentation.body.fatigued
import com.vitoroliveira.gymtracker.presentation.body.intensityByWeek
import com.vitoroliveira.gymtracker.presentation.body.weeklyTutByMuscle
import com.vitoroliveira.gymtracker.presentation.workout.countsForStats
import com.vitoroliveira.gymtracker.presentation.workout.formatTut
import com.vitoroliveira.gymtracker.presentation.workout.parseTempo
import com.vitoroliveira.gymtracker.presentation.workout.realDurationMinutes
import com.vitoroliveira.gymtracker.ui.home.WellnessStore
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard
import com.vitoroliveira.gymtracker.ui.utils.formatVolume
import com.vitoroliveira.gymtracker.ui.workout.FlagStore
import com.vitoroliveira.gymtracker.ui.workout.RpeStore
import com.vitoroliveira.gymtracker.ui.workout.TempoStore
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.toLocalDateTime
import kotlinx.datetime.todayIn

private fun num(v: Double) = if (v % 1.0 == 0.0) v.toInt().toString() else "%.1f".format(v).replace('.', ',')
private fun short(d: LocalDate) = "${d.dayOfMonth}/${d.monthNumber}"

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    ThemedCard(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            content()
        }
    }
}

@Composable
private fun Hint(text: String) = Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

@Composable
private fun Line(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodyMedium)
        Text(value, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Bold)
    }
}

/**
 * Calorias do mês, intensidade (RPE), tempo sob tensão, fadiga e energia × desempenho (porte da tela Análises da web).
 * Esforço, cadência, marcas e bem-estar vêm deste aparelho; nada disso vai para o banco.
 */
@Composable
fun EsforcoCards(points: List<AnalysisSet>, bodyKg: Double?) {
    val ctx = LocalContext.current
    val zone = remember { TimeZone.currentSystemDefault() }
    val now = remember(points) { kotlin.time.Clock.System.now() }
    val today = remember(points) { kotlin.time.Clock.System.todayIn(zone) }
    // aquecimento não entra nas contas, como na web
    val sets = remember(points) { points.filter { countsForStats(FlagStore.get(ctx, it.setId)) } }
    val rpe = remember(sets) { sets.mapNotNull { s -> s.setId?.let { id -> RpeStore.get(ctx, id).takeIf { it > 0 }?.let { id to it } } }.toMap() }
    val wellness = remember(sets) { WellnessStore.load(ctx) }

    val month = remember(sets) {
        val byWorkout = sets.filter { it.workoutId != null }.groupBy { it.workoutId }.values.filter { l ->
            val d = (l.first().startedAt ?: l.first().at).toLocalDateTime(zone).date
            d.year == today.year && d.monthNumber == today.monthNumber
        }
        byWorkout.size to byWorkout.sumOf { l -> realDurationMinutes(null, l.first().startedAt, l.map { it.at.toString() }) ?: 0L }
    }
    Section("Calorias do mês (estimativa)") {
        if (bodyKg == null) Hint("Registre seu peso acima para ver a estimativa.")
        else {
            Text("%,d kcal".format(estimateKcal(month.second.toDouble(), bodyKg)).replace(',', '.'), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Hint("${month.first} ${if (month.first == 1) "treino" else "treinos"}, ${month.second} min, peso ${num(bodyKg)} kg. Conta aproximada (musculação ≈ 5 MET); não é medição.")
        }
    }

    val intensity = remember(rpe) { intensityByWeek(sets, rpe, today, zone) }
    Section("Intensidade (esforço médio, RPE)") {
        if (intensity.all { it.avgRpe == null }) Hint("Marque o esforço das séries no treino para ver a média por semana (guardado só neste aparelho).")
        else {
            intensity.forEachIndexed { i, w ->
                val avg = w.avgRpe
                Line(
                    if (i == intensity.lastIndex) "Esta semana" else "Semana de ${short(w.start)}",
                    if (avg == null) "–" else "RPE ${num(avg)} · ${w.rated} ${if (w.rated == 1) "série" else "séries"}"
                )
            }
            Hint(if (fatigued(intensity)) "Esforço alto por duas semanas: fadiga acumulada, considere uma semana mais leve." else "Sem sinal de fadiga acumulada.")
        }
    }

    val tut = remember(sets) { weeklyTutByMuscle(sets, { id -> TempoStore.getForSet(ctx, id)?.let { parseTempo(it) } }, now) }
    Section("Tempo sob tensão (7 dias)") {
        if (tut.isEmpty()) Hint("Preencha a cadência (ex.: 3-1-2-0) nas séries para ver o tempo por músculo. Só neste aparelho.")
        else tut.forEach { Line(it.muscle ?: "Outros", formatTut(it.seconds)) }
    }

    val fatigue = remember(rpe, wellness) { fatigueWeeks(sets, rpe, wellness, today, zone) }
    Section("Fadiga semanal (esforço, sono e energia)") {
        if (fatigue.all { it.score == null }) Hint("Marque o esforço (RPE) no treino e o sono e a energia na tela inicial para ver a fadiga. Só neste aparelho.")
        else {
            fatigue.forEachIndexed { i, w ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(if (i == fatigue.lastIndex) "Esta semana" else short(w.start), Modifier.widthIn(min = 96.dp), style = MaterialTheme.typography.bodySmall)
                    LinearProgressIndicator(progress = { (w.score ?: 0) / 100f }, modifier = Modifier.weight(1f))
                    Text(w.score?.toString() ?: "–", Modifier.widthIn(min = 28.dp), style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.End)
                }
            }
            Hint("0 = descansado, 100 = muito cansado. Estimativa simples, não é diagnóstico.")
        }
    }

    val energy = remember(sets, wellness) { energyCompare(sets, wellness, zone) }
    Section("Energia × desempenho") {
        Hint(
            if (energy == null) "Registre a energia na tela inicial por alguns dias (pelo menos 2 treinos com energia alta e 2 com baixa) para ver a comparação. Guardado só neste aparelho."
            else "Em dias de energia alta (${energy.highDays} treinos) o volume médio foi ${formatVolume(energy.highVolumeKg)}; em dias de energia baixa (${energy.lowDays} treinos), ${formatVolume(energy.lowVolumeKg)}. Correlação não prova causa."
        )
    }
}
