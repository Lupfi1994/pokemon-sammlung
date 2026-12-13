import { useEffect, useMemo, useState } from 'react'
import { catalog, gen1, itemValue, prices } from './data'
import { useStore } from './store'
import type { CatCard, CatSet, Gen1, Item, Price } from './types'

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): T | null {
  const [v, setV] = useState<T | null>(null)
  useEffect(() => {
    let alive = true
    fn().then(r => alive && setV(r)).catch(e => console.error(e))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return v
}

export type Cat = { sets: Record<string, CatSet>; cards: CatCard[]; byId: Map<string, CatCard>; byPid: Map<number, CatCard> }
export const useCatalog = () => useAsync<Cat>(catalog)
export const usePrices = () => useAsync<{ stand: string; p: Record<string, Price> }>(prices)
export const useGen1 = () => useAsync<Gen1[]>(gen1)

/** Bildpfad einer Karte aus dem Katalog */
export function useImagePath(tcgId: string | null | undefined, cat: Cat | null) {
  return tcgId && cat ? cat.byId.get(tcgId)?.[6] ?? null : null
}

/** Bestand (nicht verkauft) + Kennzahlen */
export function usePortfolio() {
  const { items, settings } = useStore()
  const pr = usePrices()
  return useMemo(() => {
    const owned = items.filter(i => !i.sold_date)
    let value = 0, cost = 0, costKnown = 0, valueOfCostKnown = 0
    const values = new Map<string, number | null>()
    for (const i of owned) {
      const v = pr ? itemValue(i, pr.p[i.id_product ?? -1], settings.price_mode) : null
      values.set(i.id, v)
      if (v != null) value += v
      if (i.purchase_price != null) {
        cost += i.purchase_price * i.qty
        costKnown += i.purchase_price * i.qty
        if (v != null) valueOfCostKnown += v
      }
    }
    const realized = items.filter(i => i.sold_date && i.sold_price != null)
      .reduce((s, i) => s + (i.sold_price! - (i.purchase_price ?? 0)) * i.qty, 0)
    return {
      owned, values, value, cost, realized, stand: pr?.stand ?? '',
      pl: valueOfCostKnown - costKnown, plPct: costKnown ? ((valueOfCostKnown - costKnown) / costKnown) * 100 : 0,
      cards: owned.filter(i => i.kind === 'card').reduce((s, i) => s + i.qty, 0),
      sealed: owned.filter(i => i.kind === 'sealed').reduce((s, i) => s + i.qty, 0),
      prices: pr,
    }
  }, [items, settings.price_mode, pr])
}

/** Welche Pokédex-Nummern sind im Bestand – als IR bzw. irgendeine Karte */
export function useDexProgress(dex: Gen1[] | null, cat: Cat | null, items: Item[]) {
  return useMemo(() => {
    const res = new Map<number, { ir?: Item; any?: Item }>()
    if (!dex || !cat) return res
    const owned = new Map<string, Item>()
    for (const i of items) if (i.tcg_id && !i.sold_date) owned.set(i.tcg_id, i)
    for (const d of dex) {
      const e: { ir?: Item; any?: Item } = {}
      for (const id of d.cards) {
        const it = owned.get(id)
        if (!it) continue
        if (/illustration/i.test(cat.byId.get(id)?.[5] ?? '')) e.ir ??= it
        else e.any ??= it
      }
      if (e.ir || e.any) res.set(d.dex, e)
    }
    return res
  }, [dex, cat, items])
}
