import { useMemo, useState } from 'react'
import { eur, uid, viewFromItem } from '../data'
import { useCatalog, usePortfolio } from '../hooks'
import { go } from '../nav'
import { deleteCollection, saveCollection, useStore } from '../store'
import type { Item } from '../types'
import { Icon, Thumb, toast } from '../ui'

type Sort = 'value' | 'new' | 'name' | 'set'

export default function CollectionView() {
  const { collections, items } = useStore()
  const pf = usePortfolio()
  const cat = useCatalog()
  const [kind, setKind] = useState<'all' | 'card' | 'sealed' | 'sold'>('all')
  const [coll, setColl] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('value')

  const list = useMemo(() => {
    let l: Item[] = kind === 'sold' ? items.filter(i => i.sold_date) : pf.owned
    if (kind === 'card' || kind === 'sealed') l = l.filter(i => i.kind === kind)
    const c = collections.find(x => x.id === coll)
    if (c) { const ids = new Set(c.item_ids); l = l.filter(i => ids.has(i.id)) }
    if (q.trim()) {
      const w = q.toLowerCase().split(/\s+/)
      l = l.filter(i => w.every(x => `${i.name} ${i.set_name} ${i.number ?? ''} ${i.rarity ?? ''}`.toLowerCase().includes(x)))
    }
    const val = (i: Item) => (pf.values.get(i.id) ?? 0) / i.qty
    return [...l].sort((a, b) =>
      sort === 'value' ? val(b) - val(a)
        : sort === 'new' ? (b.purchase_date ?? b.created_at).localeCompare(a.purchase_date ?? a.created_at)
          : sort === 'set' ? a.set_name.localeCompare(b.set_name) || (parseInt(a.number ?? '0') - parseInt(b.number ?? '0'))
            : a.name.localeCompare(b.name))
  }, [kind, coll, q, sort, items, pf, collections])

  const total = list.reduce((s, i) => s + (pf.values.get(i.id) ?? 0), 0)
  const current = collections.find(x => x.id === coll)

  const newCollection = async () => {
    const name = prompt('Name der neuen Sammlung', '')?.trim()
    if (!name) return
    const c = { id: uid(), name, item_ids: [], created_at: new Date().toISOString() }
    await saveCollection(c)
    setColl(c.id)
    toast('Sammlung angelegt – Karten über „Zu Sammlung“ hinzufügen')
  }
  const manage = async () => {
    if (!current) return
    const name = prompt('Sammlung umbenennen (leer lassen = löschen)', current.name)
    if (name == null) return
    if (!name.trim()) {
      if (confirm(`„${current.name}“ löschen? Die Karten bleiben in deinem Bestand.`)) { await deleteCollection(current.id); setColl(null) }
    } else await saveCollection({ ...current, name: name.trim() })
  }

  return (
    <div className="view">
      <div className="head">
        <div>
          <h1>{current?.name ?? 'Sammlung'}</h1>
          <div className="sub num">{list.reduce((s, i) => s + i.qty, 0)} Stück · {eur(total)}</div>
        </div>
        {current
          ? <button className="icon-btn" onClick={manage} aria-label="Sammlung bearbeiten"><Icon.gear /></button>
          : <button className="icon-btn" onClick={() => go({ tab: 'scan' })} aria-label="Hinzufügen"><Icon.plus /></button>}
      </div>

      <div className="search"><Icon.search /><input placeholder="Name, Set, Nummer …" value={q} onChange={e => setQ(e.target.value)} />{q && <button onClick={() => setQ('')}><Icon.close /></button>}</div>

      <div className="chips">
        <button className={`chip${coll == null ? ' on' : ''}`} onClick={() => setColl(null)}>Alles</button>
        {collections.map(c => <button key={c.id} className={`chip${coll === c.id ? ' on' : ''}`} onClick={() => setColl(c.id)}>{c.name}</button>)}
        <button className="chip add" onClick={newCollection}>+ Neue Sammlung</button>
      </div>

      <div className="toolbar">
        <div className="seg">
          {([['all', 'Alle'], ['card', 'Karten'], ['sealed', 'Sealed'], ['sold', 'Verkauft']] as const).map(([k, l]) =>
            <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}
        </div>
        <select className="plain" value={sort} onChange={e => setSort(e.target.value as Sort)}>
          <option value="value">Wert</option><option value="new">Neueste</option><option value="set">Set</option><option value="name">Name</option>
        </select>
      </div>

      {list.length === 0
        ? <div className="empty"><div className="e-ico">✦</div>{current ? 'Diese Sammlung ist noch leer.\nÖffne eine Karte und tippe „Zu Sammlung“.' : 'Noch nichts hier. Tippe unten auf den Scan-Knopf.'}</div>
        : <div className="grid">
          {list.map(i => (
            <button key={i.id} className="tile" onClick={() => go({ detail: viewFromItem(i) })}>
              <Thumb path={cat?.byId.get(i.tcg_id ?? '')?.[6]} lang={i.language} photo={i.photo} sealed={i.kind === 'sealed'} qty={i.qty} showLang label={i.name} />
              <div className="t-name ellipsis">{i.name}</div>
              <div className="t-price num">{kind === 'sold' ? `verkauft ${eur(i.sold_price)}` : eur((pf.values.get(i.id) ?? null) && pf.values.get(i.id)! / i.qty)}</div>
            </button>
          ))}
        </div>}
    </div>
  )
}
