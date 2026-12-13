import { useMemo, useState } from 'react'
import { eur, pct, valueHistory, viewFromItem } from '../data'
import { useAsync, useCatalog, useDexProgress, useGen1, usePortfolio } from '../hooks'
import { go } from '../nav'
import { saveSettings, useStore } from '../store'
import { Chart, Icon, Ring, Thumb } from '../ui'

const RANGES = [['1M', 31], ['3M', 92], ['1J', 366], ['Alle', 99999]] as const

export default function Home() {
  const { items, settings } = useStore()
  const pf = usePortfolio()
  const cat = useCatalog()
  const dex = useGen1()
  const prog = useDexProgress(dex, cat, items)
  const [range, setRange] = useState<number>(99999)
  const hist = useAsync(() => valueHistory(pf.owned, settings.price_mode), [pf.owned, settings.price_mode, pf.stand])

  const pts = useMemo(() => {
    if (!hist) return []
    const from = new Date(Date.now() - range * 864e5).toISOString().slice(0, 10)
    return hist.filter(h => h.date >= from)
  }, [hist, range])

  const top = useMemo(() => pf.owned.filter(i => i.kind === "card").sort((a, b) => (pf.values.get(b.id) ?? 0) / b.qty - (pf.values.get(a.id) ?? 0) / a.qty).slice(0, 12), [pf])
  const month = new Date().toISOString().slice(0, 7)
  const spent = items.filter(i => i.purchase_date?.startsWith(month)).reduce((s, i) => s + (i.purchase_price ?? 0) * i.qty, 0)
  const irCount = [...prog.values()].filter(p => p.ir).length
  const anyCount = prog.size
  const neg = pf.pl < 0

  return (
    <div className="view">
      <div className="head">
        <div>
          <h1>Sammlung</h1>
          <div className="sub">{pf.stand ? `Cardmarket-Preise vom ${new Date(pf.stand).toLocaleDateString('de-DE')}` : 'Lade Preise …'}</div>
        </div>
        <button className="icon-btn" aria-label="Einstellungen" onClick={() => go({ settings: true })}><Icon.gear /></button>
      </div>

      <div className="hero">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="label">Gesamtwert</span>
          <div className="seg">
            <button className={settings.price_mode === 'low' ? 'on' : ''} onClick={() => saveSettings({ price_mode: 'low' })}>ab-Preis</button>
            <button className={settings.price_mode === 'trend' ? 'on' : ''} onClick={() => saveSettings({ price_mode: 'trend' })}>Trend</button>
          </div>
        </div>
        <div className="big num">{pf.prices ? eur(pf.value) : '…'}</div>
        {pf.cost > 0 && (
          <span className={`chip-pl ${neg ? 'neg down' : 'up'}`}>{neg ? '▼' : '▲'} {eur(Math.abs(pf.pl))} · {pct(pf.plPct)}</span>
        )}
        <div style={{ margin: '14px -4px 0' }}>
          <Chart format={v => eur(v)} series={[
            { label: 'Wert', color: '#f3cf6b', fill: true, points: pts.map(p => ({ x: p.date, y: p.value })) },
            { label: 'Einkauf', color: '#8d8d9b', dashed: true, points: pts.map(p => ({ x: p.date, y: p.cost || null })) },
          ]} />
        </div>
        <div className="seg full" style={{ margin: '4px 0 8px' }}>
          {RANGES.map(([l, d]) => <button key={l} className={range === d ? 'on' : ''} onClick={() => setRange(d)}>{l}</button>)}
        </div>
      </div>

      <div className="stats">
        <button className="stat" style={{ textAlign: 'left' }} onClick={() => go({ tab: 'collection' })}>
          <div className="k">Karten</div><div className="v num">{pf.cards}</div>
        </button>
        <button className="stat" style={{ textAlign: 'left' }} onClick={() => go({ tab: 'collection' })}>
          <div className="k">Sealed</div><div className="v num">{pf.sealed}</div>
        </button>
      </div>

      {top.length > 0 && <>
        <h2 className="sec">Wertvollste Karten <small>{settings.price_mode === 'low' ? 'ab-Preis' : 'Trend'}</small></h2>
        <div className="carousel">
          {top.map(i => (
            <button key={i.id} className="tile" onClick={() => go({ detail: viewFromItem(i) })}>
              <Thumb path={cat?.byId.get(i.tcg_id ?? '')?.[6]} lang={i.language} photo={i.photo} sealed={i.kind === 'sealed'} label={i.name} />
              <div className="t-name ellipsis">{i.name}</div>
              <div className="t-price num">{eur((pf.values.get(i.id) ?? 0) / i.qty)}</div>
            </button>
          ))}
        </div>
      </>}

      <h2 className="sec">Ziel: 151 Illustration Rares</h2>
      <button className="panel row" style={{ width: '100%', textAlign: 'left' }} onClick={() => go({ tab: 'goals' })}>
        <Ring value={irCount} max={151} label={`${irCount}`} sub="von 151" />
        <div className="grow">
          <div style={{ fontWeight: 700, fontSize: 16 }}>{irCount ? `${irCount} Pokémon als IR` : 'Noch keine IR'}</div>
          <div className="small muted" style={{ margin: '4px 0 10px' }}>{anyCount} von 151 Pokémon mit irgendeiner Karte</div>
          <div className="bar holo"><i style={{ width: `${(irCount / 151) * 100}%` }} /></div>
        </div>
      </button>

      <h2 className="sec">Budget {new Date().toLocaleDateString('de-DE', { month: 'long' })}</h2>
      <button className="panel" style={{ width: '100%', textAlign: 'left' }} onClick={() => go({ tab: 'budget' })}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontWeight: 700, fontSize: 17 }} className="num">{eur(spent)}</span>
          <span className="small muted num">von {eur(settings.monthly_budget)}</span>
        </div>
        <div className={`bar${spent > settings.monthly_budget ? ' over' : ''}`}><i style={{ width: `${Math.min(100, (spent / (settings.monthly_budget || 1)) * 100)}%` }} /></div>
      </button>
    </div>
  )
}
