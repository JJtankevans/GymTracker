package com.vitoroliveira.gymtracker.ui.achievements

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AssistChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.presentation.achievements.ChallengeKind
import com.vitoroliveira.gymtracker.presentation.achievements.challengeStatus
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard
import kotlinx.datetime.LocalDate

/** Um desafio de 30 dias por vez (#592): escolher, acompanhar e desistir. Guardado só neste aparelho. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ChallengeCard(workouts: List<LocalDate>, volume: List<Pair<LocalDate, Double>>?, today: LocalDate) {
    val context = LocalContext.current
    val prefs = remember { context.applicationContext.getSharedPreferences("gymtracker_challenge", Context.MODE_PRIVATE) }
    var saved by remember { mutableStateOf(prefs.getString("current", null)) }
    // "TIPO|AAAA-MM-DD"; algo ilegível vira "sem desafio"
    val current = saved?.split('|')?.takeIf { it.size == 2 }?.let { (k, d) ->
        val kind = ChallengeKind.entries.firstOrNull { it.name == k }
        val start = runCatching { LocalDate.parse(d) }.getOrNull()
        if (kind != null && start != null) kind to start else null
    }
    fun store(value: String?) { saved = value; prefs.edit().putString("current", value).apply() }

    ThemedCard(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Desafio de 30 dias", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            val cs = MaterialTheme.colorScheme
            if (current == null) {
                Text("Escolha um. Vale a partir de hoje.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    // sem o volume (falha de rede) o desafio de toneladas não é oferecido: mostraria 0 errado
                    ChallengeKind.entries.filter { it != ChallengeKind.VOLUME || volume != null }.forEach { kind ->
                        AssistChip(onClick = { store("${kind.name}|$today") }, label = { Text(kind.title) })
                    }
                }
            } else {
                val (kind, start) = current
                Text(kind.title, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold)
                if (kind == ChallengeKind.VOLUME && volume == null) {
                    Text("Não consegui carregar o volume agora.", style = MaterialTheme.typography.bodySmall, color = cs.onSurfaceVariant)
                } else {
                    val s = challengeStatus(kind, start, workouts, volume.orEmpty(), today)
                    LinearProgressIndicator(progress = { s.fraction }, modifier = Modifier.fillMaxWidth().height(8.dp))
                    Text(
                        "${s.progress.coerceAtMost(s.target)} de ${s.target} ${kind.unit} · " + when {
                            s.done -> "desafio concluído!"
                            s.expired -> "o prazo acabou"
                            s.daysLeft == 1 -> "último dia"
                            else -> "faltam ${s.daysLeft} dias"
                        },
                        style = MaterialTheme.typography.bodyMedium, color = cs.onSurfaceVariant
                    )
                }
                TextButton(onClick = { store(null) }) { Text(if (challengeStatus(kind, start, workouts, volume.orEmpty(), today).let { it.done || it.expired }) "Escolher outro" else "Desistir") }
            }
        }
    }
}
