import { useMemo } from 'react'
import { eur, isIR, viewFromCat } from '../data'
import { useCatalog, useGen1, usePrices } from '../hooks'
import { go } from '../nav'
import { useStore } from '../store'
import { Icon, Sheet, Thumb } from '../ui'

/** Alle Karten zu einer Pokédex-Nummer: IR zuerst, dann nach Preis */
export default function DexSheet({ dex }: { dex: number }) {
  const cat = useCatalog()
  const gen = useGen1()
  const pr = usePrices()
  const { items } = useStore()
  const d = gen?.find(x => x.dex === dex)
  const owned = new Set(items.filter(i => !i.sold_date && i.tcg_id).map(i => i.tcg_id!))
  const close = () => go({ dex: null })

  const cards = useMemo(() => {
    if (!d || !cat) return { ir: [], other: [] }
    const all = d.cards.map(id => cat.byId.get(id)!).filter(Boolean)
    const pv = (c: typeof all[number]) => pr?.p[c[1] ?? -1]?.[0] ?? pr?.p[c[1] ?? -1]?.[1] ?? 0
    const ir = all.filter(c => isIR(c[5])).sort((a, b) => pv(a) - pv(b))
    const other = all.filter(c => !isIR(c[5]) && c[1]).sort((a, b) => pv(b) - pv(a)).slice(0, 60)
    return { ir, other }
  }, [d, cat, pr])

  const tile = (c: NonNullable<typeof cards.ir[number]>) => {
    const p = pr?.p[c[1] ?? -1]
    return (
      <button key={c[0]} className="tile" onClick={() => go({ detail: viewFromCat(c, cat!.sets) })}>
        <Thumb path={c[6]} lang={c[7]} label={c[2]} />
        <div className="t-name ellipsis">{owned.has(c[0]) ? '✓ ' : ''}{cat!.sets[c[3]]?.[0]}</div>
        <div className="tiny muted ellipsis">{c[5]} · #{c[4]}</div>
        <div className="t-price num">{p ? `ab ${eur((p[0] ?? p[1] ?? 0) / 100)}` : '–'}</div>
      </button>
    )
  }

  return (
    <Sheet onClose={close} full>
      <button className="icon-btn sheet-close" onClick={close}><Icon.close /></button>
      <div className="small muted" style={{ fontWeight: 700 }}>#{String(dex).padStart(3, '0')}</div>
      <h2 className="d-title">{d?.de}{d && d.de !== d.en ? <span className="muted" style={{ fontWeight: 600, fontSize: 17 }}> · {d.en}</span> : null}</h2>
      <h2 className="sec">Illustration Rares <small>günstigste zuerst</small></h2>
      {cards.ir.length ? <div className="grid">{cards.ir.map(tile)}</div>
        : <div className="empty small">Für dieses Pokémon gibt es bisher keine Illustration Rare.<br />Unten siehst du die wertvollsten anderen Karten.</div>}
      {cards.other.length > 0 && <>
        <h2 className="sec">Andere Karten <small>wertvollste zuerst</small></h2>
        <div className="grid">{cards.other.map(tile)}</div>
      </>}
    </Sheet>
  )
}
