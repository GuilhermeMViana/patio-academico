import React, { useState } from 'react'
import { ChevronLeft, ChevronRight, Inbox, Pencil, Search, Trash2 } from 'lucide-react'
import type { Resource, Activity } from '../../src/shared/contracts.js'
import { names, statuses, modes, shifts } from '../../src/shared/vocabulary.js'
import { type Editor, initials, type Model, normalize, nouns } from './model.js'

const columns = {
  alunos: ['Aluno', 'RA', 'E-mail'],
  cursos: ['Curso', 'Modalidade', 'Carga horária'],
  turmas: ['Turma', 'Curso', 'Semestre', 'Turno', 'Ocupação'],
  matriculas: ['Aluno', 'Curso', 'Turma', 'Data', 'Situação'],
}
const filters = { alunos: [], cursos: modes, turmas: shifts, matriculas: statuses }
const filterNames = {
  alunos: '',
  cursos: 'Todas as modalidades',
  turmas: 'Todos os turnos',
  matriculas: 'Todas as situações',
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <Inbox size={32} />
      {children}
    </div>
  )
}
function Paging({
  page,
  size,
  total,
  setPage,
}: {
  page: number
  size: number
  total: number
  setPage: (n: number) => void
}) {
  return (
    <div className="paging">
      <span>
        {page * size + 1}–{Math.min(total, (page + 1) * size)} de {total}
      </span>
      <button
        className="square"
        aria-label="Página anterior"
        disabled={!page}
        onClick={() => setPage(page - 1)}
      >
        <ChevronLeft size={17} />
      </button>
      <button
        className="square"
        aria-label="Próxima página"
        disabled={(page + 1) * size >= total}
        onClick={() => setPage(page + 1)}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  )
}
export function Records({
  resource,
  model,
  edit,
  recent = false,
}: {
  resource: Resource
  model: Model
  edit: (edit: Editor) => void
  recent?: boolean
}) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [filter, setFilter] = useState('')
  const rows = model.data[resource]
    .map((item) => ({ item, values: model.fields(item) }))
    .filter(
      ({ values }) =>
        normalize(values.join(' ')).includes(normalize(query.trim())) && (!filter || values.includes(filter)),
    )
  const size = recent ? 5 : 10
  const current = Math.max(0, Math.min(page, Math.ceil(rows.length / size) - 1))
  const filtered = !!(filter || query)
  return (
    <>
      {!recent && (
        <div className="tools">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              placeholder={'Buscar ' + names[resource].toLowerCase()}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(0)
              }}
            />
          </label>
          {filters[resource].length > 0 && (
            <select
              value={filter}
              aria-label="Filtrar registros"
              onChange={(e) => {
                setFilter(e.target.value)
                setPage(0)
              }}
            >
              <option value="">{filterNames[resource]}</option>
              {filters[resource].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          )}
        </div>
      )}
      {rows.length === 0 ? (
        <Empty>
          {filtered ? 'Nenhum resultado para este filtro.' : 'Ainda não há registros.'}
          {filtered && (
            <button
              className="link"
              onClick={() => {
                setFilter('')
                setQuery('')
              }}
            >
              Limpar filtros
            </button>
          )}
        </Empty>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {columns[resource].map((c) => (
                  <th key={c}>{c}</th>
                ))}
                {!recent && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {rows.slice(current * size, (current + 1) * size).map(({ item, values }) => (
                <tr key={item.id}>
                  {values.map((s, i) => (
                    <td key={i}>
                      {i === 0 ? (
                        <button className="record" onClick={() => edit({ resource, item })}>
                          {resource === 'alunos' || resource === 'matriculas' ? (
                            <span className={'avatar tone' + (s.charCodeAt(0) % 5)}>{initials(s)}</span>
                          ) : null}
                          {s}
                        </button>
                      ) : i === 4 && resource === 'matriculas' ? (
                        <span className={'badge s' + statuses.indexOf(s as (typeof statuses)[number])}>
                          {s}
                        </span>
                      ) : (
                        s
                      )}
                    </td>
                  ))}
                  {!recent && (
                    <td>
                      <div className="actions">
                        <button
                          title={'Editar ' + nouns[resource]}
                          aria-label={'Editar ' + values[0]}
                          onClick={() => edit({ resource, item })}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          title={'Excluir ' + nouns[resource]}
                          aria-label={'Excluir ' + values[0]}
                          onClick={() => edit({ resource, item, deleting: true })}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!recent && rows.length > 0 && (
        <Paging page={current} size={size} total={rows.length} setPage={setPage} />
      )}
    </>
  )
}

export function Activities({ events, model }: { events: Activity[]; model: Model }) {
  const [page, setPage] = useState(0)
  if (!events.length) return <Empty>Nenhum evento recebido ainda.</Empty>
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {['Horário', 'Operação', 'Referência', 'Webhook', 'Tentativas'].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.slice(10 * page, 10 * page + 10).map((e) => {
              const item = model.data[e.recurso].find((r) => r.id === e.registroId)
              const name = item ? model.fields(item)[0] : e.referencia
              const label = { criou: 'Criação', atualizou: 'Edição', excluiu: 'Exclusão' }[e.operacao]
              return (
                <tr key={e.id}>
                  <td>
                    {new Date(e.instante).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </td>
                  <td>
                    {label} · {names[e.recurso]}
                  </td>
                  <td>
                    <details>
                      <summary>{name}</summary>
                      <small>
                        Evento {e.id}
                        <br />
                        Correlação {e.correlacao}
                      </small>
                    </details>
                  </td>
                  <td>
                    <span
                      className={
                        'badge ' +
                        { Entregue: 's0', Pendente: 's1', Falhou: 's3', Desligado: 's2' }[e.webhook]
                      }
                    >
                      {e.webhook}
                    </span>
                  </td>
                  <td>{e.tentativas}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Paging page={page} size={10} total={events.length} setPage={setPage} />
    </>
  )
}
