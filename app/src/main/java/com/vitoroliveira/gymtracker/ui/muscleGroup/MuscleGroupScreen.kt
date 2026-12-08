package com.vitoroliveira.gymtracker.ui.muscleGroup

import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.selection.selectable
import androidx.compose.material.icons.filled.Star
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard
import com.vitoroliveira.gymtracker.ui.theme.ThemedScaffold
import com.vitoroliveira.gymtracker.ui.theme.ThemedTopAppBar
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.data.model.MuscleGroup
import com.vitoroliveira.gymtracker.presentation.viewmodel.MuscleGroupUiState
import com.vitoroliveira.gymtracker.presentation.viewmodel.MuscleGroupViewModel
import com.vitoroliveira.gymtracker.ui.theme.GymTrackerTheme
import kotlinx.datetime.toLocalDateTime
import org.koin.compose.viewmodel.koinViewModel

// Cores disponíveis para o usuário escolher
// nomes para o leitor de tela
private val COLOR_NAMES = mapOf(
    "#F44336" to "vermelho", "#E91E63" to "rosa", "#9C27B0" to "roxo", "#3F51B5" to "índigo",
    "#2196F3" to "azul", "#00BCD4" to "ciano", "#4CAF50" to "verde", "#FF9800" to "laranja",
    "#FF5722" to "laranja escuro", "#607D8B" to "cinza azulado", "#795548" to "marrom", "#6200EE" to "violeta"
)

val availableColors = listOf(
    "#F44336", "#E91E63", "#9C27B0", "#3F51B5",
    "#2196F3", "#00BCD4", "#4CAF50", "#FF9800",
    "#FF5722", "#607D8B", "#795548", "#6200EE"
)

