// Gera src/fx/PixelDropdown.tsx a partir do original do OriginKit (cache em Runtime/docs/originkit-cache).
// Miolo intocado (o menu se monta de um enxame de pixels na cor escolhida, o nome embaralha ao fechar); muda a casca:
// escolha controlada (`value`/`onSelect`), sem demonstração automática, alinhado no topo com a altura seguindo o menu
// (em vez de centralizado num quadro fixo), fundo transparente e sem o tamanho mínimo do Framer.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const src = readFileSync(new URL('../../../Runtime/docs/originkit-cache/pixel-swarm-dropdown.txt', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const start = src.indexOf('```')
let code = src.slice(src.indexOf('\n', start) + 1, src.indexOf('\n```', start + 3)).replace(/^\/\* eslint-disable \*\/\n/, '')
const swap = (a, b) => { if (!code.includes(a)) throw new Error('não achei: ' + a); code = code.replace(a, () => b) }

// largura manda no tamanho (a altura passa a acompanhar o menu) e a pílula fica no topo, com folga para a sombra
swap('const u = Math.max(0.15, Math.min(Math.max(1, size) / 477, (W * 0.94) / 477, (H * 0.92) / refH))', 'const u = Math.max(0.15, Math.min(Math.max(1, size) / 477, (W - 8) / 477))')
swap('const py = (H - refH * u) / 2 + (Number(oy) || 0)', 'const py = 6 + (Number(oy) || 0)')
swap('        autoplay = true,\n', '        autoplay = false,\n        value = -1,\n        onSelect,\n')
swap('        adv: { ...ADVANCED_DEFAULTS, ...(props.advanced ?? {}) },\n    }', '        adv: { ...ADVANCED_DEFAULTS, ...(props.advanced ?? {}) },\n        value,\n        onSelect,\n    }')
// fechado, a escolha é a que o app diz (trocada por fora, por exemplo pelo teclado)
swap('if (S.sel < 0 || S.sel >= n) S.sel = n - 1', 'if (S.sel < 0 || S.sel >= n) S.sel = n - 1\n            if (S.phase === "closed" && !S.request && cfg.value >= 0 && cfg.value < n) S.sel = cfg.value')
// avisa a escolha no toque que fecha o menu
swap('S.request = { kind: "close", target: r >= 0 ? r : S.sel }', 'S.request = { kind: "close", target: r >= 0 ? r : S.sel }\n                if (r >= 0) cfgRef.current.onSelect?.(r)')
// a altura do componente acompanha o estado: só a pílula fechado; com o menu, até o fim dele
swap('            const Lc = L\n', '            const Lc = L\n            const need = Math.ceil(S.phase === "closed" && !S.request ? Lc.py + Lc.ph + 14 : Lc.my + Lc.mh + 36)\n            if (root.style.height !== need + "px") { root.style.height = need + "px"; resize() }\n')
swap('minWidth: 1200,', 'minWidth: 0,')
swap('minHeight: 800,', 'minHeight: 0,')
swap('                height: "100%",\n                ...style,', '                height: 76,\n                touchAction: "manipulation",\n                ...style,')
swap('const background = props.background || "#000000"', 'const background = props.background || "transparent"')

const head = `// @ts-nocheck
// PORTE FIEL de Pixel Swarm Dropdown (OriginKit). Gerado por scripts/port-dropdown.mjs; não editar à mão.
`
mkdirSync(new URL('../src/fx/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/fx/PixelDropdown.tsx', import.meta.url), head + code)
console.log('ok', (head + code).split('\n').length, 'linhas')
