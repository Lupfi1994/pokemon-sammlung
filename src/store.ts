import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { ONLINE, SUPABASE_KEY, SUPABASE_URL } from './config'
import type { Collection, Item, ScanResult, Settings } from './types'

export interface State {
  ready: boolean
  user: string | null      // E-Mail (online) bzw. 'lokal'
  items: Item[]
  collections: Collection[]
  settings: Settings
  error: string | null
}

const DEFAULT_SETTINGS: Settings = { monthly_budget: 150, price_mode: 'trend' }
let state: State = { ready: false, user: null, items: [], collections: [], settings: DEFAULT_SETTINGS, error: null }
const subs = new Set<() => void>()
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; subs.forEach(f => f()) }

export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)
export const getState = () => state

export const sb: SupabaseClient | null = ONLINE
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  : null

// ---------------- lokal (ohne Server) ----------------
const LS = 'sammlung-v1'
function loadLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LS) || '{}')
    return { items: d.items ?? [], collections: d.collections ?? [], settings: { ...DEFAULT_SETTINGS, ...d.settings } }
  } catch { return { items: [], collections: [], settings: DEFAULT_SETTINGS } }
}
function saveLocal() {
  localStorage.setItem(LS, JSON.stringify({ items: state.items, collections: state.collections, settings: state.settings }))
}

// ---------------- Start ----------------
export async function init() {
  if (!sb) {
    set({ ...loadLocal(), user: 'lokal', ready: true })
    return
  }
  const { data } = await sb.auth.getSession()
  sb.auth.onAuthStateChange((_e, s) => {
    const email = s?.user?.email ?? null
    if (email !== state.user) { set({ user: email }); if (email) void loadRemote() }
  })
  if (data.session) {
    set({ user: data.session.user.email ?? 'ich' })
    await loadRemote()
  }
  set({ ready: true })
}

async function loadRemote() {
  if (!sb) return
  const [it, co, se] = await Promise.all([
    sb.from('items').select('*').order('created_at', { ascending: false }),
    sb.from('collections').select('*').order('created_at'),
    sb.from('settings').select('*').maybeSingle(),
  ])
  const err = it.error || co.error || se.error
  set({
    items: (it.data as Item[]) ?? [],
    collections: (co.data as Collection[]) ?? [],
    settings: { ...DEFAULT_SETTINGS, ...(se.data?.data ?? {}) },
    error: err ? err.message : null,
  })
}

// ---------------- Login (E-Mail-Code) ----------------
export async function signIn(email: string, password: string, create: boolean) {
  const { error } = create
    ? await sb!.auth.signUp({ email, password })
    : await sb!.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch' : error.message)
}
export async function logout() { await sb?.auth.signOut(); set({ user: null, items: [], collections: [] }) }

// ---------------- Änderungen ----------------
async function remote<T>(p: PromiseLike<{ error: { message: string } | null; data?: T }>) {
  const r = await p
  if (r.error) { set({ error: r.error.message }); throw new Error(r.error.message) }
  return r.data
}

export async function saveItem(item: Item) {
  const exists = state.items.some(i => i.id === item.id)
  set({ items: exists ? state.items.map(i => (i.id === item.id ? item : i)) : [item, ...state.items] })
  if (sb) await remote(sb.from('items').upsert(item))
  else saveLocal()
}

export async function deleteItem(id: string) {
  set({
    items: state.items.filter(i => i.id !== id),
    collections: state.collections.map(c => ({ ...c, item_ids: c.item_ids.filter(x => x !== id) })),
  })
  if (sb) {
    await remote(sb.from('items').delete().eq('id', id))
    for (const c of state.collections) await remote(sb.from('collections').update({ item_ids: c.item_ids }).eq('id', c.id))
  } else saveLocal()
}

export async function saveCollection(c: Collection) {
  const exists = state.collections.some(x => x.id === c.id)
  set({ collections: exists ? state.collections.map(x => (x.id === c.id ? c : x)) : [...state.collections, c] })
  if (sb) await remote(sb.from('collections').upsert(c))
  else saveLocal()
}

export async function deleteCollection(id: string) {
  set({ collections: state.collections.filter(c => c.id !== id) })
  if (sb) await remote(sb.from('collections').delete().eq('id', id))
  else saveLocal()
}

export async function saveSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch }
  set({ settings })
  if (sb) {
    const { data } = await sb.auth.getUser()
    await remote(sb.from('settings').upsert({ user_id: data.user!.id, data: settings }))
  } else saveLocal()
}

// ---------------- Fotos ----------------
export async function uploadPhoto(blob: Blob): Promise<string> {
  if (!sb) {
    return await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(blob) })
  }
  const { data: u } = await sb.auth.getUser()
  const path = `${u.user!.id}/${crypto.randomUUID()}.jpg`
  await remote(sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }))
  return path
}

const signed = new Map<string, Promise<string | null>>()
export function photoUrl(photo: string | null): Promise<string | null> {
  if (!photo) return Promise.resolve(null)
  if (photo.startsWith('data:') || photo.startsWith('http')) return Promise.resolve(photo)
  if (!signed.has(photo)) {
    signed.set(photo, sb!.storage.from('photos').createSignedUrl(photo, 60 * 60 * 24 * 7).then(r => r.data?.signedUrl ?? null))
  }
  return signed.get(photo)!
}

// ---------------- Scan ----------------
export const canScan = ONLINE
export async function scan(jpegBase64: string): Promise<ScanResult[]> {
  const { data, error } = await sb!.functions.invoke('scan', { body: { image: jpegBase64 } })
  if (error) throw new Error(error.message)
  if (data?.error) throw new Error(data.error)
  return data.results as ScanResult[]
}

// ---------------- Backup ----------------
export function exportBackup() {
  return JSON.stringify({ version: 1, exported: new Date().toISOString(), items: state.items, collections: state.collections, settings: state.settings }, null, 1)
}
export async function importBackup(text: string) {
  const d = JSON.parse(text)
  const known = new Set(state.items.map(i => i.id))
  const items: Item[] = (d.items ?? []).filter((i: Item) => !known.has(i.id))
  if (sb) {
    for (let k = 0; k < items.length; k += 200) await remote(sb.from('items').upsert(items.slice(k, k + 200)))
    for (const c of d.collections ?? []) await remote(sb.from('collections').upsert(c))
    await loadRemote()
  } else {
    set({ items: [...items, ...state.items], collections: [...state.collections, ...(d.collections ?? [])] })
    saveLocal()
  }
  if (d.settings) await saveSettings(d.settings)
  return items.length
}