@Composable
fun MuscleGroupScreen(
    inviteCode: String? = null,
    onInviteConsumed: () -> Unit = {},
    onNavigateToExercises: (String, String) -> Unit,
    onBack: () -> Unit = {},
    viewModel: MuscleGroupViewModel = koinViewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    // "N exercícios · último treino 21/11" em cada grupo
    val exerciseRepo: com.vitoroliveira.gymtracker.domain.repository.ExerciseRepository = org.koin.compose.koinInject()
    val workoutRepo: com.vitoroliveira.gymtracker.domain.repository.WorkoutRepository = org.koin.compose.koinInject()
    var groupSubtitles by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    LaunchedEffect(uiState.muscleGroups) {
        groupSubtitles = runCatching {
            val exercises = exerciseRepo.getAll()
            val lastByGroup = workoutRepo.getHistory()
                .filter { it.finishedAt != null && it.muscleGroupId != null && it.startedAt != null }
                .groupBy { it.muscleGroupId!! }
                .mapValues { (_, list) -> list.maxOf { it.startedAt!! } }
            uiState.muscleGroups.mapNotNull { g ->
                val id = g.id ?: return@mapNotNull null
                val n = exercises.count { id in it.groupIds }
                // started_at vem em UTC: converte para o fuso do aparelho (o Histórico mostra a data local)
                val last = lastByGroup[id]?.let { iso ->
                    runCatching {
                        val d = kotlinx.datetime.Instant.parse(iso).toLocalDateTime(kotlinx.datetime.TimeZone.currentSystemDefault())
                        "%02d/%02d".format(d.dayOfMonth, d.monthNumber)
                    }.getOrNull()
                }
                id to ("$n " + (if (n == 1) "exercício" else "exercícios") + (last?.let { " · último treino $it" } ?: " · sem treino ainda"))
            }.toMap()
        }.getOrDefault(emptyMap())
    }
    val scheduleVm: com.vitoroliveira.gymtracker.presentation.schedule.ScheduleViewModel = koinViewModel()
    val plan by scheduleVm.plan.collectAsState()
    var showSchedule by remember { mutableStateOf(false) }
    if (showSchedule) {
        ScheduleDialog(uiState.muscleGroups, plan, onSet = scheduleVm::set, onDismiss = { showSchedule = false })
    }

    // compartilhar / importar treino por código
    val shareVm: com.vitoroliveira.gymtracker.presentation.share.RoutineShareViewModel = koinViewModel()
    val share by shareVm.state.collectAsState()
    var showImport by remember { mutableStateOf(false) }
    LaunchedEffect(share.importedCount) {
        if (share.importedCount > 0) {
            viewModel.loadMuscleGroups()
            showImport = false
        }
    }
    LaunchedEffect(inviteCode) {
        if (inviteCode != null) {
            shareVm.clearMessages()
            showImport = true
            shareVm.lookup(inviteCode)
            onInviteConsumed()
        }
    }
    share.shared?.let { ShareCodeDialog(it, onDismiss = shareVm::closeShared) }
    if (showImport) {
        ImportRoutineDialog(
            preview = share.preview,
            isWorking = share.isWorking,
            error = share.error,
            onLookup = shareVm::lookup,
            onConfirm = shareVm::confirmImport,
            onBackToCode = { shareVm.closePreview(); shareVm.clearMessages() },
            onDismiss = { showImport = false; shareVm.closePreview(); shareVm.clearMessages() }
        )
    }

    MuscleGroupScreenContent(
        onOpenSchedule = { showSchedule = true },
        uiState = uiState,
        onNavigateToExercises = onNavigateToExercises,
        onBack = onBack,
        onCreate = { name, color -> viewModel.createMuscleGroup(name, color) },
        onUpdate = { muscleGroup -> viewModel.updateMuscleGroup(muscleGroup) },
        onDelete = { id -> viewModel.deleteMuscleGroup(id) },
        onClearMessages = { viewModel.clearMessages() },
        onCreateFromTemplate = { viewModel.createFromTemplate(it) },
        onShare = shareVm::share,
        onOpenImport = { shareVm.clearMessages(); showImport = true },
        isSharing = share.isWorking && !showImport,
        extraMessage = share.message ?: share.error.takeIf { !showImport },
        onExtraMessageShown = shareVm::clearMessages,
        groupSubtitles = groupSubtitles
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MuscleGroupScreenContent(
    uiState: MuscleGroupUiState,
    onNavigateToExercises: (String, String) -> Unit,
    onBack: () -> Unit = {},
    onCreate: (String, String) -> Unit,
    onUpdate: (MuscleGroup) -> Unit,
    onDelete: (String) -> Unit,
    onClearMessages: () -> Unit,
    onCreateFromTemplate: (com.vitoroliveira.gymtracker.data.catalog.WorkoutTemplate) -> Unit = {},
    onOpenSchedule: () -> Unit = {},
    onShare: (MuscleGroup) -> Unit = {},
    onOpenImport: () -> Unit = {},
    isSharing: Boolean = false,
    extraMessage: String? = null,
    onExtraMessageShown: () -> Unit = {},
    groupSubtitles: Map<String, String> = emptyMap()
) {
    var showTemplates by remember { mutableStateOf(false) }
    var showCreateDialog by remember { mutableStateOf(false) }
    var groupToEdit by remember { mutableStateOf<MuscleGroup?>(null) }
    var groupToDelete by remember { mutableStateOf<MuscleGroup?>(null) }

    val snackbarHostState = remember { SnackbarHostState() }

    // Exibir erros e sucessos via Snackbar
    LaunchedEffect(uiState.errorMessage) {
        uiState.errorMessage?.let {
            snackbarHostState.showSnackbar(it)
            onClearMessages()
        }
    }
    LaunchedEffect(uiState.successMessage) {
        uiState.successMessage?.let {
            snackbarHostState.showSnackbar(it)
            onClearMessages()
        }
    }
    LaunchedEffect(extraMessage) {
        extraMessage?.let {
            onExtraMessageShown()
            snackbarHostState.showSnackbar(it)
        }
    }

    ThemedScaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        topBar = {
            ThemedTopAppBar(
                title = { Text("Grupos Musculares") },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                    }
                },
                actions = {
                    IconButton(onClick = onOpenImport) {
                        Icon(Icons.Default.Download, contentDescription = "Importar treino")
                    }
                    IconButton(onClick = onOpenSchedule) {
                        Icon(Icons.Default.CalendarMonth, contentDescription = "Agenda da semana")
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showCreateDialog = true },
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary
            ) {
                Icon(Icons.Default.Add, contentDescription = "Adicionar grupo")
            }
        }
    ) { padding ->

        if (uiState.isLoading) {
            com.vitoroliveira.gymtracker.ui.components.ListSkeleton(Modifier.padding(padding), rows = 5, rowHeight = 76.dp)
        } else if (uiState.muscleGroups.isEmpty()) {
            // Empty state
            Box(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = "Nenhum grupo cadastrado",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Toque no + para criar seu primeiro grupo",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(onClick = { showTemplates = true }) { Text("Começar com um treino pronto") }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedButton(onClick = onOpenImport) { Text("Importar treino de um amigo") }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(vertical = 16.dp)
            ) {
                if (isSharing) item(key = "sharing") { LinearProgressIndicator(Modifier.fillMaxWidth()) }
                item(key = "templates") {
                    OutlinedButton(onClick = { showTemplates = true }, modifier = Modifier.fillMaxWidth()) {
                        Text("Treinos prontos (Push, Pull, Pernas…)")
                    }
                }
                items(uiState.muscleGroups, key = { it.id ?: it.name }) { group ->
                    MuscleGroupItem(
                        muscleGroup = group,
                        onClick = {
                            group.id?.let { id ->
                                onNavigateToExercises(id, group.name)
                            }
                        },
                        onEdit = { groupToEdit = group },
                        onDelete = { groupToDelete = group },
                        onShare = { onShare(group) },
                        subtitle = group.id?.let { groupSubtitles[it] }
                    )
                }
            }
        }
    }

    if (showTemplates) {
        TemplateSheet(
            onPick = { onCreateFromTemplate(it); showTemplates = false },
            onDismiss = { showTemplates = false }
        )
    }

    // Dialog de criação
    if (showCreateDialog) {
        MuscleGroupDialog(
            title = "Novo Grupo",
            onConfirm = { name, color ->
                onCreate(name, color)
                showCreateDialog = false
            },
            onDismiss = { showCreateDialog = false }
        )
    }

    // Dialog de edição
    groupToEdit?.let { group ->
        MuscleGroupDialog(
            title = "Editar Grupo",
            initialName = group.name,
            initialColor = group.colorHex,
            onConfirm = { name, color ->
                onUpdate(group.copy(name = name, colorHex = color))
                groupToEdit = null
            },
            onDismiss = { groupToEdit = null }
        )
    }

    // Dialog de confirmação de exclusão
    groupToDelete?.let { group ->
        AlertDialog(
            onDismissRequest = { groupToDelete = null },
            title = { Text("Remover grupo") },
            text = {
                Text("Deseja remover o grupo \"${com.vitoroliveira.gymtracker.ui.components.prettyGroupName(group.name)}\"? Os exercícios associados não serão deletados.")
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        group.id?.let { onDelete(it) }
                        groupToDelete = null
                    }
                ) {
                    Text("Remover", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { groupToDelete = null }) {
                    Text("Cancelar")
                }
            }
        )
    }
}

