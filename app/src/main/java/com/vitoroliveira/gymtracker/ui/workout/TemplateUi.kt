package com.vitoroliveira.gymtracker.ui.workout

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.data.model.MuscleGroup
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard

/** Botão "Salvar como modelo" do treino em andamento, com o pedido do nome. */
@Composable
fun SaveTemplateButton(defaultName: String, onSave: (String) -> Unit) {
    var name by remember { mutableStateOf<String?>(null) }
    var saved by remember { mutableStateOf(false) }
    TextButton(onClick = { name = defaultName; saved = false }) { Text(if (saved) "Modelo salvo" else "Salvar como modelo") }
    name?.let { current ->
        AlertDialog(
            onDismissRequest = { name = null },
            title = { Text("Salvar modelo") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Guarda as cargas, repetições, cadência e superséries de agora. Fica só neste aparelho.", style = MaterialTheme.typography.bodyMedium)
                    OutlinedTextField(value = current, onValueChange = { name = it.take(40) }, singleLine = true, label = { Text("Nome") }, modifier = Modifier.fillMaxWidth())
                }
            },
            confirmButton = { TextButton(enabled = current.isNotBlank(), onClick = { onSave(current.trim()); name = null; saved = true }) { Text("Salvar") } },
            dismissButton = { TextButton({ name = null }) { Text("Cancelar") } }
        )
    }
}

/** Seção "Meus modelos" da tela de iniciar treino; só aparecem os de grupos que ainda existem. */
@Composable
fun TemplateList(groups: List<MuscleGroup>, onStart: (WorkoutTemplate, MuscleGroup) -> Unit) {
    val context = LocalContext.current
    var templates by remember { mutableStateOf(TemplateStore.load(context)) }
    val shown = templates.mapNotNull { t -> groups.firstOrNull { it.id == t.groupId }?.let { t to it } }
    if (shown.isEmpty()) return
    Column(Modifier.fillMaxWidth().padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Meus modelos", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        shown.forEach { (t, group) ->
            ThemedCard(onClick = { onStart(t, group) }, modifier = Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.medium) {
                Row(Modifier.padding(start = 16.dp, top = 8.dp, bottom = 8.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(t.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                        Text("${t.entries.size} ${if (t.entries.size == 1) "exercício" else "exercícios"} · cargas e repetições já preenchidas", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    IconButton({ templates = TemplateStore.delete(context, t.id) }) { Icon(Icons.Default.Close, "Apagar modelo ${t.name}") }
                }
            }
        }
    }
}
