package com.vitoroliveira.gymtracker.ui.workout

import android.content.Context
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import com.vitoroliveira.gymtracker.data.repository.OfflineSetRepository
import com.vitoroliveira.gymtracker.data.repository.SetQueueStore
import com.vitoroliveira.gymtracker.domain.repository.WorkoutRepository
import kotlinx.coroutines.delay
import org.koin.compose.koinInject

/** Fila de séries sem rede guardada nas preferências. Grava na hora (commit): a série não pode se perder se o app fechar. */
class PrefsSetQueueStore(context: Context) : SetQueueStore {
    private val prefs = context.applicationContext.getSharedPreferences("gymtracker_set_queue", Context.MODE_PRIVATE)
    override fun read(): String? = prefs.getString("sets", null)
    override fun write(value: String) {
        check(prefs.edit().putString("sets", value).commit()) { "Não consegui guardar a série no aparelho." }
    }
}

/** Reenvia sozinho o que ficou esperando: ao abrir o app e de tempos em tempos enquanto houver algo na fila. */
@Composable
fun PendingSetsSync() {
    val repository = koinInject<WorkoutRepository>() as? OfflineSetRepository ?: return
    LaunchedEffect(repository) {
        while (true) {
            if (repository.pending.value > 0) runCatching { repository.flush() }
            delay(15_000)
        }
    }
}

/** Aviso na tela do treino. */
@Composable
fun PendingSetsNotice() {
    val repository = koinInject<WorkoutRepository>() as? OfflineSetRepository ?: return
    val count by repository.pending.collectAsState()
    if (count == 0) return
    Text(
        "$count ${if (count == 1) "série guardada" else "séries guardadas"} no aparelho, esperando a internet. Vão ser enviadas sozinhas.",
        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.tertiary, modifier = Modifier.fillMaxWidth()
    )
}
