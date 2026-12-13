import { useMemo, useRef, useState } from 'react'
import { eur, sealedCatalog, viewFromCat } from '../data'
import { useAsync, useCatalog, usePrices, type Cat } from '../hooks'
import { go } from '../nav'
import { canScan, scan, uploadPhoto } from '../store'
import type { CatCard, CatSealed, ScanResult, Viewable } from '../types'
import { Icon, Thumb, toast } from '../ui'

/** Foto verkleinern -> JPEG-Blob + Base64 */
async function shrink(file: File, max = 1400): Promise<{ blob: Blob; b64: string; url: string }> {
  const bmp = await createImageBitmap(file)
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/jpeg', 0.85))
  const url = URL.createObjectURL(blob)
  const b64 = await new Promise<string>(r => { const fr = new FileReader(); fr.onload = () => r((fr.result as string).split(',')[1]); fr.readAsDataURL(blob) })
  return { blob, b64, url }
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const numOnly = (s?: string | null) => (s ?? '').replace(/^0+/, '').replace(/\s/g, '').toLowerCase()

/** Karten-Kandidaten zum Scan-Ergebnis */
function matchCards(r: ScanResult, cat: Cat): CatCard[] {
  const nm = norm(r.name)
  const n = numOnly(r.number)
  const total = numOnly(r.total)
  const code = (r.set_code ?? '').toLowerCase()
  const setName = norm(r.set_name ?? '')
  const scored: [number, CatCard][] = []
  for (const c of cat.cards) {
    const s = cat.sets[c[3]]
    let sc = 0
    const cn = norm(c[2])
    if (cn === nm) sc += 5; else if (cn.includes(nm) || nm.includes(cn)) sc += 3; else if (nm.split(' ')[0] && cn.includes(nm.split(' ')[0])) sc += 1
    if (n && numOnly(c[4]) === n) sc += 4
    if (code && s?.[1]?.toLowerCase() === code) sc += 3
    if (setName && s && norm(s[0]) === setName) sc += 3
    if (total && s && /\d/.test(c[4] ?? '') && Number(numOnly(c[4])) > Number(total)) sc += 1   // Secret Rare
    if ((r.language === 'ja') === (c[7] === 'ja')) sc += 1
    if (sc >= 6) scored.push([sc, c])
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, 12).map(x => x[1])
}

function matchSealed(r: ScanResult, list: CatSealed[]): CatSealed[] {
  const words = norm(`${r.name} ${r.set_name ?? ''}`).split(' ').filter(w => w.length > 2)
  return list.map(p => [words.filter(w => norm(`${p[1]} ${p[3]}`).includes(w)).length, p] as const)
    .filter(x => x[0] >= Math.min(2, words.length)).sort((a, b) => b[0] - a[0]).slice(0, 12).map(x => x[1])
}

export default function Scan() {
  const cat = useCatalog()
  const pr = usePrices()
  const sealed = useAsync(sealedCatalog)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [shot, setShot] = useState<{ url: string; blob: Blob } | null>(null)
  const [results, setResults] = useState<{ r: ScanResult; cards: CatCard[]; sealed: CatSealed[] }[] | null>(null)
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<'card' | 'sealed'>('card')

  const onFile = async (f?: File) => {
    if (!f || !cat) return
    setBusy(true); setResults(null)
    try {
      const { blob, b64, url } = await shrink(f)
      setShot({ url, blob })
      const rs = await scan(b64)
      setResults(rs.map(r => ({ r, cards: r.kind === 'card' ? matchCards(r, cat) : [], sealed: r.kind === 'sealed' && sealed ? matchSealed(r, sealed) : [] })))
    } catch (e) { toast(`Scan fehlgeschlagen: ${(e as Error).message}`) } finally { setBusy(false) }
  }

  const pick = async (v: Viewable) => {
    let photo: string | null = null
    if (shot && v.kind === 'sealed') { try { photo = await uploadPhoto(shot.blob) } catch { /* ohne Foto */ } }
    go({ edit: { v, photo } })
  }

  // Manuelle Suche
  const hits = useMemo(() => {
    const w = norm(q).split(' ').filter(Boolean)
    if (!w.length || !cat) return []
    if (mode === 'card') {
      const out: CatCard[] = []
      for (const c of cat.cards) {
        const s = cat.sets[c[3]]
        const hay = norm(`${c[2]} ${s?.[0] ?? ''} ${s?.[1] ?? ''} ${c[4] ?? ''} ${c[5]}`)
        if (w.every(x => hay.includes(x))) out.push(c)
        if (out.length > 400) break
      }
      return out.sort((a, b) => (pr?.p[b[1] ?? -1]?.[1] ?? 0) - (pr?.p[a[1] ?? -1]?.[1] ?? 0)).slice(0, 90)
    }
    return (sealed ?? []).filter(p => w.every(x => norm(`${p[1]} ${p[2]} ${p[3]}`).includes(x)))
      .sort((a, b) => (pr?.p[b[0]]?.[1] ?? 0) - (pr?.p[a[0]]?.[1] ?? 0)).slice(0, 90)
  }, [q, mode, cat, sealed, pr])

  const sealedView = (p: CatSealed): Viewable => ({ tcg_id: null, id_product: p[0], kind: 'sealed', name: p[1], set_name: p[3] || p[2], number: null, rarity: p[2], language: 'de' })
  const price = (pid: number | null) => { const x = pr?.p[pid ?? -1]; return x ? eur((x[0] ?? x[1] ?? 0) / 100) : '–' }

  return (
    <div className="view">
      <div className="head"><div><h1>Hinzufügen</h1><div className="sub">Scannen oder suchen</div></div></div>

      <div className="scan-hero">
        <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={e => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
        {busy ? <>
          {shot && <img className="preview-img" src={shot.url} alt="" />}
          <div className="spinner" /><div className="muted small">Karte wird erkannt …</div>
        </> : <>
          <button className="scan-big" disabled={!canScan || !cat} onClick={() => input.current?.click()}><Icon.camera /></button>
          <div style={{ fontWeight: 800, fontSize: 18 }}>Karte oder Produkt scannen</div>
          <div className="muted small" style={{ marginTop: 4 }}>{canScan ? 'Foto machen – die KI erkennt Set, Nummer und Sprache.' : 'Scannen ist verfügbar, sobald die App online eingerichtet ist.'}</div>
        </>}
      </div>

      {results && results.map((res, k) => (
        <div key={k}>
          <h2 className="sec">Erkannt: {res.r.name} <small>{[res.r.set_name, res.r.number && `#${res.r.number}${res.r.total ? '/' + res.r.total : ''}`, res.r.language?.toUpperCase()].filter(Boolean).join(' · ')}</small></h2>
          {res.r.kind === 'card' && (res.cards.length
            ? <div className="grid">{res.cards.map(c => (
              <button key={c[0]} className="tile" onClick={() => pick({ ...viewFromCat(c, cat!.sets), language: res.r.language || (c[7] === 'ja' ? 'ja' : 'de') })}>
                <Thumb path={c[6]} lang={res.r.language} label={c[2]} />
                <div className="t-name ellipsis">{c[2]}</div>
                <div className="tiny muted ellipsis">{cat!.sets[c[3]]?.[0]} · #{c[4]}</div>
                <div className="t-price num">{price(c[1])}</div>
              </button>))}</div>
            : <div className="empty small">Keine passende Karte gefunden – unten von Hand suchen.</div>)}
          {res.r.kind === 'sealed' && (res.sealed.length
            ? <div className="list">{res.sealed.map(p => (
              <button key={p[0]} className="li" onClick={() => pick(sealedView(p))}>
                <span className="grow"><div className="ellipsis" style={{ fontWeight: 600 }}>{p[1]}</div><div className="tiny muted">{p[2]}{p[3] ? ` · ${p[3]}` : ''}</div></span>
                <span className="num" style={{ color: 'var(--gold)', fontWeight: 700 }}>{price(p[0])}</span>
              </button>))}</div>
            : <div className="empty small">Kein passendes Produkt gefunden – unten von Hand suchen.</div>)}
        </div>
      ))}

      <h2 className="sec">Suchen</h2>
      <div className="seg full" style={{ marginBottom: 10 }}>
        <button className={mode === 'card' ? 'on' : ''} onClick={() => setMode('card')}>Karten</button>
        <button className={mode === 'sealed' ? 'on' : ''} onClick={() => setMode('sealed')}>Sealed</button>
      </div>
      <div className="search"><Icon.search /><input placeholder={mode === 'card' ? 'z. B. Glurak 151, Mew SIR, 199' : 'z. B. Display 151, Top-Trainer-Box'} value={q} onChange={e => setQ(e.target.value)} />{q && <button onClick={() => setQ('')}><Icon.close /></button>}</div>
      {mode === 'card' && <p className="tiny dim" style={{ margin: '8px 2px 0' }}>Kartennamen auf Englisch/Japanisch (Katalog), Sprache wählst du beim Hinzufügen.</p>}

      <div style={{ marginTop: 14 }}>
        {mode === 'card'
          ? <div className="grid">{(hits as CatCard[]).map(c => (
            <button key={c[0]} className="tile" onClick={() => go({ detail: viewFromCat(c, cat!.sets) })}>
              <Thumb path={c[6]} lang={c[7]} label={c[2]} />
              <div className="t-name ellipsis">{c[2]}</div>
              <div className="tiny muted ellipsis">{cat!.sets[c[3]]?.[0]} · #{c[4]}</div>
              <div className="t-price num">{price(c[1])}</div>
            </button>))}</div>
          : <div className="list" style={{ display: hits.length ? undefined : 'none' }}>{(hits as CatSealed[]).map(p => (
            <button key={p[0]} className="li" onClick={() => go({ detail: sealedView(p) })}>
              <span className="grow"><div className="ellipsis" style={{ fontWeight: 600 }}>{p[1]}</div><div className="tiny muted">{p[2]}{p[3] ? ` · ${p[3]}` : ''}</div></span>
              <span className="num" style={{ color: 'var(--gold)', fontWeight: 700 }}>{price(p[0])}</span>
            </button>))}</div>}
      </div>
    </div>
  )
}
