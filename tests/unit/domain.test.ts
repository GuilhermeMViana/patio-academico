import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { alunos } from '../../src/services/alunos/rules.js'
import { cursos } from '../../src/services/cursos/rules.js'
import { matriculas } from '../../src/services/matriculas/rules.js'
import { turmas } from '../../src/services/turmas/rules.js'
import { inputs, type Catalog, type Entity, type Resource } from '../../src/shared/contracts.js'
import type { Directory } from '../../src/services/ports.js'

const meta = { id: randomUUID(), criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() }
const student = { ...meta, nome: 'João Sá', email: 'joao@example.org', ra: 'RM321' }
const course = { ...meta, nome: 'Gestão', modalidade: 'Online', cargaHoraria: 100 } as const
const group = {
  ...meta,
  cursoId: course.id,
  codigo: 'G-1',
  semestre: '2026.1',
  turno: 'Noite',
  vagas: 1,
} as const
const enrollment = {
  ...meta,
  alunoId: student.id,
  turmaId: group.id,
  situacao: 'Ativa',
  data: '2026-03-01',
} as const
const data: Catalog = { alunos: [student], cursos: [course], turmas: [group], matriculas: [enrollment] }
const directory: Directory = {
  async list<K extends Resource>(r: K) {
    return data[r] as Entity<K>[]
  },
  async require<K extends Resource>(r: K) {
    return data[r][0] as Entity<K>
  },
}

test('normaliza espaços, caixa do RA e e-mail', () => {
  const result = inputs.alunos.parse({ nome: '  João Sá  ', email: 'Joao@Example.org ', ra: ' rm321' })
  assert.deepEqual(result, { nome: 'João Sá', email: 'joao@example.org', ra: 'RM321' })
})
test('rejeita datas impossíveis e semestres inválidos', () => {
  const { alunoId, turmaId, situacao } = enrollment
  assert.equal(inputs.matriculas.safeParse({ alunoId, turmaId, situacao, data: '2026-02-30' }).success, false)
  const { cursoId, codigo, turno, vagas } = group
  assert.equal(inputs.turmas.safeParse({ cursoId, codigo, turno, vagas, semestre: '2026.3' }).success, false)
})
test('RA, e-mail e nome de curso devem ser únicos', async () => {
  await assert.rejects(alunos.validate(student, [student], directory), /RA/)
  await assert.rejects(alunos.validate({ ...student, ra: 'RM2' }, [student], directory), /e-mail/)
  await assert.rejects(cursos.validate({ ...course, nome: 'GESTÃO' }, [course], directory), /curso/)
})
test('uma matrícula trancada libera a vaga e mantém o vínculo', async () => {
  const others: Entity<'matriculas'>[] = [{ ...enrollment, situacao: 'Trancada' }]
  await matriculas.validate({ ...enrollment, alunoId: randomUUID() }, others, directory)
  await assert.rejects(matriculas.validate(enrollment, others, directory), /já tem matrícula/)
})
test('turma com matrículas não troca de curso', async () => {
  await assert.rejects(
    turmas.validate({ ...group, cursoId: randomUUID() }, [], directory, group),
    /mudar de curso/,
  )
})
test('valida vagas na reativação', async () => {
  await assert.rejects(
    matriculas.validate({ ...enrollment, alunoId: randomUUID() }, [enrollment], directory),
    /vagas/,
  )
})
