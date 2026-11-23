/** Interruptor: o <input role="switch"> continua sendo o controle (teclado, leitor de tela); o desenho é animado por fx/stretch (Stretch Pill Toggle). */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-ui" />
    </label>
  )
}
