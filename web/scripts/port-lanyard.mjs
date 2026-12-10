// Gera src/fx/SwingingLanyardBadge.tsx a partir do original do OriginKit (cache em Runtime/docs/originkit-cache).
// Miolo intocado (corda por Verlet com 12 segmentos, passo de 1/240 s, tira, clipe, porta-crachá, brilho, sombra,
// arremesso com o ponteiro, inclinação para o ponteiro, pausa fora da tela, movimento reduzido); só muda a casca:
// sem o tamanho mínimo do Framer e sem a foto de exemplo da rede (a imagem vem de quem usa).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const src = readFileSync(new URL('../../../Runtime/docs/originkit-cache/swinging-lanyard-badge.txt', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const start = src.indexOf('```')
let code = src.slice(src.indexOf('\n', start) + 1, src.lastIndexOf('```')).replace(/^\/\* eslint-disable \*\/\n/, '')
const swap = (a, b) => { if (!code.includes(a)) throw new Error('não achei: ' + a); code = code.replace(a, () => b) }
swap('minWidth: 1200,', 'minWidth: 0,')
swap('minHeight: 800,', 'minHeight: 0,')
code = code.replace(/const DEFAULT_IMAGE = \{.*\}\n/, 'const DEFAULT_IMAGE = { src: "", alt: "" }\n')
const head = `// @ts-nocheck
// PORTE FIEL de Swinging Lanyard Badge (OriginKit). Gerado por scripts/port-lanyard.mjs; não editar à mão.
`
mkdirSync(new URL('../src/fx/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/fx/SwingingLanyardBadge.tsx', import.meta.url), head + code)
console.log('ok', (head + code).split('\n').length, 'linhas')
