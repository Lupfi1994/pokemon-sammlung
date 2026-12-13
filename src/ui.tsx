import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cardImage, fallbackImage, FLAG } from './data'
import { photoUrl } from './store'

// ---------------- Icons ----------------
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
export const Icon = {
  home: () => <svg viewBox="0 0 24 24" {...P}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>,
  cards: () => <svg viewBox="0 0 24 24" {...P}><rect x="7" y="3" width="13" height="17" rx="2" /><path d="M4 7v12a2 2 0 0 0 2 2h9" /></svg>,
  scan: () => <svg viewBox="0 0 24 24" {...P} strokeWidth={2}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><rect x="8.5" y="7.5" width="7" height="9" rx="1" /></svg>,
  goal: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" /></svg>,
  budget: () => <svg viewBox="0 0 24 24" {...P}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M16 15h2" /></svg>,
  search: () => <svg viewBox="0 0 24 24" width="19" height="19" {...P}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  close: () => <svg viewBox="0 0 24 24" width="18" height="18" {...P} strokeWidth={2.2}><path d="M6 6l12 12M18 6 6 18" /></svg>,
  gear: () => <svg viewBox="0 0 24 24" width="19" height="19" {...P}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  plus: () => <svg viewBox="0 0 24 24" width="18" height="18" {...P} strokeWidth={2.2}><path d="M12 5v14M5 12h14" /></svg>,
  ext: () => <svg viewBox="0 0 24 24" width="17" height="17" {...P}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>,
  camera: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 8a2 2 0 0 1 2-2h1.5l1.5-2h6l1.5 2H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  box: () => <svg viewBox="0 0 24 24" width="28" height="28" {...P}><path d="m21 8-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8" /></svg>,
}

// ---------------- Bild einer Karte / eines Produkts ----------------
export function Thumb({ path, lang, photo, sealed, qty, showLang, size = 'low', label }: {
  path?: string | null; lang?: string; photo?: string | null; sealed?: boolean; qty?: number; showLang?: boolean
  size?: 'low' | 'high'; label?: string
}) {
  const [src, setSrc] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setOk(false); setFailed(false)
    if (photo) { void photoUrl(photo).then(setSrc); return }
    setSrc(cardImage(path, lang, size))
  }, [path, lang, photo, size])
  const onError = () => {
    if (path && src && src !== fallbackImage(path, size)) setSrc(fallbackImage(path, size))
    else setFailed(true)
  }
  return (
    <div className={`thumb${sealed ? ' sealed' : ''}`}>
      {src && !failed && <img src={src} loading="lazy" decoding="async" alt="" className={ok ? 'ok' : ''} onLoad={() => setOk(true)} onError={onError} />}
      {(!src || failed) && (
        <div className={`placeholder${sealed ? ' sealed-ph' : ''}`}>
          <div>{sealed ? <div className="ph-ico"><Icon.box /></div> : <div className="ph-ico">✦</div>}{label}</div>
        </div>
      )}
      {qty && qty > 1 ? <span className="qty">×{qty}</span> : null}
      {showLang && lang && lang !== 'de' && <span className="lang">{FLAG[lang] ?? lang.toUpperCase()}</span>}
    </div>
  )
}

// ---------------- Sheet ----------------
export function Sheet({ onClose, children, full }: { onClose: () => void; children: ReactNode; full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const start = useRef<number | null>(null)
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc) }
  }, [onClose])
  // Nach unten wischen schließt (nur wenn ganz oben gescrollt)
  const onTouchStart = (e: React.TouchEvent) => { start.current = ref.current!.scrollTop <= 0 ? e.touches[0].clientY : null }
  const onTouchMove = (e: React.TouchEvent) => {
    if (start.current == null) return
    const dy = e.touches[0].clientY - start.current
    if (dy > 0) ref.current!.style.transform = `translateY(${dy}px)`
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (start.current == null) return
    const dy = e.changedTouches[0].clientY - start.current
    ref.current!.style.transition = 'transform .25s ease'
    if (dy > 120) { ref.current!.style.transform = 'translateY(100%)'; setTimeout(onClose, 200) }
    else ref.current!.style.transform = ''
    setTimeout(() => ref.current && (ref.current.style.transition = ''), 260)
    start.current = null
  }
  return (
    <div className="sheet-wrap">
      <div className="sheet-bg" onClick={onClose} />
      <div ref={ref} className={`sheet${full ? ' full' : ''}`} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        <div className="grabber" />
        {children}
      </div>
    </div>
  )
}

