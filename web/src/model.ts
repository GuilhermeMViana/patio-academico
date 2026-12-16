import { Users, LibraryBig, Presentation, GraduationCap, LayoutDashboard, Activity } from 'lucide-react'
import type { Catalog, Entity, Resource } from '../../src/shared/contracts.js'
import { names, resources } from '../../src/shared/vocabulary.js'

export const titles = { inicio: 'Visão geral', ...names, atividades: 'Atividades' }
export const icons = {
  inicio: LayoutDashboard,
  alunos: Users,
  cursos: LibraryBig,
  turmas: Presentation,
  matriculas: GraduationCap,
  atividades: Activity,
}
export const addLabels = {
  alunos: 'Novo aluno',
  cursos: 'Novo curso',
  turmas: 'Nova turma',
  matriculas: 'Nova matrícula',
}
export const nouns = { alunos: 'aluno', cursos: 'curso', turmas: 'turma', matriculas: 'matrícula' }
export type Page = keyof typeof titles
export type Item = Entity<Resource>
export type Editor = { resource: Resource; item?: Item; deleting?: boolean }
export const pageFromHash = () => {
  const hash = location.hash.slice(1)
  return Object.hasOwn(titles, hash) ? (hash as Page) : 'inicio'
}
export const api = async <T>(path: string, options?: RequestInit): Promise<T> => {
  const result = await fetch('/api/v1/' + path, { signal: AbortSignal.timeout(10000), ...options })
  if (result.status === 204) return undefined as T
  const data = await result.json()
  if (!result.ok) throw new Error(data.erro ?? 'Não foi possível concluir.')
  return data
}
export function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const shortDate = (d: string) => d.split('-').reverse().join('/')
export const initials = (s: string) =>
  [s.split(' ')[0]?.[0], s.split(' ').slice(1).at(-1)?.[0]].join('').toUpperCase()
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export function viewOf(data: Catalog) {
  const student = new Map(data.alunos.map((a) => [a.id, a]))
  const course = new Map(data.cursos.map((c) => [c.id, c]))
  const group = new Map(data.turmas.map((t) => [t.id, t]))
  const occupation = new Map<string, number>()
  for (const m of data.matriculas)
    if (m.situacao === 'Ativa') occupation.set(m.turmaId, (occupation.get(m.turmaId) ?? 0) + 1)
  function fields(item: Item): string[] {
    if ('ra' in item) return [item.nome, item.ra, item.email]
    if ('modalidade' in item) return [item.nome, item.modalidade, item.cargaHoraria + ' h']
    if ('codigo' in item)
      return [
        item.codigo,
        course.get(item.cursoId)?.nome ?? '—',
        item.semestre,
        item.turno,
        (occupation.get(item.id) ?? 0) + ' / ' + item.vagas,
      ]
    const t = group.get(item.turmaId)
    return [
      student.get(item.alunoId)?.nome ?? '—',
      course.get(t?.cursoId ?? '')?.nome ?? '—',
      t?.codigo ?? '—',
      shortDate(item.data),
      item.situacao,
    ]
  }
  const search = (s: string) =>
    resources
      .flatMap((resource) => data[resource].map((item) => ({ resource, item, values: fields(item) })))
      .filter((r) => normalize(r.values.join(' ')).includes(normalize(s.trim())))
      .slice(0, 10)
  return { data, fields, student, course, group, occupation, search }
}
export type Model = ReturnType<typeof viewOf>