@Composable
fun MuscleGroupItem(
    muscleGroup: MuscleGroup,
    onClick: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onShare: (() -> Unit)? = null,
    subtitle: String? = null
) {
    val color = runCatching {
        Color(android.graphics.Color.parseColor(muscleGroup.colorHex))
    }.getOrDefault(MaterialTheme.colorScheme.primary)

    ThemedCard(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Indicador de cor
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(color)
            )

            Spacer(modifier = Modifier.width(16.dp))

            Column(Modifier.weight(1f)) {
                Text(
                    text = com.vitoroliveira.gymtracker.ui.components.prettyGroupName(muscleGroup.name),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Medium
                )
                if (subtitle != null) Text(
                    subtitle, style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            val ctx = androidx.compose.ui.platform.LocalContext.current
            var favorite by androidx.compose.runtime.remember(muscleGroup.id) {
                androidx.compose.runtime.mutableStateOf(muscleGroup.id in com.vitoroliveira.gymtracker.ui.home.FavGroupStore.load(ctx))
            }
            if (favorite) Icon(Icons.Default.Star, contentDescription = "Favorito", tint = MaterialTheme.colorScheme.primary)
            var menuOpen by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
            Box {
                IconButton(onClick = { menuOpen = true }) {
                    Icon(Icons.Default.MoreVert, contentDescription = "Mais opções", tint = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                androidx.compose.material3.DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                    onShare?.let {
                        androidx.compose.material3.DropdownMenuItem(
                            text = { Text("Compartilhar com amigos") },
                            leadingIcon = { Icon(Icons.Default.Share, null) },
                            onClick = { menuOpen = false; it() }
                        )
                    }
                    muscleGroup.id?.let { id ->
                        androidx.compose.material3.DropdownMenuItem(
                            text = { Text(if (favorite) "Tirar dos favoritos" else "Favoritar") },
                            leadingIcon = { Icon(Icons.Default.Star, null) },
                            onClick = { menuOpen = false; favorite = id in com.vitoroliveira.gymtracker.ui.home.FavGroupStore.toggle(ctx, id) }
                        )
                    }
                    androidx.compose.material3.DropdownMenuItem(
                        text = { Text("Editar") },
                        leadingIcon = { Icon(Icons.Default.Edit, null) },
                        onClick = { menuOpen = false; onEdit() }
                    )
                    androidx.compose.material3.DropdownMenuItem(
                        text = { Text("Remover", color = MaterialTheme.colorScheme.error) },
                        leadingIcon = { Icon(Icons.Default.Delete, null, tint = MaterialTheme.colorScheme.error) },
                        onClick = { menuOpen = false; onDelete() }
                    )
                }
            }
        }
    }
}

@Composable
fun MuscleGroupDialog(
    title: String,
    initialName: String = "",
    initialColor: String = "#6200EE",
    onConfirm: (String, String) -> Unit,
    onDismiss: () -> Unit
) {
    var name by remember { mutableStateOf(initialName) }
    var selectedColor by remember { mutableStateOf(initialColor) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Nome do grupo") },
                    placeholder = { Text("Ex: Treino A, Peito e Tríceps...") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true
                )

                Spacer(modifier = Modifier.height(16.dp))

                Text(
                    text = "Cor",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Spacer(modifier = Modifier.height(8.dp))

                // Color picker
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    availableColors.take(6).forEach { hex ->
                        ColorPickerItem(
                            hex = hex,
                            isSelected = selectedColor == hex,
                            onClick = { selectedColor = hex }
                        )
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    availableColors.drop(6).forEach { hex ->
                        ColorPickerItem(
                            hex = hex,
                            isSelected = selectedColor == hex,
                            onClick = { selectedColor = hex }
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(name, selectedColor) },
                enabled = name.isNotBlank()
            ) {
                Text("Salvar")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancelar")
            }
        }
    )
}

@Composable
fun ColorPickerItem(
    hex: String,
    isSelected: Boolean,
    onClick: () -> Unit
) {
    val color = runCatching {
        Color(android.graphics.Color.parseColor(hex))
    }.getOrDefault(Color.Gray)

    Box(
        modifier = Modifier
            .size(32.dp)
            .clip(CircleShape)
            .background(if (isSelected) Color.White else color)
            .padding(if (isSelected) 3.dp else 0.dp)
            .clip(CircleShape)
            .background(color)
            .selectable(selected = isSelected, role = Role.RadioButton, onClick = onClick)
            .semantics { contentDescription = "Cor " + (COLOR_NAMES[hex.uppercase()] ?: hex) }
    )
}

@Preview(showBackground = true, showSystemUi = true)
@Composable
fun MuscleGroupScreenEmptyPreview() {
    GymTrackerTheme {
        MuscleGroupScreenContent(
            uiState = MuscleGroupUiState(),
            onNavigateToExercises = { _, _ -> },
            onBack = {},
            onCreate = { _, _ -> },
            onUpdate = {},
            onDelete = {},
            onClearMessages = {}
        )
    }
}

@Preview(showBackground = true, showSystemUi = true)
@Composable
fun MuscleGroupScreenWithDataPreview() {
    GymTrackerTheme {
        MuscleGroupScreenContent(
            uiState = MuscleGroupUiState(
                muscleGroups = listOf(
                    MuscleGroup(id = "1", name = "Treino A", colorHex = "#2196F3"),
                    MuscleGroup(id = "2", name = "Treino B", colorHex = "#F44336"),
                    MuscleGroup(id = "3", name = "Treino C", colorHex = "#4CAF50"),
                )
            ),
            onNavigateToExercises = { _, _ -> },
            onBack = {},
            onCreate = { _, _ -> },
            onUpdate = {},
            onDelete = {},
            onClearMessages = {}
        )
    }
}

@Preview(showBackground = true)
@Composable
fun MuscleGroupDialogPreview() {
    GymTrackerTheme {
        MuscleGroupDialog(
            title = "Novo Grupo",
            onConfirm = { _, _ -> },
            onDismiss = {}
        )
    }
}