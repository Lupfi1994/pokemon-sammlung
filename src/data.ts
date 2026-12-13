import type { CatCard, CatSealed, CatSet, Gen1, Item, Price, Viewable } from './types'
import { ARCHIVE_URL } from './config'

const BASE = import.meta.env.BASE_URL
const IMG = 'https://assets.tcgdex.net/'

let catalogP: Promise<{ sets: Record<string, CatSet>; cards: CatCard[]; byId: Map<string, CatCard>; byPid: Map<number, CatCard> }> | null = null
let pricesP: Promise<{ stand: string; p: Record<string, Price> }> | null = null
let gen1P: Promise<Gen1[]> | null = null
let sealedP: Promise<CatSealed[]> | null = null

const json = <T,>(f: string): Promise<T> => fetch(`${BASE}data/${f}`).then(r => {
  if (!r.ok) throw new Error(`${f}: ${r.status}`)
  return r.json()
})

export function catalog() {
  return (catalogP ??= json<{ sets: Record<string, CatSet>; cards: CatCard[] }>('catalog.json').then(d => {
    const byId = new Map<string, CatCard>(), byPid = new Map<number, CatCard>()
    for (const c of d.cards) {
      byId.set(c[0], c)
      if (c[1] && (!byPid.has(c[1]) || byPid.get(c[1])![7] !== 'en')) byPid.set(c[1], c)
    }
    return { ...d, byId, byPid }
  }))
}
export const prices = () => (pricesP ??= json('prices.json'))
export const gen1 = () => (gen1P ??= json('gen1.json'))
export const sealedCatalog = () => (sealedP ??= json('sealed.json'))

// ---------- Bilder ----------
export function cardImage(path: string | undefined | null, lang: string | undefined, size: 'low' | 'high' = 'low') {
  if (!path) return null
  let p = path
  if (lang && p.startsWith('en/') && ['de', 'fr', 'it', 'es', 'pt'].includes(lang)) p = lang + p.slice(2)
  return `${IMG}${p}/${size}.webp`
}
export const fallbackImage = (path: string, size: 'low' | 'high' = 'low') => `${IMG}${path}/${size}.webp`
export const setLogo = (path: string) => (path ? `${IMG}${path}.webp` : null)

// ---------- Preise ----------
export const CONDITIONS: Record<string, [string, number]> = {
  MT: ['Mint', 1], NM: ['Near Mint', 1], EX: ['Excellent', 0.85], GD: ['Good', 0.7],
  LP: ['Light Played', 0.55], PL: ['Played', 0.4], PO: ['Poor', 0.25],
}
export const condFactor = (i: Pick<Item, 'kind' | 'condition' | 'grading'>) =>
  i.kind === 'card' && !i.grading ? (CONDITIONS[i.condition ?? 'NM']?.[1] ?? 1) : 1

/** Stückpreis in € (null = unbekannt) */
export function unitPrice(p: Price | undefined, mode: 'low' | 'trend') {
  if (!p) return null
  const v = mode === 'low' ? (p[0] ?? p[1]) : (p[1] ?? p[0])
  return v == null ? null : v / 100
}
export function itemValue(i: Item, p: Price | undefined, mode: 'low' | 'trend') {
  const u = unitPrice(p, mode)
  return u == null ? null : u * i.qty * condFactor(i)
}

const eurFmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const eurFmt0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const eur = (v: number | null | undefined, round = false) =>
  v == null ? '–' : (round && Math.abs(v) >= 100 ? eurFmt0 : eurFmt).format(v)
