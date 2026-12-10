# Paridade web → Android

**Regra (Thiago, 22/11/2026): tudo que for criado na web precisa ser levado para o Android.** Este arquivo é a fila. Quem cria algo na web **escreve a linha aqui na mesma sessão**; quem trabalha no Android **lê este arquivo primeiro** e leva o que estiver como ❌. Quando levar, troque o status e anote o commit.

Legenda: ✅ já tem no Android · ❌ falta levar · 🔎 conferir se já existe (dar grep antes de criar, ver `docs/PROCESSOS.md`) · 🚫 não se aplica ao Android.

**Antes de criar função no `:shared`, procure se já existe** (quase dupliquei `PlateCalculator`/`warmupSets`, e depois `nextProgression`, que o `LoadSuggester` já cobria).

Onde ficam as regras: web em `web/src/insights.ts`, `superset.ts`, `tempo.ts`, `wellness.ts`, `recap.ts`; Android em `shared/.../presentation/body/Insights.kt` (+ testes em `commonTest`). Compilar/testar pelo terminal real: `tools/run-shared-tests.ps1` e `tools/build-install.ps1`.

## Treino
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Supersérie / bi-set / tri-set / circuito (sem descanso até o fim da rodada, "Agora: próximo") — #575 | ✅ (22/11) | `SupersetAndTempo.kt` + `SupersetStore`; só no layout de lista do treino (o layout "Foco" não tem a ligação). Guardado no aparelho; migração 017 prepara o banco |
| Cadência `3-1-2-0` opcional e TUT por série — #581 | ✅ (22/11) | `TempoStore`; aparece como "· TUT 1min12" na série. Migração 017 |
| Sugestão de carga (+2,5/+5 kg ao bater reps) — #559 | ✅ `LoadSuggester` (mais completo) | Não criar de novo |
| Aquecimento sugerido por exercício — #579 | ✅ (22/11) | Já existia no detalhe do exercício; agora também aparece no cartão do treino (antes da 1ª série); compilado, mas NÃO visto na tela (a carga de teste era leve demais para gerar aquecimento) |
| Nota por exercício (banco, pegada) — #582 | ✅ (30/11) | `NoteStore` + `ExerciseNote.kt`, nos layouts lista e Foco; só no aparelho |
| Descanso próprio por exercício — #576 | ✅ (30/11) | `RestStore`; sem escolha usa o último tempo geral |
| Modo foco (um exercício por vez) — #584 | ✅ | O layout de treino "Foco" (temas que o usam) já mostra um exercício por vez |
| Série cronometrada ao vivo (fases da cadência com bip) — #599 | ✅ (22/11) | `TrainingExtras.kt` (`liveSchedule`/`phaseAt`) + `LiveSetTimer.kt` (ToneGenerator); conferido no emulador |
| 1RM estimado na série e aviso de recorde estimado — #605 | ✅ parcial (22/11) | Mostra o 1RM estimado; o aviso compara com a **última vez** ("acima da última vez"), não com o melhor 1RM histórico (o app não tem esse número por exercício no treino) |
| Marcas de série: aquecimento (não conta em volume/recordes), drop-set, rest-pause, falha — #603/#604 | ⚠️ parcial (22/11) | `FlagStore`; marca, mostra na lista e **tira o aquecimento só do resumo do treino**. NÃO tira de Histórico/Evolução/"Hoje"/recordes: esses números vêm do servidor sem o id da série (a marca no banco está escrita na migração 018, ainda não aplicada) |
| Modelos de treino salvos (cargas, reps, cadência, supersérie) — #602 | ✅ | Android (07/12): `TemplateStore.kt`/`TemplateUi.kt`; "Salvar como modelo" no treino e "Meus modelos" ao iniciar. Visto com dados falsos (salvar → escolher → campos preenchidos); não visto num treino real |
| Notas de voz (ditado) nas notas do exercício — #607 | ✅ | Android (07/12): botão "Ditar" na nota, pela tela de ditado do sistema (`ExerciseNote.kt`). Compilado; **não testado no aparelho** (exige abrir um treino e falar) |
| Fase do treino (Automático/Volume/Força/Definição) ajusta a meta de repetições da sugestão — #609 | ✅ (22/11) | Escolha no cartão de cardio da Home; padrão **Automático** (usa as reps do exercício) nas duas plataformas |

