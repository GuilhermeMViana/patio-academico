import React, { useEffect, useRef, useState } from 'react'
import { Search, X, Trash2 } from 'lucide-react'
import { type Editor, type Model, icons, api, addLabels, nouns, today } from './model.js'
import { modes, names, shifts, statuses } from '../../src/shared/vocabulary.js'

function Dialog({ close, title, children }: { close: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('input, select')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <div className="section-head">
          <h2>{title}</h2>
          <button className="close" aria-label="Fechar" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Finder({
  model,
  close,
  edit,
}: {
  model: Model
  close: () => void
  edit: (edit: Editor) => void
}) {
  const [query, setQuery] = useState('')
  const results = model.search(query)
  return (
    <Dialog title="Busca rápida" close={close}>
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nome, RA, curso ou turma"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) edit(results[0])
          }}
        />
      </label>
      <div className="results">
        {results.map((r) => {
          const Icon = icons[r.resource]
          return (
            <button key={r.item.id} onClick={() => edit(r)}>
              <Icon size={18} />
              {r.values[0]}{' '}
              <small>
                {names[r.resource]} · {r.values[1]}
              </small>
            </button>
          )
        })}
        {results.length === 0 && <p>Nenhum resultado encontrado.</p>}
      </div>
    </Dialog>
  )
}
export function Form({
  editor,
  model,
  close,
  done,
}: {
  editor: Editor
  model: Model
  close: () => void
  done: (message: string) => void
}) {
  const { resource, item, deleting } = editor
  const title = deleting
    ? 'Excluir ' + nouns[resource]
    : item
      ? 'Editar ' + nouns[resource]
      : addLabels[resource]
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const values: Record<string, string | number> = item ?? {}
  const missing =
    resource === 'turmas' && !model.data.cursos.length
      ? 'cursos'
      : resource === 'matriculas'
        ? !model.data.alunos.length
          ? 'alunos'
          : !model.data.turmas.length
            ? 'turmas'
            : null
        : null
  const [groupId, setGroup] = useState(String(values.turmaId ?? ''))
  const group = model.group.get(groupId)
  const remaining = group ? group.vagas - (model.occupation.get(group.id) ?? 0) : 0
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data: Record<string, FormDataEntryValue | number> = Object.fromEntries(
      new FormData(e.currentTarget),
    )
    for (const key of ['vagas', 'cargaHoraria']) if (key in data) data[key] = Number(data[key])
    setBusy(true)
    setError('')
    try {
      await api(
        resource + (item ? '/' + item.id : ''),
        deleting
          ? { method: 'DELETE' }
          : {
              method: item ? 'PUT' : 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(data),
            },
      )
      done(deleting ? 'Registro excluído.' : item ? 'Alterações salvas.' : 'Cadastro realizado.')
    } catch (err) {
      setBusy(false)
      setError(
        err instanceof TypeError
          ? 'Conexão indisponível. Verifique o cadastro antes de tentar novamente.'
          : (err as Error).message,
      )
    }
  }
  const select = (label: string, name: string, list: readonly string[]) => (
    <label>
      {label}
      <select name={name} defaultValue={values[name]}>
        {list.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  )
  return (
    <Dialog
      title={title}
      close={() => {
        if (!busy) close()
      }}
    >
      <form onSubmit={submit}>
        {deleting && item ? (
          <p>
            Confirma a exclusão de <strong>{model.fields(item).slice(0, 2).join(' · ')}</strong>? Esta ação é
            permanente.
          </p>
        ) : missing ? (
          <p>
            Para continuar, faça primeiro o cadastro em{' '}
            <a className="link" onClick={close} href={'#' + missing}>
              {names[missing]}
            </a>
            .
          </p>
        ) : (
          <>
            {resource === 'alunos' && (
              <>
                <label>
                  Nome completo
                  <input
                    required
                    name="nome"
                    minLength={2}
                    maxLength={100}
                    defaultValue={values.nome}
                    placeholder="Ex. Ana Martins"
                  />
                </label>
                <label>
                  E-mail
                  <input
                    required
                    name="email"
                    type="email"
                    maxLength={150}
                    defaultValue={values.email}
                    placeholder="ana@example.org"
                  />
                </label>
                <label>
                  Registro acadêmico (RA)
                  <input
                    required
                    name="ra"
                    minLength={2}
                    maxLength={20}
                    defaultValue={values.ra}
                    placeholder="Ex. RM10203"
                  />
                </label>
              </>
            )}
            {resource === 'cursos' && (
              <>
                <label>
                  Nome do curso
                  <input required name="nome" minLength={2} maxLength={100} defaultValue={values.nome} />
                </label>
                <label>
                  Carga horária (h)
                  <input
                    required
                    name="cargaHoraria"
                    type="number"
                    min={1}
                    max={10000}
                    defaultValue={values.cargaHoraria}
                  />
                </label>
                {select('Modalidade', 'modalidade', modes)}
              </>
            )}
            {resource === 'turmas' && (
              <>
                <label>
                  Código da turma
                  <input
                    required
                    name="codigo"
                    placeholder="Ex. ES-01"
                    minLength={2}
                    maxLength={20}
                    defaultValue={values.codigo}
                  />
                </label>
                <label>
                  Curso
                  <select required name="cursoId" defaultValue={values.cursoId ?? ''}>
                    <option value="" disabled>
                      Selecione o curso
                    </option>
                    {model.data.cursos.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="pair">
                  <label>
                    Semestre
                    <input
                      name="semestre"
                      required
                      defaultValue={
                        values.semestre ?? today().slice(0, 4) + (new Date().getMonth() < 6 ? '.1' : '.2')
                      }
                    />
                  </label>
                  <label>
                    Vagas
                    <input
                      required
                      type="number"
                      min={1}
                      max={10000}
                      name="vagas"
                      defaultValue={values.vagas}
                    />
                  </label>
                </div>
                {select('Turno', 'turno', shifts)}
              </>
            )}
            {resource === 'matriculas' && (
              <>
                <label>
                  Aluno
                  <select required name="alunoId" defaultValue={values.alunoId ?? ''}>
                    <option disabled value="">
                      Selecione o aluno
                    </option>
                    {[...model.data.alunos]
                      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.nome} · {a.ra}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Turma
                  <select required name="turmaId" value={groupId} onChange={(e) => setGroup(e.target.value)}>
                    <option disabled value="">
                      Selecione a turma
                    </option>
                    {model.data.turmas.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.codigo} · {model.course.get(t.cursoId)?.nome} · {t.turno}
                      </option>
                    ))}
                  </select>
                </label>
                {group && (
                  <small>
                    {group.semestre} · {remaining} de {group.vagas} vagas disponíveis
                  </small>
                )}
                <div className="pair">
                  <label>
                    Data da matrícula
                    <input type="date" name="data" required defaultValue={values.data ?? today()} />
                  </label>
                  {select('Situação', 'situacao', statuses)}
                </div>
              </>
            )}
          </>
        )}
        {error && <div role="alert">{error}</div>}
        <footer>
          <button type="button" className="secondary" disabled={busy} onClick={close}>
            Cancelar
          </button>
          {(!missing || deleting) && (
            <button className={deleting ? 'primary danger' : 'primary'} disabled={busy}>
              {deleting && <Trash2 size={16} />}
              {busy ? 'Aguarde…' : deleting ? 'Excluir' : 'Salvar'}
            </button>
          )}
        </footer>
      </form>
    </Dialog>
  )
}