export const pct = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1).replace('.', ',')} %`

// ---------- Preisarchiv (Monat × Shard) ----------
type Shard = { d: string[]; p: Record<string, [Array<number | null>, Array<number | null>]> }
const shardCache = new Map<string, Promise<Shard | null>>()

function months(fromMonth: string, toDate: string) {
  const out: string[] = []
  let [y, m] = fromMonth.split('-').map(Number)
  const [ty, tm] = toDate.slice(0, 7).split('-').map(Number)
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    if (++m > 12) { m = 1; y++ }
  }
  return out
}

async function loadShard(month: string, shard: number): Promise<Shard | null> {
  const url = `${ARCHIVE_URL}/${month}/s${String(shard).padStart(2, '0')}.json.gz`
  const key = url
  if (!shardCache.has(key)) {
    shardCache.set(key, (async () => {
      const r = await fetch(url)
      if (!r.ok || !r.body) return null
      // Server kann bereits entpackt ausliefern (Content-Encoding) – erste Bytes prüfen
      const buf = new Uint8Array(await r.arrayBuffer())
      let text: string
      if (buf[0] === 0x1f && buf[1] === 0x8b) {
        const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))
        text = await new Response(ds).text()
      } else text = new TextDecoder().decode(buf)
      return JSON.parse(text) as Shard
    })().catch(() => null))
  }
  return shardCache.get(key)!
}

export const ARCHIVE_START = '2026-10'

/** Verlauf eines Produkts: [{date, low, trend}] in € */
export async function history(pid: number) {
  const { stand } = await prices()
  const ms = months(ARCHIVE_START, stand)
  const shards = await Promise.all(ms.map(m => loadShard(m, pid % 64)))
  const out: { date: string; low: number | null; trend: number | null }[] = []
  for (const s of shards) {
    if (!s) continue
    const ser = s.p[pid]
    s.d.forEach((date, i) => {
      if (!ser) return
      const low = ser[0][i], trend = ser[1][i]
      if (low == null && trend == null) return
      out.push({ date, low: low == null ? null : low / 100, trend: trend == null ? null : trend / 100 })
    })
  }
  return out
}

/** Wertverlauf der Sammlung (Summe je Tag) */
export async function valueHistory(items: Item[], mode: 'low' | 'trend') {
  const { stand } = await prices()
  const withPid = items.filter(i => i.id_product)
  const shardIds = [...new Set(withPid.map(i => i.id_product! % 64))]
  const ms = months(ARCHIVE_START, stand)
  const all = await Promise.all(ms.flatMap(m => shardIds.map(s => loadShard(m, s).then(r => [m, s, r] as const))))
  const days = new Map<string, number>()
  const cost = new Map<string, number>()
  const last = new Map<number, number>()  // letzter bekannter Preis je Produkt (Lücken füllen)
  const byMonth = new Map<string, Map<number, Shard | null>>()
  for (const [m, s, r] of all) {
    if (!byMonth.has(m)) byMonth.set(m, new Map())
    byMonth.get(m)!.set(s, r)
  }
  for (const m of ms) {
    const shards = byMonth.get(m)
    const anyShard = shards && [...shards.values()].find(Boolean)
    if (!anyShard) continue
    anyShard.d.forEach((date, di) => {
      let sum = 0, c = 0
      for (const it of withPid) {
        if (it.purchase_date && it.purchase_date > date) continue
        if (it.sold_date && it.sold_date <= date) continue
        const ser = shards!.get(it.id_product! % 64)?.p[it.id_product!]
        let v: number | null | undefined = null
        if (ser) v = mode === 'low' ? (ser[0][di] ?? ser[1][di]) : (ser[1][di] ?? ser[0][di])
        if (v != null) last.set(it.id_product!, v)
        else v = last.get(it.id_product!)
        if (v != null) sum += (v / 100) * it.qty * condFactor(it)
        c += (it.purchase_price ?? 0) * it.qty
      }
      days.set(date, sum)
      cost.set(date, c)
    })
  }
  return [...days.entries()].map(([date, value]) => ({ date, value, cost: cost.get(date) ?? 0 }))
}

// ---------- Hilfen ----------
export const isIR = (rarity: string | null | undefined) => !!rarity && /illustration/i.test(rarity)
export const LANGS: Record<string, string> = { de: 'Deutsch', en: 'Englisch', ja: 'Japanisch', fr: 'Französisch', it: 'Italienisch', es: 'Spanisch', pt: 'Portugiesisch', ko: 'Koreanisch', zh: 'Chinesisch' }
export const FLAG: Record<string, string> = { de: 'DE', en: 'EN', ja: 'JP', fr: 'FR', it: 'IT', es: 'ES', pt: 'PT', ko: 'KR', zh: 'CN' }

export function cardmarketLink(v: Pick<Viewable, 'name'>) {
  const n = v.name.replace(/\s*\[.*?\]/g, '').trim()
  return `https://www.cardmarket.com/de/Pokemon/Products/Search?searchString=${encodeURIComponent(n)}`
}

export function viewFromCat(c: CatCard, sets: Record<string, CatSet>): Viewable {
  return { tcg_id: c[0], id_product: c[1], kind: 'card', name: c[2], set_name: sets[c[3]]?.[0] ?? '', number: c[4], rarity: c[5], language: c[7] === 'ja' ? 'ja' : 'de' }
}
export function viewFromItem(i: Item): Viewable {
  return { item: i, tcg_id: i.tcg_id, id_product: i.id_product, kind: i.kind, name: i.name, set_name: i.set_name, number: i.number, rarity: i.rarity, language: i.language }
}

export const uid = () => crypto.randomUUID()
export const today = () => new Date().toISOString().slice(0, 10)
