// Escolha do tema: casca do Pixel Swarm Dropdown (OriginKit, em fx/PixelDropdown.tsx) com as cores do tema atual.
// O desenho é um canvas; quem usa teclado ou leitor de tela tem uma lista de verdade, invisível, no mesmo lugar.
import PixelSwarmDropdown from '../fx/PixelDropdown'
import { resolveMode, THEMES, type Mode } from '../themes'

export default function ThemeSelect({ theme, mode, onChange }: { theme: string; mode: Mode; onChange: (id: string) => void }) {
  const m = resolveMode(mode, typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches)
  const current = Math.max(0, THEMES.findIndex((t) => t.id === theme))
  const skin = THEMES[current][m]
  return (
    <div className="theme-select">
      <select aria-label="Tema" value={THEMES[current].id} onChange={(e) => onChange(e.target.value)}>
        {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}: {t.tagline}</option>)}
      </select>
      <div aria-hidden="true">
        <PixelSwarmDropdown
          label="Tema" value={current} onSelect={(i: number) => onChange(THEMES[i].id)}
          options={THEMES.map((t) => ({ label: t.name, color: t[m].accent }))}
          size={460} font={{ fontFamily: skin.font, fontSize: '26px', fontWeight: 400 }}
          advanced={{ pillColor: skin.surface2, pillBorder: skin.line, menuColor: skin.surface2, menuBorder: skin.line, hoverColor: skin.surface, labelColor: skin.muted, valueColor: skin.text, rowColor: skin.text }}
        />
      </div>
    </div>
  )
}