## Home
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Painel "Hoje" (carga da semana, descanso, aviso de descarga) — #561/#560 | ✅ `500e220` | |
| Resumo da semana (sex–dom) — #585 | ✅ | Android: `WeekSummaryCard` (07/12); sem notificação. Cartão visível só de sexta a domingo: não visto na tela (era segunda) |
| Atalhos de grupos favoritos — #583 | ✅ | Android (07/12): menu do grupo → Favoritar (`FavGroups.kt`), cartão "Favoritos" na tela inicial; só no aparelho |
| Sono e energia do dia — #587 | ✅ | Android: `WellnessCard` + `WellnessStore` (07/12), só no aparelho |
| Lembrete inteligente (meta da semana não batida e há dia livre) — #610 | ✅ (22/11) | `ReminderCard` na Home; só cartão (notificação real depende de push) |
| Cardio da semana (registrar tempo/km, soma na Home) — #601 | ✅ (22/11) | `CardioCard` + `CardioStore`; só no aparelho |

## Evolução / Análises
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Equilíbrio empurrar×puxar e quadríceps×posterior — #557 | ✅ | `Insights.kt` |
| Platôs — #558 | ✅ | `Insights.kt`; variações sugeridas desde 30/11 (`variationsFor`) |
| Recordes por faixa 1/5/10RM — #555 | ✅ | |
| Comparar dois treinos — #573 | ✅ | |
| Pesquisa no histórico — #577 | ✅ | |
| Exportar CSV — #565 | ✅ | Já existia (`CsvExport`) |
| Mapa de calor — #574 | ✅ | Já existia (`TrainingHeatmap`) |
| Comparativo semana atual × anterior (treinos, séries, volume) | ✅ (30/11) | `InsightsExtras.kt` + `WeekCards.kt` na Evolução |
| Calorias do mês (estimativa, MET 5) — #556 | ✅ | Android: `EsforcoCards.kt` na Evolução (07/12) |
| Volume por exercício (8 semanas) — #580 | ✅ (30/11) | `ExerciseVolumeCard` na Evolução |
| Séries por equipamento — #590 | ✅ (30/11) | Na caixa de Análises |
| Intensidade (RPE médio) e fadiga — #591 | ✅ | Android: `intensityByWeek`/`fatigued` no `:shared`, paridade testada (07/12). Cartão cheio não visto no aparelho (não há RPE marcado) |
| Energia × desempenho — #587 | ✅ | Android: `energyCompare`, paridade testada (07/12). Cartão cheio não visto no aparelho |
| TUT semanal por músculo — #600 | ✅ | Android: `weeklyTutByMuscle`, paridade testada (07/12). Cartão cheio não visto no aparelho |
| Fadiga semanal (RPE + sono + energia, nota 0–100) — #606 | ✅ | Android: `fatigueWeeks`, paridade testada (07/12). Cartão cheio não visto no aparelho |
| Seletor de esforço (RPE) estilo Hyaline Level — 09/12 | ✅ | Web portou o componente que o Android já tinha (`HyalineLevel.kt`); sem trabalho no Android |
| Carta holográfica ao tocar numa conquista (Holo Flip Badge, porte parcial) — 09/12 | ✅ | Web portou o que o Android já tinha (`HoloFlipBadge.kt`); sem trabalho no Android. Não portado: grão/vinheta, céu da frente, ciclo automático |
| Crachá pendurado na fita (Swinging Lanyard Badge) em Conquistas, com os números do atleta — 09/12 | ❌ | Web portou fiel (`web/src/fx/SwingingLanyardBadge.tsx`, canvas 2D, corda Verlet, arremesso). Android: portar para Compose Canvas (`SwingingLanyardBadge.kt`) e abrir a partir de Conquistas (botão "Ver meu crachá"); a foto do crachá é desenhada na hora (número de conquistas, total, treinos) |
| Meta de peso com projeção de data — #586 | ✅ (30/11) | `WeightGoal.kt`, no cartão de peso; meta só no aparelho |

## Conquistas
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Selos do mês (treinos, dias, volume) — #564 | ✅ (30/11) | Família "Este mês" nas Conquistas |
| Desafio pessoal de 30 dias — #592 | ✅ (30/11) | `ChallengeCard.kt` nas Conquistas; guardado no aparelho |

## Social
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Feed com reações e legenda — #533 (parte) | ✅ | O app já tinha tudo isso |
| Compartilhar/importar grupo de treino por código — #608 | ✅ | O Android já tinha (`RoutineShareRepository`); a web ganhou em 22/11 (`share.ts`, Grupos → Código) |

