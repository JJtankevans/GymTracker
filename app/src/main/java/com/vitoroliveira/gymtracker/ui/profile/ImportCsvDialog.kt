// Importar o histórico de outro app (#589), como a tela Importar da web: escolher o CSV, conferir, gravar e poder desfazer.

package com.vitoroliveira.gymtracker.ui.profile

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.vitoroliveira.gymtracker.domain.repository.ExerciseRepository
import com.vitoroliveira.gymtracker.domain.repository.MuscleGroupRepository
import com.vitoroliveira.gymtracker.presentation.importcsv.historyFromBackup
import com.vitoroliveira.gymtracker.presentation.importcsv.normName
import com.vitoroliveira.gymtracker.domain.usecase.ImportWorkouts
import com.vitoroliveira.gymtracker.presentation.importcsv.CsvFile
import com.vitoroliveira.gymtracker.presentation.importcsv.autoMatch
import com.vitoroliveira.gymtracker.presentation.importcsv.exerciseNames
import com.vitoroliveira.gymtracker.presentation.importcsv.inPounds
import com.vitoroliveira.gymtracker.presentation.importcsv.parseWorkoutCsv
import com.vitoroliveira.gymtracker.presentation.toUserMessage
import com.vitoroliveira.gymtracker.presentation.workout.SetFlag
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard
import com.vitoroliveira.gymtracker.ui.workout.FlagStore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.koin.compose.koinInject
import java.text.DateFormat
import java.util.Date
import java.util.UUID

private const val MAX_BYTES = 15_000_000L

/** Treinos da última importação, para o "Desfazer" (apagado ao sair da conta). */
object ImportStore {
    private const val PREFS = "gymtracker_import"
    private const val KEY = "last"

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    fun last(context: Context): List<String> = prefs(context).getString(KEY, "").orEmpty().split(',').filter { it.isNotBlank() }
    fun remember(context: Context, ids: List<String>) { prefs(context).edit().putString(KEY, ids.joinToString(",")).commit() }
    fun clear(context: Context) { prefs(context).edit().clear().apply() }
}

private fun Context.readCsv(uri: Uri): Pair<String, String> {
    var name = "planilha.csv"
    var size = 0L
    contentResolver.query(uri, null, null, null, null)?.use { c ->
        if (c.moveToFirst()) {
            c.getColumnIndex(OpenableColumns.DISPLAY_NAME).takeIf { it >= 0 }?.let { name = c.getString(it) ?: name }
            c.getColumnIndex(OpenableColumns.SIZE).takeIf { it >= 0 }?.let { size = c.getLong(it) }
        }
    }
    require(size <= MAX_BYTES) { "Arquivo grande demais (máximo 15 MB)." }
    val text = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
    return name to requireNotNull(text) { "Não consegui ler o arquivo." }
}

private fun plural(n: Int, one: String, many: String) = "$n ${if (n == 1) one else many}"
private fun day(ms: Long) = DateFormat.getDateInstance(DateFormat.SHORT).format(Date(ms))

