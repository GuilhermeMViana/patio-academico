import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpenText,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Menu,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import type { Activity, Catalog } from '../../src/shared/contracts.js'
import { resources } from '../../src/shared/vocabulary.js'
import { api, addLabels, type Editor, icons, pageFromHash, type Page, titles, viewOf } from './model.js'
import { Form, Finder } from './Dialogs.js'
import { Dashboard } from './Dashboard.js'
import { Activities, Records } from './Records.js'
import './style.css'

function App() {
  const [page, setPage] = useState(pageFromHash)
  const [data, setData] = useState<Catalog>()
  const [events, setEvents] = useState<Activity[]>([])
  const [dialog, setDialog] = useState<Editor | 'search'>()
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const version = useRef(0)
  const model = useMemo(() => data && viewOf(data), [data])
  const active = page === 'inicio' || page === 'atividades' ? 'matriculas' : page
  const refresh = useCallback(
    async (show = false) => {
      const v = ++version.current
      if (show) setBusy(true)
      try {
        const [state, activity] = await Promise.all([
          api<Catalog>('painel'),
          page === 'atividades' ? api<Activity[]>('atividades') : undefined,
        ])
        if (v !== version.current) return
        setData(state)
        if (activity) setEvents(activity)
        setFailure('')
      } catch {
        if (v === version.current)
          setFailure('Falha ao atualizar os dados. Verifique a conexão com os serviços.')
      } finally {
        if (v === version.current) setBusy(false)
      }
    },
    [page],
  )
  useEffect(() => {
    const update = () => {
      setMenu(false)
      setPage(pageFromHash())
      setDialog(undefined)
      window.scrollTo(0, 0)
    }
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!document.querySelector('dialog')) setDialog('search')
      }
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('hashchange', update)
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('hashchange', update)
      window.removeEventListener('keydown', keys)
    }
  }, [])
  useEffect(() => {
    document.title = titles[page] + ' • Pátio'
    void refresh()
    const timer = setInterval(
      () => {
        if (!document.hidden) void refresh()
      },
      page === 'atividades' ? 5000 : 30000,
    )
    return () => clearInterval(timer)
  }, [page, refresh])
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => setNotice(''), 3200)
      return () => clearTimeout(id)
    }
  }, [notice])
  function nav(id: Page) {
    const Icon = icons[id]
    return (
      <a
        key={id}
        href={'#' + id}
        onClick={() => setMenu(false)}
        aria-current={page === id ? 'page' : undefined}
      >
        <Icon size={19} />
        {titles[id]}
      </a>
    )
  }
  return (
    <div className={menu ? 'shell open' : 'shell'}>
      {menu && <button className="scrim" aria-label="Fechar navegação" onClick={() => setMenu(false)} />}
      <aside>
        <a className="brand" href="#inicio" onClick={() => setMenu(false)}>
          <img width="39" height="39" src="/patio.svg" alt="" />
          Pátio
        </a>
        <nav>
          <span>Acadêmico</span>
          {nav('inicio')}
          {resources.map(nav)}
          <span>Sistema</span>
          {nav('atividades')}
          <a href="/docs" target="_blank" rel="noreferrer">
            <BookOpenText size={19} />
            API Swagger
            <ExternalLink size={14} />
          </a>
        </nav>
        <div className="account">
          <span className="avatar">SA</span>
          <div>
            Secretaria<small>Administração</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button className="menu" aria-label="Abrir menu" onClick={() => setMenu(true)}>
            <Menu size={23} />
          </button>
          <button className="global" onClick={() => setDialog('search')}>
            <Search size={18} />
            Busca rápida<kbd>{/Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <div className="date">
            <CalendarDays size={17} />
            {new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
          <button
            className={'refresh ' + (busy ? 'spin' : '')}
            title="Atualizar dados"
            aria-label="Atualizar dados"
            disabled={busy}
            onClick={() => void refresh(true)}
          >
            <RefreshCw size={17} />
          </button>
        </header>
        <main>
          <div className="heading">
            <div>
              <h1>{titles[page]}</h1>
              {page === 'atividades' ? (
                <p>Últimos 100 eventos e entregas por webhook. Atualização a cada 5 segundos.</p>
              ) : null}
            </div>
            {page !== 'atividades' && (
              <button className="primary" disabled={!data} onClick={() => setDialog({ resource: active })}>
                <Plus size={18} />
                {addLabels[active]}
              </button>
            )}
          </div>
          {failure && (
            <div role="alert">
              {failure}{' '}
              <button className="link" onClick={() => void refresh(true)}>
                Tentar novamente
              </button>
            </div>
          )}
          {model ? (
            page === 'inicio' ? (
              <Dashboard model={model} edit={setDialog} />
            ) : page === 'atividades' ? (
              <section className="box">
                <Activities model={model} events={events} />
              </section>
            ) : (
              <section className="box">
                <Records key={page} model={model} resource={page} edit={setDialog} />
              </section>
            )
          ) : (
            !failure && <p>Carregando dados…</p>
          )}
        </main>
      </div>
      {model &&
        dialog &&
        (dialog === 'search' ? (
          <Finder model={model} close={() => setDialog(undefined)} edit={setDialog} />
        ) : (
          <Form
            model={model}
            editor={dialog}
            close={() => setDialog(undefined)}
            done={(msg) => {
              setDialog(undefined)
              setNotice(msg)
              void refresh()
            }}
          />
        ))}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {notice}
          <button onClick={() => setNotice('')} aria-label="Dispensar">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
