import { useEffect, useState } from 'react'
import { loadHome, loadHistory } from '../data'
import { computeAchievements, recordsOf, FAMILY_LABEL, type Achievement, type AchievementFamily } from '../achievements'
import { realDurationMinutes } from '../rules'
import { setsOf } from './Evolucao'
import { challengeStatus, CHALLENGE_DEFS, monthlyBadges, type ChallengeKind, type PersonalChallenge } from '../insights'
import type { HistItem } from '../data'
import { HoloFlipBadge } from '../fx/HoloFlipBadge'
import SwingingLanyardBadge from '../fx/SwingingLanyardBadge'

const ICON: Record<AchievementFamily, string> = {
  WORKOUTS: 'M6 6v12M3 9v6M18 6v12M21 9v6M6 12h12',
  STREAK: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  WEEKS: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  VOLUME: 'M6 20h12l-1.5-9h-9zM9 11a3 3 0 1 1 6 0',
  RECORDS: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v2a3 3 0 0 0 4 3M16 6h4v2a3 3 0 0 1-4 3M12 13v4M8 20h8',
  SPECIAL: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
}

function HoloOverlay({ a, onClose }: { a: Achievement; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <div className="holo-overlay" role="dialog" aria-modal="true" aria-label={a.title} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        <HoloFlipBadge icon={ICON[a.family]} title={a.title} kicker={FAMILY_LABEL[a.family]} description={a.description} rarity={FAMILY_LABEL[a.family]} stats={[{ label: 'Meta', value: 100 }]} />
        <button className="btn block" style={{ marginTop: 16 }} onClick={onClose}>Fechar</button>
      </div>
    </div>
  )
}

/** Foto do crachá: desenhada na hora com os números do atleta (nada sai do aparelho). */
function crachaImagem(unlocked: number, total: number, treinos: number): string {
  const c = document.createElement('canvas'); c.width = 600; c.height = 780
  const x = c.getContext('2d')!
  const css = getComputedStyle(document.documentElement)
  const accent = css.getPropertyValue('--accent').trim() || '#c6f24e'
  const g = x.createLinearGradient(0, 0, 600, 780); g.addColorStop(0, '#14161a'); g.addColorStop(1, '#0a0b0d')
  x.fillStyle = g; x.fillRect(0, 0, 600, 780)
  x.strokeStyle = accent; x.globalAlpha = .18; x.lineWidth = 2
  for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(520, 150, 60 + i * 46, 0, Math.PI * 2); x.stroke() }
  x.globalAlpha = 1
  x.fillStyle = '#ffffff'; x.font = '600 34px system-ui, sans-serif'; x.fillText('GymTracker', 44, 80)
  x.fillStyle = accent; x.font = '700 250px system-ui, sans-serif'; x.fillText(String(unlocked), 38, 450)
  x.fillStyle = '#c9ccd2'; x.font = '500 40px system-ui, sans-serif'; x.fillText(`de ${total} conquistas`, 44, 520)
  x.fillStyle = '#ffffff'; x.font = '600 46px system-ui, sans-serif'; x.fillText(`${treinos} treinos`, 44, 650)
  x.fillStyle = '#c9ccd2'; x.font = '500 30px system-ui, sans-serif'; x.fillText('registrados no histórico', 44, 696)
  return c.toDataURL('image/png')
}

function CrachaOverlay({ img, onClose }: { img: string; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  return (
    <div className="holo-overlay" role="dialog" aria-modal="true" aria-label="Meu crachá" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(92vw, 420px)' }}>
        <div className="cracha-stage"><SwingingLanyardBadge background="transparent" strapColor="#5A5D63" cardColor="#F2F2F2" image={{ src: img, alt: 'Crachá do atleta' }} size={340} /></div>
        <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '8px 0' }}>Pegue o crachá e jogue.</p>
        <button className="btn block" onClick={onClose}>Fechar</button>
      </div>
    </div>
  )
}

function Badge({ a }: { a: Achievement }) {
  const [open, setOpen] = useState(false)
  const on = a.progress >= a.target
  return (
    <div className={'card row ach' + (on ? ' on' : '')}>
      <button className="medal" disabled={!on} aria-label={on ? 'Abrir selo' : 'Bloqueada'} onClick={() => setOpen(true)}>
        <span className="face front"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={on ? ICON[a.family] : 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z'} /></svg></span>
        <span className="face back" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ICON[a.family]} /></svg></span>
      </button>
      <div className="grow">
        <b>{a.title}</b>
        <div className="muted">{a.description}</div>
        {open && <HoloOverlay a={a} onClose={() => setOpen(false)} />}
        {!on && <div className="row" style={{ marginTop: 6 }}><div className="prog grow"><i style={{ width: `${Math.min(100, (a.progress / a.target) * 100)}%` }} /></div><small className="num">{Math.min(a.progress, a.target)}/{a.target}</small></div>}
      </div>
    </div>
  )
}

