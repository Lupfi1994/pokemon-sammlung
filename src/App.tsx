import { useEffect, useState } from 'react'
import { ONLINE } from './config'
import { go, useNav, type Tab } from './nav'
import { init, signIn, useStore } from './store'
import { Icon, Toaster } from './ui'
import Home from './views/Home'
import CollectionView from './views/Collection'
import Scan from './views/Scan'
import Goals from './views/Goals'
import Budget from './views/Budget'
import Detail from './views/Detail'
import Editor from './views/Editor'
import Settings from './views/Settings'
import DexSheet from './views/DexSheet'

export default function App() {
  const s = useStore()
  const nav = useNav()
  useEffect(() => { void init() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [nav.tab])

  if (!s.ready) return <div className="login"><div className="spinner" /></div>
  if (ONLINE && !s.user) return <Login />

  const tabs: [Tab, string, () => React.JSX.Element][] = [
    ['home', 'Übersicht', Icon.home], ['collection', 'Sammlung', Icon.cards], ['scan', '', Icon.scan],
    ['goals', 'Ziele', Icon.goal], ['budget', 'Budget', Icon.budget],
  ]
  return (
    <div className="app">
      {nav.tab === 'home' && <Home />}
      {nav.tab === 'collection' && <CollectionView />}
      {nav.tab === 'scan' && <Scan />}
      {nav.tab === 'goals' && <Goals />}
      {nav.tab === 'budget' && <Budget />}

      <nav className="tabs">
        <div className="tabs-in">
          {tabs.map(([id, label, Ic]) => id === 'scan'
            ? <button key={id} className="tab-scan" aria-label="Scannen" onClick={() => go({ tab: 'scan' })}><Ic /></button>
            : <button key={id} className={`tab${nav.tab === id ? ' on' : ''}`} onClick={() => go({ tab: id })}><Ic />{label}</button>)}
        </div>
      </nav>

      {nav.dex != null && <DexSheet dex={nav.dex} />}
      {nav.detail && <Detail v={nav.detail} />}
      {nav.edit && <Editor v={nav.edit.v} photo={nav.edit.photo} />}
      {nav.settings && <Settings />}
      {s.error && <div className="toast" onClick={() => location.reload()}>⚠︎ {s.error}</div>}
      <Toaster />
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState(localStorage.getItem('login-mail') ?? '')
  const [pw, setPw] = useState('')
  const [create, setCreate] = useState(!localStorage.getItem('login-mail'))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const go = async () => {
    setBusy(true); setErr(null)
    try { await signIn(email.trim(), pw, create); localStorage.setItem('login-mail', email.trim()) }
    catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <div className="box">
        <img className="logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
        <h1 style={{ margin: '0 0 6px', fontSize: 26 }}>Meine Sammlung</h1>
        <p className="muted small" style={{ marginTop: 0 }}>{create ? 'Einmalig Konto anlegen.' : 'Willkommen zurück.'}</p>
        <form className="form" style={{ marginTop: 18 }} onSubmit={e => { e.preventDefault(); go() }}>
          <input className="input" type="email" inputMode="email" autoComplete="username" placeholder="E-Mail" value={email} onChange={e => setEmail(e.target.value)} />
          <input className="input" type="password" autoComplete={create ? 'new-password' : 'current-password'} placeholder={create ? 'Passwort wählen (mind. 8 Zeichen)' : 'Passwort'} value={pw} onChange={e => setPw(e.target.value)} />
          <button className="btn primary" type="submit" disabled={busy || !email || pw.length < (create ? 8 : 1)}>{create ? 'Konto anlegen' : 'Anmelden'}</button>
          <button className="btn" type="button" onClick={() => { setCreate(!create); setErr(null) }}>{create ? 'Ich habe schon ein Konto' : 'Neues Konto anlegen'}</button>
          {err && <div className="small down">{err}</div>}
        </form>
      </div>
    </div>
  )
}
