package com.vitoroliveira.gymtracker.ui.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance

/**
 * A terciária como TEXTO: em alguns temas claros ela é um amarelo que some no branco (contraste abaixo de 3:1).
 * Aí ela puxa para a cor do texto; nos outros temas continua igual. Fundos, ícones e gráficos usam a terciária pura.
 */
val ColorScheme.tertiaryText: Color
    get() {
        val a = tertiary.luminance() + 0.05f
        val b = background.luminance() + 0.05f
        val ratio = if (a > b) a / b else b / a
        return if (ratio >= 4f) tertiary else lerp(tertiary, onSurface, 0.55f)
    }
