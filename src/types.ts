export type Kind = 'card' | 'sealed'

export interface Item {
  id: string
  kind: Kind
  tcg_id: string | null
  id_product: number | null
  name: string
  set_name: string
  number: string | null
  rarity: string | null
  language: string
  condition: string | null
  grading: string | null
  grade: number | null
  qty: number
  purchase_price: number | null
  purchase_date: string | null
  sold_price: number | null
  sold_date: string | null
  notes: string | null
  photo: string | null
  created_at: string
}

export interface Collection {
  id: string
  name: string
  item_ids: string[]
  created_at: string
}

export interface Settings {
  monthly_budget: number
  price_mode: 'low' | 'trend'
}

/** Katalogkarte: [tcgId, idProduct, name, setId, nummer, seltenheit, bildpfad, sprache] */
export type CatCard = [string, number | null, string, string, string | null, string, string, string]
/** Set: [name, abbr, release, serie, logo, sprache] */
export type CatSet = [string, string | null, string | null, string | null, string, string]
/** Sealed: [idProduct, name, kategorie, set] */
export type CatSealed = [number, string, string, string]
/** Preis: [low, trend, avg30, lowHolo, trendHolo] in Cent */
export type Price = [number | null, number | null, number | null, number | null, number | null]

export interface Gen1 {
  dex: number
  en: string
  de: string
  cards: string[]
}

/** Was in der Detailansicht gezeigt wird: eigener Eintrag oder Katalogprodukt */
export interface Viewable {
  item?: Item
  tcg_id: string | null
  id_product: number | null
  kind: Kind
  name: string
  set_name: string
  number: string | null
  rarity: string | null
  language: string
}

export interface ScanResult {
  kind: Kind
  name: string
  set_name?: string
  set_code?: string
  number?: string
  total?: string
  language?: string
  rarity?: string
}