## Componentes OriginKit (23/11)
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Gooey Delete Confirm em "Apagar treino" (Histórico) — porte fiel, `web/src/fx/gooey.ts` | ➖ | No Android apagar treino já é direto com "Desfazer" (não há diálogo); pôr confirmação antes pioraria |
| Stretch Pill Toggle no "Aviso do descanso" (Mais) — `web/src/fx/stretch.ts` | ✅ | Android (07/12): `StretchSwitch.kt` nos interruptores do app (lente em AGSL no Android 13+). Visto no emulador: segurar, tocar e arrastar |
| Compare Slider na prévia da "Foto com estatísticas" (sua foto × com números) — `web/src/fx/CompareSlider.tsx` | ✅ | Android (07/12): `CompareSlider.kt` na prévia de `PhotoShare.kt`. Visto com imagens geradas; **não** visto depois de um treino real |

## Componentes OriginKit (30/11)
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Gold Confetti Burst no recorde novo (Treino) — `web/src/fx/GoldConfetti.tsx` + `Celebration.tsx` | ✅ já tinha | O app já comemora recorde com confete e frase (`RecordCelebration.kt`). Se quiser o mesmo visual dourado, portar as constantes do cache |
| Título do treino em linha própria e aviso de recorde preso ao topo na rolagem | ➖ | No Android o cabeçalho é outro (título curto + grupo e tempo) e o recorde já avisa com confete, vibração e selo no exercício. 07/12: título e grupo agora cortam com reticências em vez de quebrar |

## Sem internet (30/11)
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Fila de séries sem rede (#596): guarda no aparelho, id gerado no cliente, envia ao voltar a rede — `web/src/offline.ts` | 🔎 | Android: pronto no branch `claude/android-fila-offline` (07/12, 9 testes); falta testar num treino real antes de juntar |
| Importar CSV do Hevy/Strong (#589) — `web/src/importCsv.ts` e `importApply.ts` (Mais → Importar) | ✅ | 1.6: Perfil → Importar histórico (CSV; 1.7 também o backup JSON, #538). 🔎 não aberto em aparelho |
| Enviar treino por link `/?grupo=CÓDIGO` (#578) — `web/src/share.ts` | ✅ | Android (07/12): App Link `/convite?grupo=CÓDIGO` (verificado no emulador, `assetlinks.json` publicado com a assinatura do APK debug). **Depende da migração 011**, que não está no banco |
| Escolha de tema em lista com enxame de pixels (OriginKit, 07/12) — `web/src/screens/ThemeSelect.tsx` | ➖ | Enfeite de web (canvas); o Android tem a própria tela de temas com amostras |

## Série e exercício (08/12 à tarde)
| Funcionalidade (web) | Android | Notas |
|---|---|---|
| Corrigir reps/peso de uma série no treino aberto (#848) — `web/src/screens/SetLine.tsx` | ✅ | O Android já tinha (`EditSetDialog`) |
| Corrigir série de um treino antigo, pelo Histórico (#848) | ✅ | Toque na série abre "Editar série" (`WorkoutDetailViewModel.updateSet`), 08/12. Compila e testa; não visto em aparelho |
| "Últimas vezes" do exercício dentro do cartão do treino (#849) | ✅ | O Android tem a tela de detalhe do exercício |
| Botão "Usar" na sugestão de carga (#850) | ✅ | O Android já tinha o chip de sugestão |
| Procurar exercício no Histórico, com as séries de cada treino (#852) | ✅ | Campo "Procurar exercício" no Histórico (`HistorySearch.kt`), 08/12. Compila e testa; não visto em aparelho |
| Resumo do treino compara com a última vez do mesmo grupo (#853) | ✅ | `VersusLast.kt` (08/12), mesmas regras da web. Não visto em aparelho |

## Teste automático de paridade (#532)
`web/src/parity.test.ts` passa as mesmas entradas pelas regras da web e do `:shared` (aquecimento, anilhas, tabela de 1RM, Epley, reconhecimento dos 4 básicos, níveis de força, variações, equipamento, sequência, duração real, treino esquecido, próximo grupo, desequilíbrio, platô, descarga, recordes por faixa, calorias e supersérie). Respostas em `docs/paridade/casos.json`; o Kotlin é gerado (`ParidadeWebTest.kt`). Mudou uma regra: `GERAR_PARIDADE=1 npx vitest run src/parity.test.ts` e depois `tools/run-shared-tests.ps1`.

## Como atualizar
1. Criou algo na web? Acrescente a linha na tabela certa com ❌.
2. Levou para o Android? Troque por ✅ e ponha o hash do commit.
3. Mencione no card do Runtime ("Android: pendente/feito").
