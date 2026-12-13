import { useMemo, useState } from 'react'
import { viewFromItem } from '../data'
import { useCatalog, useDexProgress, useGen1 } from '../hooks'
import { go } from '../nav'
import { useStore } from '../store'
import { Ring, Thumb } from '../ui'

export default function Goals() {
  const { items } = useStore()
  const cat = useCatalog()
  const dex = useGen1()
  const prog = useDexProgress(dex, cat, items)
  const [filter, setFilter] = useState<'all' | 'missing' | 'have'>('all')
  const irCount = [...prog.values()].filter(p => p.ir).length
  const irAvail = useMemo(() => new Set((dex ?? []).filter(d => d.cards.some(id => /illustration/i.test(cat?.byId.get(id)?.[5] ?? ''))).map(d => d.dex)), [dex, cat])

  const list = (dex ?? []).filter(d => filter === 'all' || (filter === 'have' ? prog.get(d.dex)?.ir : !prog.get(d.dex)?.ir))

  return (
    <div className="view">
      <div className="head"><div><h1>Ziele</h1><div className="sub">Die ersten 151 Pokémon als Illustration Rare</div></div></div>

      <div className="panel row">
        <Ring value={irCount} max={151} label={`${Math.round((irCount / 151) * 100)}%`} sub={`${irCount}/151`} />
        <div className="grow small">
          <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 6 }}>151 Illustration Rares</div>
          <div className="muted">{irCount} als IR · {prog.size - irCount} mit anderer Karte</div>
          <div className="muted">{151 - irAvail.size} Pokémon haben (noch) keine IR – dort zählt jede Karte als Platzhalter.</div>
        </div>
      </div>
      <div className="legend">
        <span><i style={{ background: 'var(--holo)' }} />IR im Besitz</span>
        <span><i style={{ background: '#55555f' }} />andere Karte</span>
        <span><i style={{ border: '1px dashed #44444f' }} />fehlt</span>
      </div>

      <div className="toolbar">
        <div className="seg">
          {([['all', 'Alle'], ['missing', 'Fehlen'], ['have', 'Habe ich']] as const).map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
      </div>

      <div className="dex">
        {list.map(d => {
          const p = prog.get(d.dex)
          const it = p?.ir ?? p?.any
          return (
            <button key={d.dex} className="tile" onClick={() => (p?.ir ? go({ detail: viewFromItem(p.ir) }) : go({ dex: d.dex }))}>
              <div className={p && !p.ir ? 'dex-partial' : ''}>
                {it ? <Thumb path={cat?.byId.get(it.tcg_id ?? '')?.[6]} lang={it.language} /> : <div className="thumb"><div className="dex-empty"><b>{String(d.dex).padStart(3, '0')}</b></div></div>}
              </div>
              <div className="t-num">#{String(d.dex).padStart(3, '0')}{!irAvail.has(d.dex) ? ' ·' : ''}</div>
              <div className="t-name ellipsis">{d.de || d.en}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