const CH_KEY = 'gt-challenge'
const readChallenge = (): PersonalChallenge | null => { try { return JSON.parse(localStorage.getItem(CH_KEY) ?? 'null') } catch { return null } }

function Desafio({ hist }: { hist: HistItem[] }) {
  const [ch, setCh] = useState<PersonalChallenge | null>(readChallenge)
  const start = (kind: ChallengeKind) => { const c = { kind, start: new Date().toISOString() }; try { localStorage.setItem(CH_KEY, JSON.stringify(c)) } catch { /* sem armazenamento */ } setCh(c) }
  const stop = () => { try { localStorage.removeItem(CH_KEY) } catch { /* sem armazenamento */ } setCh(null) }
  const st = ch ? challengeStatus(ch, hist) : null
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="label">Desafio pessoal</div>
      {ch && st ? (
        <>
          <b>{CHALLENGE_DEFS[ch.kind].title}</b>
          <div className="row"><div className="prog grow"><i style={{ width: `${Math.min(100, (st.progress / st.target) * 100)}%` }} /></div><small className="num">{Math.min(st.progress, st.target)}/{st.target}</small></div>
          <div className="muted">{st.done ? 'Desafio cumprido. Parabéns!' : st.expired ? 'O prazo acabou. Tente de novo.' : `Faltam ${st.daysLeft} dias.`}</div>
          <button className="btn" onClick={stop}>{st.done || st.expired ? 'Novo desafio' : 'Desistir'}</button>
        </>
      ) : (
        <>
          <div className="muted">Escolha uma meta de 30 dias; o progresso vem dos seus treinos.</div>
          {(Object.keys(CHALLENGE_DEFS) as ChallengeKind[]).map((k) => <button key={k} className="btn" onClick={() => start(k)}>{CHALLENGE_DEFS[k].title}</button>)}
        </>
      )}
    </div>
  )
}

export function Conquistas() {
  const [hist, setHist] = useState<HistItem[]>([])
  const [list, setList] = useState<Achievement[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cracha, setCracha] = useState<string | null>(null)
  const load = () => {
    setError(null)
    Promise.all([loadHistory(), loadHome()]).then(([h, home]) => {
      setHist(h)
      const sessions = h.map((w) => ({
        start: new Date(w.started_at),
        minutes: realDurationMinutes(w.finished_at ? Math.round((Date.parse(w.finished_at) - Date.parse(w.started_at)) / 60000) : null, w.started_at, w.sets.map((s) => s.completed_at)),
      }))
      const sets = setsOf(h)
      setList([...monthlyBadges(h, home.goal), ...computeAchievements({ sessions, weeklyGoal: home.goal, totalVolumeKg: sets.reduce((a, s) => a + s.reps * s.kg, 0), exercisesWithRecord: recordsOf(sets).length })])
    }).catch((e: Error) => setError(e.message))
  }
  useEffect(load, [])

  if (error) return <><div className="title">Conquistas</div><div className="card"><p className="error">{error}</p><button className="btn" onClick={load}>Tentar de novo</button></div></>
  if (!list) return <><div className="title">Conquistas</div><div className="skel" /><div className="skel" /></>
  const families = [...new Set(list.map((a) => a.family))]
  return (
    <>
      <div className="title">Conquistas</div>
      <div className="big num" style={{ fontSize: 22 }}>{list.filter((a) => a.progress >= a.target).length} de {list.length} desbloqueadas</div>
      <button className="btn block" onClick={() => setCracha(crachaImagem(list.filter((a) => a.progress >= a.target).length, list.length, hist.length))}>Ver meu crachá</button>
      {cracha && <CrachaOverlay img={cracha} onClose={() => setCracha(null)} />}
      <Desafio hist={hist} />
      {families.map((f) => (
        <div key={f} style={{ display: 'contents' }}>
          <div className="label" style={{ marginTop: 8 }}>{FAMILY_LABEL[f]}</div>
          {list.filter((a) => a.family === f).map((a) => <Badge key={a.id} a={a} />)}
        </div>
      ))}
      <p className="muted" style={{ fontSize: 12 }}>Volume e recordes consideram os últimos 300 treinos.</p>
    </>
  )
}
