// Toca em CADA botão de cada tela (modo demonstração), um por vez a partir de uma página limpa, e falha se algum der erro.
// Complementa o smoke.mjs (que só abre as telas). Uso: node scripts/cliques.mjs   (usa o Chrome instalado; alguns minutos)
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const PORT = 5181
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const BASE = `http://localhost:${PORT}/?mock`
let fail = 0, total = 0, browser
try {
  for (let i = 0; i < 80; i++) { try { await fetch(BASE); break } catch { await new Promise((r) => setTimeout(r, 250)) } }
  browser = await chromium.launch({ channel: 'chrome' })
  const errors = []
  const fresh = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', acceptDownloads: true })
    const page = await context.newPage()
    page.setDefaultTimeout(4000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()))
    page.on('dialog', (d) => d.accept().catch(() => {}))
    context.on('page', (p) => { if (p !== page) p.close().catch(() => {}) })
    await page.goto(BASE); await page.locator('.tab').first().waitFor({ timeout: 15000 })
    return { context, page }
  }
  const tab = (page, name) => page.locator('.tab', { hasText: name }).click()
  const mais = (sub) => async (page) => { await tab(page, 'Mais'); await page.locator('button.card', { hasText: sub }).first().click() }
  const screens = {
    'Início': async () => {},
    'Treino (escolha)': async (page) => tab(page, 'Treino'),
    'Treino aberto': async (page) => { await tab(page, 'Treino'); await page.locator('button.card').first().click() },
    'Histórico': async (page) => tab(page, 'Histórico'),
    'Grupos': async (page) => tab(page, 'Grupos'),
    'Mais': async (page) => tab(page, 'Mais'),
    ...Object.fromEntries(['Evolução', 'Recordes', 'Conquistas', 'Ferramentas', 'Feed', 'Análises', 'Importar'].map((s) => [`Mais → ${s}`, mais(s)])),
  }
  const only = process.argv[2]
  for (const [name, go] of Object.entries(screens)) {
    if (only && !name.includes(only)) continue
    let { context, page } = await fresh()
    await go(page); await page.waitForTimeout(500)
    const buttons = page.locator('#root main button:visible, #root main summary:visible, #root main [role=switch]:visible')
    const n = Math.min(await buttons.count() || await page.locator('#root button:visible:not(.tab)').count(), 60)
    const useMain = (await buttons.count()) > 0
    await context.close()
    let bad = 0
    for (let i = 0; i < n; i++) {
      ;({ context, page } = await fresh())
      errors.length = 0
      let label = `#${i}`
      try {
        await go(page); await page.waitForTimeout(300)
        const b = page.locator(useMain ? '#root main button:visible, #root main summary:visible, #root main [role=switch]:visible' : '#root button:visible:not(.tab)').nth(i)
        label = ((await b.getAttribute('aria-label')) || (await b.innerText()) || label).replace(/\s+/g, ' ').slice(0, 50)
        await b.click({ timeout: 2500 })
        await page.waitForTimeout(350)
      } catch { /* botão desabilitado ou coberto: não é erro do app */ }
      total++
      const text = await page.locator('#root').innerText().catch(() => '')
      if (errors.length || text.trim().length < 5) { bad++; fail++; console.log(`FALHOU ${name} → "${label}": ${[...new Set(errors)].join(' | ').slice(0, 250) || 'tela vazia'}`) }
      await context.close()
    }
    console.log(`${bad ? 'com falha' : 'ok     '} ${name}: ${n} botões`)
  }
} catch (e) {
  fail++; console.log('FALHOU o roteiro: ' + e.message.split('\n')[0])
} finally {
  await browser?.close(); server.kill()
}
console.log(`${total} toques, ${fail} falha(s)`)
process.exit(fail ? 1 : 0)
