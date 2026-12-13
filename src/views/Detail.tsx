import { useEffect, useMemo, useRef, useState } from 'react'
import { cardImage, cardmarketLink, CONDITIONS, eur, fallbackImage, FLAG, history, isIR, LANGS, pct, viewFromItem } from '../data'
import { useAsync, useCatalog, usePrices } from '../hooks'
import { go } from '../nav'
import { deleteItem, photoUrl, saveCollection, useStore } from '../store'
import type { Viewable } from '../types'
import { Chart, Icon, Sheet, toast } from '../ui'

const RANGES = [['1M', 31], ['3M', 92], ['1J', 366], ['Alle', 99999]] as const

export default function Detail({ v }: { v: Viewable }) {
  const { items, collections } = useStore()
  const cat = useCatalog()
  const pr = usePrices()
  const close = () => go({ detail: null })
  const item = v.item ? items.find(i => i.id === v.item!.id) ?? v.item : undefined
  const path = v.tcg_id ? cat?.byId.get(v.tcg_id)?.[6] : null
  const p = pr?.p[v.id_product ?? -1]
  const hist = useAsync(() => (v.id_product ? history(v.id_product) : Promise.resolve([])), [v.id_product])
  const [range, setRange] = useState<number>(99999)
  const [showColl, setShowColl] = useState(false)
  const same = items.filter(i => !i.sold_date && i.id !== item?.id && ((v.tcg_id && i.tcg_id === v.tcg_id) || (!v.tcg_id && v.id_product && i.id_product === v.id_product)))

  const pts = useMemo(() => {
    const from = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10)
    return (hist ?? []).filter(h => h.date >= from)
  }, [hist, range])
  const first = (hist ?? []).find(h => h.low != null || h.trend != null)
  const now = p ? (p[1] ?? p[0]) : null
  const change = first && now != null && (first.trend ?? first.low) ? ((now / 100) / (first.trend ?? first.low)! - 1) * 100 : null

  return (
    <Sheet onClose={close} full>
      <button className="icon-btn sheet-close" onClick={close} aria-label="Schließen"><Icon.close /></button>
      <Hero path={path} lang={item?.language ?? v.language} photo={item?.photo} sealed={v.kind === 'sealed'} />

      <h2 className="d-title">{v.name}</h2>
      <div className="d-meta">
        <span>{v.set_name}{v.number ? ` · #${v.number}` : ''}</span>
        {v.rarity && <span className={`tag${isIR(v.rarity) ? ' ir' : ''}`}>{v.rarity}</span>}
        {item && <span className="tag">{FLAG[item.language] ?? item.language}</span>}
        {item?.grading && <span className="tag gold">{item.grading} {item.grade ?? ''}</span>}
      </div>

      <div className="prices num">
        <div className="main"><div className="k">ab-Preis</div><div className="v">{eur(p?.[0] != null ? p[0] / 100 : null)}</div></div>
        <div><div className="k">Trend</div><div className="v">{eur(p?.[1] != null ? p[1] / 100 : null)}</div></div>
        <div><div className="k">Ø 30 Tage</div><div className="v">{eur(p?.[2] != null ? p[2] / 100 : null)}</div></div>
      </div>
      {change != null && <div className="small muted" style={{ margin: '2px 2px 8px' }}>
        Seit {new Date(first!.date).toLocaleDateString('de-DE')}: <b className={change >= 0 ? 'up' : 'down'}>{pct(change)}</b> (Trend)
      </div>}

      <div className="panel" style={{ padding: '12px 10px 10px' }}>
        <Chart format={x => eur(x)} series={[
          { label: 'ab', color: '#f3cf6b', fill: true, points: pts.map(h => ({ x: h.date, y: h.low })) },
          { label: 'Trend', color: '#5ad1ff', points: pts.map(h => ({ x: h.date, y: h.trend })) },
        ]} />
        <div className="seg full" style={{ marginTop: 6 }}>
          {RANGES.map(([l, d]) => <button key={l} className={range === d ? 'on' : ''} onClick={() => setRange(d)}>{l}</button>)}
        </div>
      </div>

      {item && <>
        <h2 className="sec">Mein Exemplar</h2>
        <div className="panel kv num">
          <span>Anzahl</span><span>{item.qty}</span>
          <span>Sprache</span><span>{LANGS[item.language] ?? item.language}</span>
          {item.kind === 'card' && <><span>Zustand</span><span>{item.grading ? `${item.grading} ${item.grade ?? ''}` : CONDITIONS[item.condition ?? 'NM']?.[0]}</span></>}
          <span>Kaufpreis</span><span>{item.purchase_price != null ? `${eur(item.purchase_price)}${item.qty > 1 ? ' / Stk.' : ''}` : '–'}</span>
          <span>Kaufdatum</span><span>{item.purchase_date ? new Date(item.purchase_date).toLocaleDateString('de-DE') : '–'}</span>
          {item.sold_date && <><span>Verkauft</span><span>{eur(item.sold_price)} am {new Date(item.sold_date).toLocaleDateString('de-DE')}</span></>}
          {item.purchase_price != null && now != null && !item.sold_date && <>
            <span>Gewinn/Verlust</span>
            <span className={now / 100 - item.purchase_price >= 0 ? 'up' : 'down'}>{eur((now / 100 - item.purchase_price) * item.qty)}</span>
          </>}
          {item.notes && <><span>Notiz</span><span style={{ fontWeight: 400 }}>{item.notes}</span></>}
        </div>
      </>}

      {same.length > 0 && <p className="small muted" style={{ margin: '14px 2px 0' }}>Du hast diese Karte {item ? 'zusätzlich ' : ''}{same.reduce((s, i) => s + i.qty, 0)}× im Bestand.
        {same.map(s => <button key={s.id} className="tag" style={{ marginLeft: 6 }} onClick={() => go({ detail: viewFromItem(s) })}>öffnen</button>)}</p>}

      <div className="actions">
        {item ? <>
          <button className="btn primary" onClick={() => go({ edit: { v: viewFromItem(item) } })}>Bearbeiten</button>
          <button className="btn" onClick={() => setShowColl(x => !x)}>Zu Sammlung</button>
        </> : <button className="btn primary wide" onClick={() => go({ edit: { v } })}><Icon.plus /> Zur Sammlung hinzufügen</button>}
        <a className="btn wide" href={cardmarketLink(v)} target="_blank" rel="noopener">Auf Cardmarket ansehen <Icon.ext /></a>
        {item && <button className="btn danger wide" onClick={async () => {
          if (!confirm(`„${item.name}“ aus dem Bestand löschen?`)) return
          await deleteItem(item.id); close(); toast('Gelöscht')
        }}>Löschen</button>}
      </div>

      {showColl && item && (
        <div className="list" style={{ marginTop: 12 }}>
          {collections.length === 0 && <div className="li muted small">Noch keine Sammlungen – lege im Tab „Sammlung“ eine an.</div>}
          {collections.map(c => {
            const on = c.item_ids.includes(item.id)
            return <button key={c.id} className="li" onClick={() => saveCollection({ ...c, item_ids: on ? c.item_ids.filter(x => x !== item.id) : [...c.item_ids, item.id] })}>
              <span className="grow">{c.name}</span><span style={{ color: on ? 'var(--gold)' : 'var(--dim)', fontWeight: 800 }}>{on ? '✓' : '+'}</span>
            </button>
          })}
        </div>
      )}
    </Sheet>
  )
}

