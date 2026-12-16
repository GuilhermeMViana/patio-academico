import { z } from 'zod'
import { resources, modes, shifts, statuses, type Resource } from './vocabulary.js'
export * from './vocabulary.js'
const name = z.string().trim().min(2, 'Informe pelo menos dois caracteres.').max(100)
const code = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{1,19}$/, 'Use de 2 a 20 letras, números ou hífens.')
  .toUpperCase()
export const inputs = {
  alunos: z.strictObject({
    nome: name,
    email: z.string().trim().max(150).toLowerCase().pipe(z.email()),
    ra: code,
  }),
  cursos: z.strictObject({
    nome: name,
    cargaHoraria: z.int().min(1).max(10000),
    modalidade: z.enum(modes),
  }),
  turmas: z.strictObject({
    codigo: code,
    cursoId: z.uuid(),
    semestre: z.string().regex(/^20\d{2}\.[12]$/, 'Use AAAA.1 ou AAAA.2.'),
    turno: z.enum(shifts),
    vagas: z.int().min(1).max(10000),
  }),
  matriculas: z.strictObject({
    alunoId: z.uuid(),
    turmaId: z.uuid(),
    data: z.iso.date(),
    situacao: z.enum(statuses),
  }),
}

export const metadata = { id: z.uuid(), criadoEm: z.iso.datetime(), atualizadoEm: z.iso.datetime() }
export const records = {
  alunos: inputs.alunos.extend(metadata),
  cursos: inputs.cursos.extend(metadata),
  turmas: inputs.turmas.extend(metadata),
  matriculas: inputs.matriculas.extend(metadata),
}
export type Input<R extends Resource> = z.infer<(typeof inputs)[R]>
export type Entity<R extends Resource> = z.infer<(typeof records)[R]>
export type Catalog = { [R in Resource]: Entity<R>[] }
export const catalog = z.object({
  alunos: records.alunos.array(),
  cursos: records.cursos.array(),
  turmas: records.turmas.array(),
  matriculas: records.matriculas.array(),
})
export const eventSchema = z.strictObject({
  id: z.uuid(),
  recurso: z.enum(resources),
  operacao: z.enum(['criou', 'atualizou', 'excluiu']),
  registroId: z.uuid(),
  referencia: z.string().max(110),
  instante: z.iso.datetime(),
  correlacao: z.string().min(1).max(80),
})
export type DomainEvent = z.infer<typeof eventSchema>
export const activitySchema = eventSchema.extend({
  webhook: z.enum(['Entregue', 'Pendente', 'Falhou', 'Desligado']),
  tentativas: z.number(),
})
export type Activity = z.infer<typeof activitySchema>
export const failure = z.object({ erro: z.string(), correlacao: z.string() })
export const idParam = z.object({ id: z.uuid() })
