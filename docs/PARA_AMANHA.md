# Para amanhã (coisas que só o Thiago pode fazer)

Escrito em 22/11/2026. Marque `[x]` conforme for fazendo. Tudo aqui precisa de você porque envolve conta, senha ou decisão; eu não consigo (ou não devo) fazer sozinho.

## 0. De 30/11 (primeiro)
- [x] Emulador logado e cartão "Desafio de 30 dias" conferido (07/12)
- [ ] Instalar no celular o `APK/GymTracker-1.9-debug.apk` (instala por cima; traz a correção de uma queda do app, feita na 1.5, e **Perfil → Importar histórico**: CSV do Hevy/Strong ou o backup JSON do próprio app)
- [ ] (08/12) A tela de importar CSV **não foi aberta em aparelho** (sem espaço em disco para o emulador): abrir, escolher uma planilha e conferir a prévia antes de tocar em Importar; há "Desfazer a última importação". Depois da primeira importação, **confira no Histórico se as datas ficaram as da planilha** (nunca foi gravado no banco real). Web e app usam as mesmas regras
- [ ] (07/12, 1.2) Num treino de verdade, conferir: "Salvar como modelo" e depois iniciar por "Meus modelos"; botão "Ditar" na nota; "Foto com estatísticas" (arrastar a comparação); marcar esforço/cadência e olhar os cartões novos em Evolução
- [ ] (07/12) Rodar a migração 011 (item 1): sem ela o convite por link abre o app, mas não acha o treino
- [ ] (07/12) **Fila de séries sem internet** está pronta num branch separado (`claude/android-fila-offline`), fora do APK oficial porque mexe na gravação dos treinos e eu não pude testar num treino real. Para experimentar: instalar `APK/GymTracker-1.9-TESTE-fila-offline.apk`, começar um treino com internet, ligar o modo avião, registrar 2 séries (aparece o aviso), desligar o modo avião e conferir no Histórico que entraram **uma vez só**. Vale também **editar** uma série registrada sem internet e conferir que o Histórico ficou com o valor editado (nesta revisão achei e corrigi um defeito justamente aí). Se passar, eu junto.
- [ ] Juntar no `master`: o branch está 100+ commits à frente; o Vitor integra por pull request, então não fiz o merge. Abrir: https://github.com/JJtankevans/GymTracker/compare/master...claude/remover-leitura-notificacoes
- [ ] **Antes de importar o histórico inteiro** (web ou app): importe um arquivo com **1 treino** e confira no Histórico se a data veio certa. Nunca gravei no banco real. Pelo que está em `ERROS_CONHECIDOS.md` (#24), o dono pode gravar as datas dos próprios treinos, então deve funcionar; se vier a data de hoje, use "Desfazer a última importação" e me avise.
- [ ] (01/12) Aquecimento na web agora é 40/60/80%, igual ao app (antes 50/70/85%). Se preferia o outro, avise.
- [ ] (01/12) Testar "Enviar link" de um grupo (#578) quando a web estiver publicada.

## 1. Banco de dados (Supabase, projeto `ygbrrypyydxnuskrobeu`)
Abra o **SQL Editor** e rode **nesta ordem** (todas aditivas e idempotentes; detalhes em `docs/MIGRACOES_PENDENTES.md`):
- [ ] **`docs/supabase/011_compartilhar_treinos.sql` — o compartilhar treino por código NÃO funciona hoje** (07/12): o servidor responde que a função `get_shared_routine` não existe, apesar de o histórico dizer que a 011 foi rodada em 27/10. É idempotente. Sem ela não há como compartilhar nem importar (web e app), nem o link de convite.
- [ ] `docs/supabase/013_medidas_corporais.sql` — medidas corporais na nuvem (libera #568 e as medidas na web)
- [ ] `014` (RPE por série) — o SQL está em `MIGRACOES_PENDENTES.md`
- [ ] **Storage:** criar o bucket **privado** `post_photos` (painel → Storage → New bucket, *Public* desligado)
- [ ] `docs/supabase/016_foto_no_post.sql` — foto do treino no post (libera #554)
- [ ] `docs/supabase/017_superset_e_cadencia.sql` — supersérie e cadência na nuvem (#575, #581)
- [ ] `docs/supabase/018_marca_da_serie.sql` — marca da série (aquecimento/drop/rest-pause/falha) e aquecimento fora dos recordes e do perfil (#603, #604). **Rodar depois da 012.** Leia antes: não foi testada em Postgres local.
- ~~`015`~~ não é mais necessária: restaurar o histórico do backup (#538) já funciona pelo importador (1.7)
- Depois de cada uma, me avise: eu ligo o código (web e Android) às colunas novas.

## 2. Web na Vercel (publicada em 07/12)
No ar: https://gymtracker-web-zeta.vercel.app (projeto `gymtracker-web`; publicar de novo: `node web/scripts/publicar.cjs`). Não está ligada ao GitHub: a Vercel não tem acesso ao repositório do Vitor, então cada versão é enviada pelo script.
- [ ] Entrar com a sua conta (eu não digito senha: só vi a tela de login e o modo demonstração no ar).
- [ ] Antes de importar histórico (Mais → Importar: CSV ou backup JSON), testar com 1 treino (item 0).
- [ ] No iPhone (Safari): Compartilhar → Adicionar à Tela de Início; conferir Início, registrar série, descanso com bip, compartilhar imagem.
- [ ] Se for usar link de e-mail ou redefinir senha: no Supabase → Authentication → URL Configuration, acrescentar o endereço acima.

## 3. Conferir o que eu fiz (Runtime → GymTracker → coluna "Revisão")
- [ ] Passar os cards da coluna **Revisão** e mover para **Concluído** o que estiver bom (só você marca, depois de ver no aparelho).
- [ ] No celular Android: instalar o APK novo e olhar Início ("Hoje"), Evolução (Análises: equilíbrio, platôs, comparar treinos, pesquisa).
- [ ] CI: abrir a aba **Actions** do GitHub e ver se o último push passou (testes do `:app` ainda com `continue-on-error`; se estiverem verdes, peça para tirar).

## 4. Decisões suas
- [ ] **Merge:** o trabalho está no branch `claude/remover-leitura-notificacoes`. Decidir se faz PR/merge para o `master`.
- [ ] **Push na web (#534):** exige chaves VAPID e um serviço no servidor (Edge Function). Quer que eu monte o plano e o SQL/função para você aplicar?
- [ ] **Importar CSV do Hevy/Strong (#589):** me mande um arquivo de exemplo exportado (pode apagar nomes) para eu casar o formato.
- [ ] **Social novo** (Liga #569, Duelo #570, Treinar junto #572, comentários #594): confirmar que posso escrever o SQL de cada um para você aplicar.
- [ ] **Relógio / Health Connect (#597/#598):** precisam de aparelho/contas de desenvolvedor; dizer se vale a pena agora.

## 5. Lembretes de segurança
- Não colar chaves, tokens ou `local.properties` em chat nem em arquivo versionado.
- A chave que vai na Vercel é só a **publishable**.
- O `RUNTIME_TOKEN` (board) é pessoal: se vazar, revogue em Personalizar → API.

- [ ] (08/12) **Decisão sua:** o que fica só no aparelho (sono e energia, treinos salvos como modelo, grupos favoritos, notas de exercício, cardio, marcas e esforço das séries) **não é apagado ao sair da conta**, então outra conta no mesmo celular veria. Apagar ao sair protege, mas perde o que não está no banco. Opções: apagar ao sair; separar por conta (mais trabalho); deixar como está.
