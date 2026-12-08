// Abre TODAS as telas em modo demonstração e falha se alguma quebrar. Os testes do vitest não montam as telas: foi
// assim que um erro na escolha do treino passou. Uso: npm run smoke  (usa o Chrome instalado)
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 5179
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const BASE = `http://localhost:${PORT}/?mock`
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
let fail = 0, browser
const check = (name, cond, extra = '') => { console.log((cond ? 'ok     ' : 'FALHOU ') + name + (cond ? '' : ' ' + extra)); if (!cond) fail++ }
try {
  for (let i = 0; i < 80; i++) { try { await fetch(BASE); break } catch { await new Promise((r) => setTimeout(r, 250)) } }
  browser = await chromium.launch({ channel: 'chrome' })
  // THEMES=carbon,studio,... (ou "todos") repete o roteiro em outros temas; sem nada, só o padrão
  const ids = ['carbon', ...[...readFileSync(new URL('../src/themes.ts', import.meta.url), 'utf8').matchAll(/(?:id: |single\()'([a-z-]+)'/g)].map((m) => m[1])]
  const themes = process.env.THEMES === 'todos' ? [...new Set(ids)] : (process.env.THEMES ?? 'carbon').split(',')
  for (const theme of themes) for (const scheme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.addInitScript((id) => localStorage.setItem('gt-theme', id), theme)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(BASE); await page.locator('.tab').first().waitFor()
  const screen = async (name) => { await page.waitForTimeout(500); const text = (await page.locator('#root').innerText()).trim(); check(`${theme} ${scheme} ${name}`, errors.length === 0 && text.length > 20, errors.splice(0).join(' | ') || 'tela vazia')
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axe })
    const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`))
    check(`${theme} ${scheme} ${name}: acessibilidade`, bad.length === 0, '-> ' + bad.join(' || '))
  }
  const tab = (name) => page.locator('.tab', { hasText: name }).click()
  await screen('Início')
  await tab('Treino'); await screen('Treino: escolha do grupo')
  await page.locator('button.card', { hasText: /Peito/ }).first().click(); await screen('Treino aberto')
  await page.getByRole('button', { name: /Registrar série 1/ }).first().click(); await screen('série registrada')
  await page.locator('.set-edit').first().click(); await page.locator('form').getByLabel('Reps').first().fill('7'); await screen('corrigindo a série')
  await page.locator('form').filter({ hasText: 'Peso (kg)' }).getByRole('button', { name: 'Salvar' }).click(); await page.locator('.set-edit', { hasText: '7 reps' }).waitFor(); await screen('série corrigida')
  const past = page.locator('summary', { hasText: 'Últimas vezes' }).first()
  if (await past.count()) { await past.click(); await screen('últimas vezes aberto') } else console.log('       (demonstração sem histórico do exercício: "Últimas vezes" não apareceu)')
  if (process.env.SHOT && await past.count()) await page.locator('.card').filter({ has: past }).last().screenshot({ path: `${process.env.SHOT}-${scheme}.png` })
  await page.getByRole('button', { name: 'Finalizar' }).first().click(); await screen('confirmar fim')
  await page.getByRole('button', { name: 'Finalizar' }).last().click(); await page.getByText(/Comparado com/).waitFor(); await screen('resumo do treino')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-resumo-${scheme}.png`, fullPage: true })
  for (const t of ['Histórico', 'Grupos', 'Mais']) { await tab(t); await screen(t) }
  await tab('Histórico'); await page.getByLabel('Procurar exercício').fill('triceps'); await page.getByText(/treinos? com/).waitFor(); await screen('Histórico: procurando exercício')
  for (const sub of ['Evolução', 'Recordes', 'Conquistas', 'Ferramentas', 'Feed', 'Análises', 'Importar']) {
    await tab('Início'); await tab('Mais')
    const item = page.locator('button.card', { hasText: sub }).first()
    if (await item.count() === 0) { check(`Mais → ${sub}`, false, 'item não achado'); continue }
    await item.click(); await screen(`Mais → ${sub}`)
    if (sub === 'Importar') {
      await page.locator('#csv').setInputFiles({ name: 't.csv', mimeType: 'text/csv', buffer: Buffer.from(['Date,Workout Name,Exercise Name,Set Order,Weight,Reps', '2024-01-05 18:00:00,A,Supino reto,1,60,8', '2024-01-05 18:00:00,A,Remada curvada,1,40,10'].join(String.fromCharCode(10))) })
      await screen('Mais → Importar: planilha lida')
      await page.locator('#csv').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'GymTracker', version: 1, groups: [], exercises: [], workouts: [{ id: 'w', started_at: '2024-02-01T10:00:00Z', finished_at: '2024-02-01T11:00:00Z' }], sets: [{ workout_id: 'w', exercise: 'Supino reto', set_number: 1, reps: 8, weight_kg: 60 }] })) })
      await page.getByText('Backup do GymTracker').waitFor(); await screen('Mais → Importar: backup lido')
    }
  }
  await page.goto(BASE + '&grupo=DEMO1234'); await page.getByText('Criar este grupo').waitFor(); await screen('convite por link')
  check(`${theme} ${scheme} convite limpa o endereço`, !page.url().includes('grupo='))
  await context.close()
  }
} catch (e) {
  check('o roteiro chegou ao fim', false, e.message.split('\n')[0])
} finally {
  await browser?.close(); server.kill()
}
console.log(fail ? `${fail} falha(s)` : 'todas as telas abriram')
process.exit(fail ? 1 : 0)
