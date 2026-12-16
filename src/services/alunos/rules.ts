import { conflict } from '../../shared/errors.js'
import type { Rules } from '../ports.js'

export const alunos: Rules<'alunos'> = {
  reference: (a) => a.ra,
  async validate(input, others) {
    conflict(
      others.some((a) => a.ra === input.ra),
      'Este RA já está cadastrado.',
    )
    conflict(
      others.some((a) => a.email === input.email),
      'Este e-mail já está em uso.',
    )
  },
  async beforeDelete(aluno, directory) {
    const matriculas = await directory.list('matriculas')
    conflict(
      matriculas.some((m) => m.alunoId === aluno.id),
      'Remova as matrículas deste aluno antes de excluí-lo.',
    )
  },
}
