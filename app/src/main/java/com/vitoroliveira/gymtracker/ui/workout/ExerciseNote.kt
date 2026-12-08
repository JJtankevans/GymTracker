package com.vitoroliveira.gymtracker.ui.workout

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.speech.RecognizerIntent
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext

/** Nota do exercício: fica à vista no cartão; um toque abre para escrever (ou ditar, #607). Grava enquanto digita. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ExerciseNote(exerciseId: String?) {
    val context = LocalContext.current
    var text by remember(exerciseId) { mutableStateOf(NoteStore.get(context, exerciseId)) }
    var editing by rememberSaveable(exerciseId) { mutableStateOf(false) }

    // o ditado é o do próprio Android (a tela dele pede o microfone); o app não grava áudio nem pede permissão
    val dictate = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        if (result.resultCode != Activity.RESULT_OK) return@rememberLauncherForActivityResult
        val said = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.trim().orEmpty()
        if (said.isEmpty()) return@rememberLauncherForActivityResult
        text = (if (text.isBlank()) said else "$text $said").take(NoteStore.MAX)
        NoteStore.put(context, exerciseId, text)
    }
    fun startDictation() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Dite a nota do exercício")
        try {
            dictate.launch(intent)
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(context, "Este aparelho não tem ditado por voz.", Toast.LENGTH_SHORT).show()
        }
    }

    Column(Modifier.fillMaxWidth()) {
        if (editing) {
            // o teclado já abre no campo: sem isso eram dois toques para começar a escrever
            val focus = remember { FocusRequester() }
            LaunchedEffect(Unit) { focus.requestFocus() }
            OutlinedTextField(
                value = text,
                onValueChange = { text = it.take(NoteStore.MAX); NoteStore.put(context, exerciseId, text) },
                label = { Text("Nota (banco, pegada, ajuste)") },
                modifier = Modifier.fillMaxWidth().focusRequester(focus), maxLines = 3
            )
            FlowRow {
                TextButton(onClick = { editing = false }) { Text("Pronto") }
                TextButton(onClick = { startDictation() }) { Text("Ditar") }
            }
        } else {
            if (text.isNotBlank()) Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            FlowRow {
                TextButton(onClick = { editing = true }) { Text(if (text.isBlank()) "Adicionar nota" else "Editar nota") }
                TextButton(onClick = { startDictation() }) { Text("Ditar") }
            }
        }
    }
}
