import { useState } from 'react'
import { CONDITIONS, eur, FLAG, today, uid } from '../data'
import { useCatalog, usePrices } from '../hooks'
import { go } from '../nav'
import { saveItem, useStore } from '../store'
import type { Item, Viewable } from '../types'
import { Icon, Sheet, Thumb, toast } from '../ui'

const GRADERS = ['', 'PSA', 'BGS', 'CGC', 'TAG']
const LANG_KEYS = ['de', 'en', 'ja', 'fr', 'it', 'es', 'ko', 'zh']

const num = (s: string) => {
  const t = s.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  return t === '' ? null : Number(t)
}
const str = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))

export default function Editor({ v, photo }: { v: Viewable; photo?: string | null }) {
  const { collections } = useStore()
  const cat = useCatalog()
  const pr = usePrices()
  const it = v.item
  const [f, setF] = useState({
    qty: it?.qty ?? 1,
    language: it?.language ?? v.language ?? 'de',
    condition: it?.condition ?? 'NM',
    grading: it?.grading ?? '',
    grade: str(it?.grade ?? null),
    purchase_price: str(it?.purchase_price ?? null),
    purchase_date: it?.purchase_date ?? today(),
    sold: !!it?.sold_date,
    sold_price: str(it?.sold_price ?? null),
    sold_date: it?.sold_date ?? today(),
    notes: it?.notes ?? '',
    collection: '',
  })
  const [busy, setBusy] = useState(false)
  const up = (patch: Partial<typeof f>) => setF(x => ({ ...x, ...patch }))
  const p = pr?.p[v.id_product ?? -1]
  const close = () => go({ edit: null })

  const save = async () => {
    setBusy(true)
    try {
      const item: Item = {
        id: it?.id ?? uid(),
        kind: v.kind, tcg_id: v.tcg_id, id_product: v.id_product, name: v.name, set_name: v.set_name,
        number: v.number, rarity: v.rarity, language: f.language,
        condition: v.kind === 'card' && !f.grading ? f.condition : null,
        grading: f.grading || null, grade: f.grading ? num(f.grade) : null,
        qty: Math.max(1, f.qty),
        purchase_price: num(f.purchase_price), purchase_date: f.purchase_date || null,
        sold_price: f.sold ? num(f.sold_price) : null, sold_date: f.sold ? f.sold_date || today() : null,
        notes: f.notes.trim() || null, photo: it?.photo ?? photo ?? null,
        created_at: it?.created_at ?? new Date().toISOString(),
      }
      await saveItem(item)
      const c = collections.find(x => x.id === f.collection)
      if (c && !c.item_ids.includes(item.id)) {
        const { saveCollection } = await import('../store')
        await saveCollection({ ...c, item_ids: [...c.item_ids, item.id] })
      }
      toast(it ? 'Gespeichert' : `${v.name} hinzugefügt ✦`)
      go({ edit: null, detail: null })
    } catch (e) { toast((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Sheet onClose={close}>
      <div className="row" style={{ marginBottom: 16 }}>
        <div style={{ width: 64, flex: 'none' }}>
          <Thumb path={v.tcg_id ? cat?.byId.get(v.tcg_id)?.[6] : null} lang={f.language} photo={it?.photo ?? photo} sealed={v.kind === 'sealed'} />
        </div>
        <div className="grow">
          <div style={{ fontWeight: 800, fontSize: 18 }}>{v.name}</div>
          <div className="small muted">{v.set_name}{v.number ? ` · #${v.number}` : ''}</div>
          {p && <div className="small" style={{ color: 'var(--gold)', fontWeight: 700, marginTop: 3 }}>ab {eur(p[0] != null ? p[0] / 100 : null)} · Trend {eur(p[1] != null ? p[1] / 100 : null)}</div>}
        </div>
        <button className="icon-btn" onClick={close}><Icon.close /></button>
      </div>

      <div className="form">
        <div className="two">
          <label className="field"><span>Anzahl</span>
            <div className="stepper"><button onClick={() => up({ qty: Math.max(1, f.qty - 1) })}>−</button><span>{f.qty}</span><button onClick={() => up({ qty: f.qty + 1 })}>+</button></div>
          </label>
          <label className="field"><span>Sprache</span>
            <select className="input" value={f.language} onChange={e => up({ language: e.target.value })}>
              {LANG_KEYS.map(l => <option key={l} value={l}>{FLAG[l]}</option>)}
            </select>
          </label>
        </div>

        {v.kind === 'card' && <>
          <div className="field"><span>Grading</span>
            <div className="pills">{GRADERS.map(g => <button key={g} className={`pill${f.grading === g ? ' on' : ''}`} onClick={() => up({ grading: g })}>{g || 'Ungraded'}</button>)}</div>
          </div>
          {f.grading
            ? <label className="field"><span>Note</span><input className="input" inputMode="decimal" placeholder="z. B. 10 oder 9,5" value={f.grade} onChange={e => up({ grade: e.target.value })} /></label>
            : <div className="field"><span>Zustand</span>
              <div className="pills">{Object.keys(CONDITIONS).map(c => <button key={c} className={`pill${f.condition === c ? ' on' : ''}`} onClick={() => up({ condition: c })}>{c}</button>)}</div>
            </div>}
        </>}

        <div className="two">
          <label className="field"><span>Kaufpreis / Stück (€)</span><input className="input" inputMode="decimal" placeholder="0,00" value={f.purchase_price} onChange={e => up({ purchase_price: e.target.value })} /></label>
          <label className="field"><span>Kaufdatum</span><input className="input" type="date" value={f.purchase_date} onChange={e => up({ purchase_date: e.target.value })} /></label>
        </div>

        <div className="field"><span>Status</span>
          <div className="seg full"><button className={!f.sold ? 'on' : ''} onClick={() => up({ sold: false })}>Im Bestand</button><button className={f.sold ? 'on' : ''} onClick={() => up({ sold: true })}>Verkauft</button></div>
        </div>
        {f.sold && <div className="two">
          <label className="field"><span>Verkaufspreis / Stück (€)</span><input className="input" inputMode="decimal" value={f.sold_price} onChange={e => up({ sold_price: e.target.value })} /></label>
          <label className="field"><span>Verkaufsdatum</span><input className="input" type="date" value={f.sold_date} onChange={e => up({ sold_date: e.target.value })} /></label>
        </div>}

        {!it && collections.length > 0 && <label className="field"><span>In Sammlung</span>
          <select className="input" value={f.collection} onChange={e => up({ collection: e.target.value })}>
            <option value="">– keine –</option>{collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>}

        <label className="field"><span>Notiz</span><textarea className="input" value={f.notes} onChange={e => up({ notes: e.target.value })} placeholder="z. B. gekauft bei …" /></label>

        <button className="btn primary" disabled={busy} onClick={save}>{it ? 'Speichern' : 'Hinzufügen'}</button>
      </div>
    </Sheet>
  )
}
