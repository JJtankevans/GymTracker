package com.vitoroliveira.gymtracker

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import com.vitoroliveira.gymtracker.ui.GymTrackerNavHost
import com.vitoroliveira.gymtracker.ui.theme.AppThemes
import com.vitoroliveira.gymtracker.ui.theme.GymTrackerTheme
import com.vitoroliveira.gymtracker.ui.theme.ThemePreferences
import org.koin.compose.koinInject

class MainActivity : ComponentActivity() {
    /** Ação vinda de um atalho do ícone (iniciar treino, histórico, evolução); a navegação consome e limpa. */
    private var launchAction by androidx.compose.runtime.mutableStateOf<String?>(null)

    /** Código de um link de convite (`/convite?grupo=CÓDIGO`); a navegação abre a prévia e limpa. */
    private var inviteCode by androidx.compose.runtime.mutableStateOf<String?>(null)

    private fun codeFrom(intent: android.content.Intent?): String? =
        intent?.takeIf { it.action == android.content.Intent.ACTION_VIEW }?.data?.getQueryParameter("grupo")
            ?.filterNot { it.isWhitespace() }?.uppercase()?.takeIf { c -> c.length in 4..12 && c.all { it in 'A'..'Z' || it in '0'..'9' } }

    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        launchAction = intent.action
        codeFrom(intent)?.let { inviteCode = it }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        launchAction = intent?.action
        // só na primeira criação: girar a tela não pode reabrir o convite
        if (savedInstanceState == null) inviteCode = codeFrom(intent)
        enableEdgeToEdge()
        setContent {
            val prefs: ThemePreferences = koinInject()
            val themeId by prefs.themeId.collectAsState()
            val intensity by prefs.intensity.collectAsState()
            val bodyData by koinInject<com.vitoroliveira.gymtracker.presentation.body.BodyRepository>().data.collectAsState()
            GymTrackerTheme(spec = AppThemes.byId(themeId), intensity = intensity) {
                androidx.compose.runtime.CompositionLocalProvider(
                    com.vitoroliveira.gymtracker.ui.components.LocalBodyData provides bodyData
                ) {
                    com.vitoroliveira.gymtracker.ui.workout.PendingSetsSync()
                    GymTrackerNavHost(
                        launchAction = launchAction, onActionConsumed = { launchAction = null },
                        inviteCode = inviteCode, onInviteConsumed = { inviteCode = null }
                    )
                }
            }
        }
    }
}