/** Große Karte mit Holo-Glanz (Finger/Maus oder iPhone kippen) */
function Hero({ path, lang, photo, sealed }: { path?: string | null; lang: string; photo?: string | null; sealed: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [gyro, setGyro] = useState(false)
  useEffect(() => {
    if (photo) void photoUrl(photo).then(setSrc)
    else setSrc(cardImage(path, lang, 'high'))
  }, [path, lang, photo])

  const apply = (fx: number, fy: number) => {   // fx, fy in -1..1
    const el = ref.current
    if (!el) return
    el.style.transform = `rotateY(${fx * 14}deg) rotateX(${-fy * 14}deg)`
    el.style.setProperty('--x', `${50 + fx * 40}%`)
    el.style.setProperty('--y', `${50 + fy * 40}%`)
    el.style.setProperty('--bx', `${50 + fx * 50}%`)
    el.style.setProperty('--by', `${50 + fy * 50}%`)
    el.style.setProperty('--o', '1')
  }
  const reset = () => {
    const el = ref.current
    if (!el || gyro) return
    el.style.transform = ''
    el.style.setProperty('--o', '0')
  }
  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    apply(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1)
  }
  useEffect(() => {
    if (!gyro) return
    const h = (e: DeviceOrientationEvent) => {
      const fx = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 30))
      const fy = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 30))
      apply(fx, fy)
    }
    window.addEventListener('deviceorientation', h)
    return () => window.removeEventListener('deviceorientation', h)
  }, [gyro])
  const enableGyro = async () => {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    try {
      if (D.requestPermission && (await D.requestPermission()) !== 'granted') return
      setGyro(g => !g)
      if (gyro) reset()
    } catch { toast('Bewegungssensor nicht verfügbar') }
  }
  const imgErr = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (path && !e.currentTarget.src.includes('/en/')) e.currentTarget.src = fallbackImage(path, 'high')
  }

  return (
    <div className="detail-hero" style={{ perspective: 900 }}>
      {src && <div className="glow" style={{ backgroundImage: `url(${src})` }} />}
      <div ref={ref} className={`card3d${sealed ? ' sealed' : ''}`} onPointerMove={onMove} onPointerLeave={reset}>
        {src ? <img src={src} alt="" onError={imgErr} /> : <div className={`placeholder${sealed ? ' sealed-ph' : ''}`} style={{ borderRadius: 'inherit' }}><div className="ph-ico">{sealed ? <Icon.box /> : '✦'}</div></div>}
        {!sealed && <div className="shine" />}
      </div>
      {!sealed && 'DeviceOrientationEvent' in window && <button className="holo-btn" onClick={enableGyro}>{gyro ? '✦ Holo an' : '✦ Kippen'}</button>}
    </div>
  )
}
