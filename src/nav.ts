import { useSyncExternalStore } from 'react'
import type { Viewable } from './types'

export type Tab = 'home' | 'collection' | 'scan' | 'goals' | 'budget'
interface Nav {
  tab: Tab
  detail: Viewable | null          // Detailansicht
  edit: { v: Viewable; photo?: string | null } | null   // Hinzufügen/Bearbeiten
  settings: boolean
  dex: number | null               // Ziel-Kandidaten für Pokédex-Nr.
}
let nav: Nav = { tab: 'home', detail: null, edit: null, settings: false, dex: null }
const subs = new Set<() => void>()
export const go = (patch: Partial<Nav>) => { nav = { ...nav, ...patch }; subs.forEach(f => f()) }
export const useNav = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => nav)
