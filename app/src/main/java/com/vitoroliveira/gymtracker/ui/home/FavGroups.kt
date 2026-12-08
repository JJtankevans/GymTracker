package com.vitoroliveira.gymtracker.ui.home

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AssistChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.vitoroliveira.gymtracker.presentation.viewmodel.HomeUiState
import com.vitoroliveira.gymtracker.ui.components.prettyGroupName
import com.vitoroliveira.gymtracker.ui.theme.ThemedCard

/** Grupos favoritos (#583): atalhos na tela inicial, guardados só neste aparelho. A ordem é a em que foram fixados. */
object FavGroupStore {
    private const val PREFS = "gymtracker_favgroups"
    private const val KEY = "ids"

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun load(context: Context): List<String> = prefs(context).getString(KEY, "").orEmpty().split(',').filter { it.isNotEmpty() }

    /** Fixa ou tira o grupo; devolve a lista nova. */
    fun toggle(context: Context, id: String): List<String> {
        val cur = load(context)
        val next = if (id in cur) cur - id else cur + id
        prefs(context).edit().putString(KEY, next.joinToString(",")).apply()
        return next
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FavoritesCard(state: HomeUiState, actions: HomeActions) {
    val ctx = LocalContext.current
    val favs = remember(state.groupNames) { FavGroupStore.load(ctx).mapNotNull { id -> state.groupNames[id]?.let { id to it } } }
    if (favs.isEmpty()) return
    ThemedCard(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Favoritos", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                favs.forEach { (id, name) -> AssistChip(onClick = { actions.onStartGroup(id, prettyGroupName(name)) }, label = { Text(prettyGroupName(name)) }) }
            }
        }
    }
}
