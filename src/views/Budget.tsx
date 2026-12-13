import { useMemo } from 'react'
import { eur } from '../data'
import { go } from '../nav'
import { saveSettings, useStore } from '../store'
import { viewFromItem } from '../data'

export default function Budget() {
  const { items, settings } = useStore()
  const months = useMemo(() => {
    const m = new Map<string, { spent: number; income: number; profit: number; buys: typeof items }>()
    const get = (k: string) => { if (!m.has(k)) m.set(k, { spent: 0, income: 0, profit: 0, buys: [] }); return m.get(k)! }
    for (const i of items) {
      if (i.purchase_date && i.purchase_price != null) { const e = get(i.purchase_date.slice(0, 7)); e.spent += i.purchase_price * i.qty; e.buys.push(i) }
      if (i.sold_date && i.sold_price != null) { const e = get(i.sold_date.slice(0, 7)); e.income += i.sold_price * i.qty; e.profit += (i.sold_price - (i.purchase_price ?? 0)) * i.qty }
    }
    const cur = new Date().toISOString().slice(0, 7)
    get(cur)
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [items])
  const cur = months[0]?.[1]
  const b = settings.monthly_budget
  const left = b - (cur?.spent ?? 0)
  const year = new Date().getFullYear().toString()
  const ytd = months.filter(([k]) => k.startsWith(year)).reduce((s, [, v]) => ({ spent: s.spent + v.spent, income: s.income + v.income, profit: s.profit + v.profit }), { spent: 0, income: 0, profit: 0 })
  const mName = (k: string) => new Date(`${k}-01`).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })

  const editBudget = () => {
    const v = prompt('Monatsbudget in €', String(b))
    const n = v == null ? null : Number(v.replace(',', '.'))
    if (n != null && !Number.isNaN(n)) void saveSettings({ monthly_budget: n })
  }

  return (
    <div className="view">
      <div className="head"><div><h1>Budget</h1><div className="sub">Ausgaben aus deinen Kaufdaten</div></div></div>

      <div className="hero">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="label">{mName(months[0][0])}</span>
          <button className="tag gold" onClick={editBudget}>Budget {eur(b)} ✎</button>
        </div>
        <div className="big num" style={{ color: left < 0 ? 'var(--down)' : undefined }}>{eur(Math.abs(left))}</div>
        <div className="small muted" style={{ marginBottom: 12 }}>{left >= 0 ? 'noch verfügbar' : 'über Budget'} · ausgegeben {eur(cur?.spent ?? 0)}</div>
        <div className={`bar${left < 0 ? ' over' : ''}`} style={{ marginBottom: 14 }}><i style={{ width: `${Math.min(100, ((cur?.spent ?? 0) / (b || 1)) * 100)}%` }} /></div>
      </div>

      <div className="stats">
        <div className="stat"><div className="k">Ausgaben {year}</div><div className="v num">{eur(ytd.spent, true)}</div></div>
        <div className="stat"><div className="k">Verkäufe {year}</div><div className="v num">{eur(ytd.income, true)}</div></div>
        <div className="stat" style={{ gridColumn: '1 / -1' }}><div className="k">Realisierter Gewinn/Verlust {year}</div><div className={`v num ${ytd.profit >= 0 ? 'up' : 'down'}`}>{eur(ytd.profit)}</div></div>
      </div>

      <h2 className="sec">Monate</h2>
      <div className="list">
        {months.map(([k, v]) => (
          <div key={k} className="li" style={{ display: 'block' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700 }}>{mName(k)}</span>
              <span className="num" style={{ fontWeight: 700, color: v.spent > b ? 'var(--down)' : undefined }}>{eur(v.spent)}</span>
            </div>
            <div className={`bar${v.spent > b ? ' over' : ''}`} style={{ margin: '8px 0 6px', height: 6 }}><i style={{ width: `${Math.min(100, (v.spent / (b || 1)) * 100)}%` }} /></div>
            <div className="tiny muted">{v.buys.length} Käufe{v.income ? ` · Verkäufe ${eur(v.income)} (${v.profit >= 0 ? '+' : ''}${eur(v.profit)})` : ''}</div>
            {v.buys.length > 0 && <div className="chips" style={{ margin: '8px 0 0', padding: 0 }}>
              {v.buys.slice(0, 12).map(i => <button key={i.id} className="chip" onClick={() => go({ detail: viewFromItem(i) })}>{i.name} · {eur(i.purchase_price)}</button>)}
            </div>}
          </div>
        ))}
      </div>
      <p className="tiny dim" style={{ margin: '10px 2px' }}>Positionen ohne Kaufpreis oder Kaufdatum zählen nicht zum Budget.</p>
    </div>
  )
}
