import { useEffect, useRef } from 'react'
import { createGooey } from './gooey'

/** Confirmação destrutiva: lixeira que se abre em "Apagar / Cancelar" (porte fiel do Gooey Delete Confirm, OriginKit). */
export function GooeyConfirm({ confirm, cancel = 'Cancelar', onConfirm, onCancel }: { confirm: string; cancel?: string; onConfirm: () => void; onCancel: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const cb = useRef({ onConfirm, onCancel })
  cb.current = { onConfirm, onCancel }
  useEffect(() => {
    const g = createGooey({ open: confirm, confirm, cancel, kind: 'danger', autoOpen: true, onConfirm: () => cb.current.onConfirm(), onCancel: () => cb.current.onCancel() })
    host.current?.append(g.el)
    return () => { g.destroy(); g.el.remove() }
  }, [confirm, cancel])
  return <div ref={host} />
}
