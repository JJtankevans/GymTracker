package com.vitoroliveira.gymtracker.ui.workout

import androidx.compose.foundation.layout.Column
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

/** Nota do exercício: fica à vista no cartão; um toque abre para escrever. Grava enquanto digita. */
@Composable
fun ExerciseNote(exerciseId: String?) {
    val context = LocalContext.current
    var text by remember(exerciseId) { mutableStateOf(NoteStore.get(context, exerciseId)) }
    var editing by rememberSaveable(exerciseId) { mutableStateOf(false) }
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
            TextButton(onClick = { editing = false }) { Text("Pronto") }
        } else {
            if (text.isNotBlank()) Text(text, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            TextButton(onClick = { editing = true }) { Text(if (text.isBlank()) "Adicionar nota" else "Editar nota") }
        }
    }
}
