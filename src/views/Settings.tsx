import { useRef } from 'react'
import { ONLINE } from '../config'
import { go } from '../nav'
import { exportBackup, importBackup, logout, useStore } from '../store'
import { Icon, Sheet, toast } from '../ui'

export default function Settings() {
  const { user, items } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const close = () => go({ settings: false })

  const download = () => {
    const blob = new Blob([exportBackup()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `sammlung-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }
  const onImport = async (f?: File) => {
    if (!f) return
    try { const n = await importBackup(await f.text()); toast(`${n} Positionen importiert`) } catch (e) { toast(`Import fehlgeschlagen: ${(e as Error).message}`) }
  }

  return (
    <Sheet onClose={close}>
      <div className="row" style={{ marginBottom: 14 }}>
        <h2 className="d-title grow">Einstellungen</h2>
        <button className="icon-btn" onClick={close}><Icon.close /></button>
      </div>
      <div className="list">
        <div className="li"><span className="grow">Angemeldet</span><span className="muted small">{ONLINE ? user : 'nur auf diesem Gerät'}</span></div>
        <div className="li"><span className="grow">Positionen</span><span className="muted small">{items.length}</span></div>
        <button className="li" onClick={download}><span className="grow">Backup herunterladen</span><span className="muted">↓</span></button>
        <button className="li" onClick={() => file.current?.click()}><span className="grow">Backup importieren</span><span className="muted">↑</span></button>
        {ONLINE && <button className="li" onClick={() => { void logout(); close() }}><span className="grow down">Abmelden</span></button>}
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { void onImport(e.target.files?.[0]); e.target.value = '' }} />
      <p className="tiny dim" style={{ margin: '14px 2px 0', lineHeight: 1.5 }}>
        Preise: Cardmarket Price Guide (täglich). „ab-Preis“ = günstigstes Angebot (kann aus anderer Sprache/Zustand stammen), „Trend“ = Cardmarket-Trendpreis.
        Kartenbilder: TCGdex. Zustand wirkt auf den Wert (EX 85 %, GD 70 %, LP 55 % …).
      </p>
    </Sheet>
  )
}
