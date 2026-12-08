package com.vitoroliveira.gymtracker.ui.workout

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow

/** Botões da notificação do descanso (#571). A tela do treino escuta e mexe no cronômetro. */
object RestActions {
    const val ADD_SECONDS = 30
    const val SKIP = 0
    private const val EXTRA = "seconds"

    private val flow = MutableSharedFlow<Int>(extraBufferCapacity = 8)
    /** [ADD_SECONDS] soma tempo ao descanso; [SKIP] encerra. */
    val events: SharedFlow<Int> = flow.asSharedFlow()

    fun pending(context: Context, value: Int): PendingIntent = PendingIntent.getBroadcast(
        context, value, Intent(context, RestActionReceiver::class.java).putExtra(EXTRA, value),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    fun emit(intent: Intent) { flow.tryEmit(intent.getIntExtra(EXTRA, SKIP)) }
}

class RestActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = RestActions.emit(intent)
}