@Composable
fun ImportCsvDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current.applicationContext
    val scope = rememberCoroutineScope()
    val importWorkouts: ImportWorkouts = koinInject()
    val exercises: ExerciseRepository = koinInject()
    val muscleGroups: MuscleGroupRepository = koinInject()

    var file by remember { mutableStateOf<CsvFile?>(null) }
    var fileName by remember { mutableStateOf("") }
    var mine by remember { mutableStateOf(listOf<Pair<String, String>>()) }
    var groups by remember { mutableStateOf(mapOf<String, String>()) }
    var match by remember { mutableStateOf(mapOf<String, String>()) }
    var pounds by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }
    var undoable by remember { mutableStateOf(ImportStore.last(context).size) }
    var confirmUndo by remember { mutableStateOf(false) }

    fun fail(e: Throwable) {
        if (e is CancellationException) throw e
        // as mensagens da leitura já vêm prontas; o resto (rede, banco) passa pelo tradutor do app
        error = if (e is IllegalArgumentException) e.message.orEmpty() else e.toUserMessage("Não foi possível importar")
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            busy = true; error = ""; message = ""; file = null; pounds = false
            try {
                val (name, parsed) = withContext(Dispatchers.IO) {
                    val (n, text) = context.readCsv(uri)
                    // JSON = backup do próprio app; o resto é planilha de outro app
                    n to if (text.trimStart().startsWith("{")) historyFromBackup(text) else parseWorkoutCsv(text)
                }
                mine = exercises.getAll().mapNotNull { e -> e.id?.let { it to e.name } }.sortedBy { it.second.lowercase() }
                match = autoMatch(parsed, mine)
                groups = if (parsed.workouts.any { it.groupName != null }) muscleGroups.getAll().mapNotNull { g -> g.id?.let { normName(g.name) to it } }.toMap() else emptyMap()
                fileName = name
                file = parsed
            } catch (e: Exception) { fail(e) }
            busy = false
        }
    }

    fun run(chosen: CsvFile) {
        scope.launch {
            busy = true; error = ""; message = "Gravando…"
            try {
                val r = importWorkouts(
                    if (pounds) chosen.inPounds() else chosen,
                    match,
                    newId = { UUID.randomUUID().toString() },
                    remember = { ImportStore.remember(context, it) },
                    onProgress = { done, total -> message = "Gravando $done de $total treinos…" },
                    groups = groups
                )
                r.warmupSetIds.forEach { FlagStore.put(context, it, SetFlag.WARMUP) }
                message = listOfNotNull(
                    "${plural(r.workouts, "treino importado", "treinos importados")} (${plural(r.sets, "série", "séries")})",
                    r.exercises.takeIf { it > 0 }?.let { plural(it, "exercício novo", "exercícios novos") },
                    r.repeated.takeIf { it > 0 }?.let { "${plural(it, "já estava", "já estavam")} no histórico" }
                ).joinToString(" · ") + "."
                r.error?.let { error = "A importação parou: $it. Depois, escolha o arquivo de novo para continuar de onde parou." }
                file = null
            } catch (e: Exception) { message = ""; fail(e) }
            undoable = ImportStore.last(context).size
            busy = false
        }
    }

    fun undo() {
        scope.launch {
            busy = true; error = ""
            try {
                val n = importWorkouts.undo(ImportStore.last(context))
                ImportStore.clear(context)
                message = "${plural(n, "treino apagado", "treinos apagados")}."
            } catch (e: Exception) { fail(e) }
            undoable = ImportStore.last(context).size
            busy = false
        }
    }

    // enquanto grava, não fecha: sair no meio apagaria o lote em andamento
    Dialog(onDismissRequest = { if (!busy) onDismiss() }, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            Column(
                Modifier.statusBarsPadding().navigationBarsPadding().verticalScroll(rememberScrollState()).padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Importar histórico", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f))
                    IconButton(onClick = onDismiss, enabled = !busy) { Icon(Icons.Default.Close, "Fechar") }
                }
                Text("CSV do Hevy ou do Strong, ou o backup JSON do GymTracker. Nada do que já existe é alterado.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                OutlinedButton(
                    onClick = { picker.launch(arrayOf("application/json", "text/csv", "text/comma-separated-values", "text/*", "application/vnd.ms-excel", "application/octet-stream")) },
                    enabled = !busy,
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Escolher arquivo") }
                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                if (error.isNotEmpty()) Text(error, color = MaterialTheme.colorScheme.error)
                if (message.isNotEmpty()) Text(message)

                val current = file
                if (current != null) {
                    val names = current.exerciseNames()
                    val fresh = names.count { match[it].isNullOrEmpty() }
                    val sets = current.workouts.sumOf { it.sets.size }
                    ThemedCard(Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(fileName + if (current.source == "GymTracker") " · backup do GymTracker" else " · planilha do ${current.source}", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${plural(current.workouts.size, "treino", "treinos")} · ${plural(sets, "série", "séries")}", style = MaterialTheme.typography.titleMedium)
                            val left = if (current.skipped > 0) " · ${plural(current.skipped, "linha ficou", "linhas ficaram")} de fora (cardio, descanso ou sem repetições)" else ""
                            Text("De ${day(current.workouts.first().startedAtMs)} a ${day(current.workouts.last().startedAtMs)}$left", color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (current.unit == null) {
                                Text("A planilha não diz a unidade da carga:")
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    FilterChip(selected = !pounds, onClick = { pounds = false }, label = { Text("quilos") }, enabled = !busy)
                                    FilterChip(selected = pounds, onClick = { pounds = true }, label = { Text("libras") }, enabled = !busy)
                                }
                            } else if (current.unit == "lb") Text("Cargas em libras, convertidas para kg.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    Text("Exercícios · " + if (fresh == 0) "todos já existem" else plural(fresh, "será criado", "serão criados"), style = MaterialTheme.typography.labelLarge)
                    names.forEach { name ->
                        var open by remember(name) { mutableStateOf(false) }
                        Column {
                            Text(name)
                            Box {
                                TextButton(onClick = { open = true }, enabled = !busy) {
                                    Text(mine.firstOrNull { it.first == match[name] }?.let { "Juntar com: ${it.second}" } ?: "Criar exercício com este nome")
                                }
                                DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                                    DropdownMenuItem(text = { Text("Criar exercício com este nome") }, onClick = { match = match + (name to ""); open = false })
                                    mine.forEach { (id, label) ->
                                        DropdownMenuItem(text = { Text("Juntar com: $label") }, onClick = { match = match + (name to id); open = false })
                                    }
                                }
                            }
                        }
                    }
                    Button(onClick = { run(current) }, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
                        Text("Importar ${plural(current.workouts.size, "treino", "treinos")}")
                    }
                } else if (undoable > 0) {
                    OutlinedButton(onClick = { confirmUndo = true }, enabled = !busy, modifier = Modifier.fillMaxWidth()) {
                        Text("Desfazer a última importação ($undoable)")
                    }
                }
            }
        }
    }

    if (confirmUndo) {
        AlertDialog(
            onDismissRequest = { confirmUndo = false },
            title = { Text("Desfazer a importação?") },
            text = { Text("Apaga do histórico os $undoable treinos da última importação. Os exercícios criados ficam.") },
            confirmButton = { TextButton(onClick = { confirmUndo = false; undo() }) { Text("Apagar") } },
            dismissButton = { TextButton(onClick = { confirmUndo = false }) { Text("Cancelar") } }
        )
    }
}