// ---------------- Linien-Chart ----------------
export interface Series { label: string; color: string; points: { x: string; y: number | null }[]; dashed?: boolean; fill?: boolean }

export function Chart({ series, height = 170, format }: { series: Series[]; height?: number; format: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 340, H = height, padT = 12, padB = 20
  const xs = series[0]?.points.map(p => p.x) ?? []
  const vals = series.flatMap(s => s.points.map(p => p.y)).filter((v): v is number => v != null)
  if (xs.length < 2 || !vals.length) return <div className="empty small" style={{ padding: 30 }}>Noch zu wenig Verlauf – kommt mit jedem Tag dazu.</div>
  let min = Math.min(...vals), max = Math.max(...vals)
  if (max - min < 1e-9) { min -= 1; max += 1 }
  const pad = (max - min) * 0.12
  min -= pad; max += pad
  const X = (i: number) => (i / (xs.length - 1)) * W
  const Y = (v: number) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB)
  const path = (s: Series) => {
    let d = '', pen = false
    s.points.forEach((p, i) => {
      if (p.y == null) { pen = false; return }
      d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`
      pen = true
    })
    return d
  }
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setHover(Math.max(0, Math.min(xs.length - 1, Math.round(((e.clientX - r.left) / r.width) * (xs.length - 1)))))
  }
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: 'short' })
  const hi = hover ?? xs.length - 1
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
        <defs>
          {series.map((s, k) => (
            <linearGradient key={k} id={`g${k}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity=".28" /><stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {series.map((s, k) => s.fill && (
          <path key={`f${k}`} d={`${path(s)}L${W},${H - padB}L0,${H - padB}Z`} fill={`url(#g${k})`} />
        ))}
        {series.map((s, k) => (
          <path key={k} d={path(s)} fill="none" stroke={s.color} strokeWidth={s.dashed ? 1.4 : 2.2} strokeDasharray={s.dashed ? '4 4' : undefined} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        ))}
        <line x1={X(hi)} x2={X(hi)} y1={padT} y2={H - padB} stroke="rgba(255,255,255,.18)" vectorEffect="non-scaling-stroke" />
        {series.map((s, k) => s.points[hi]?.y != null && (
          <circle key={`c${k}`} cx={X(hi)} cy={Y(s.points[hi].y!)} r="3.5" fill={s.color} stroke="#0f0f14" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ))}
        <text x="0" y={H - 4} fill="#5a5a66" fontSize="10">{fmtDate(xs[0])}</text>
        <text x={W} y={H - 4} fill="#5a5a66" fontSize="10" textAnchor="end">{fmtDate(xs[xs.length - 1])}</text>
      </svg>
      <div className="chart-tip num">
        {fmtDate(xs[hi])} · {series.map(s => s.points[hi]?.y != null ? <span key={s.label} style={{ color: s.color, marginLeft: 6 }}>{s.label} {format(s.points[hi].y!)}</span> : null)}
      </div>
    </div>
  )
}

// ---------------- Toast ----------------
let toastFn: ((t: string) => void) | null = null
export const toast = (t: string) => toastFn?.(t)
export function Toaster() {
  const [t, setT] = useState<string | null>(null)
  useEffect(() => {
    let timer: number
    toastFn = (x: string) => { setT(x); clearTimeout(timer); timer = window.setTimeout(() => setT(null), 2400) }
    return () => { toastFn = null }
  }, [])
  return t ? <div className="toast">{t}</div> : null
}

// ---------------- Fortschrittsring ----------------
export function Ring({ value, max, label, sub }: { value: number; max: number; label: string; sub: string }) {
  const r = 40, c = 2 * Math.PI * r, f = max ? value / max : 0
  return (
    <svg className="ring" viewBox="0 0 92 92">
      <defs>
        <linearGradient id="ringg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ff7ac6" /><stop offset=".5" stopColor="#5ad1ff" /><stop offset="1" stopColor="#ffe27a" />
        </linearGradient>
      </defs>
      <circle cx="46" cy="46" r={r} fill="none" stroke="#24242e" strokeWidth="8" />
      <circle cx="46" cy="46" r={r} fill="none" stroke="url(#ringg)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 46 46)" style={{ transition: 'stroke-dasharray .8s ease' }} />
      <text x="46" y="47" textAnchor="middle" fill="#f5f5f7" fontSize="19" fontWeight="800">{label}</text>
      <text x="46" y="63" textAnchor="middle" fill="#8d8d9b" fontSize="10" fontWeight="600">{sub}</text>
    </svg>
  )
}
