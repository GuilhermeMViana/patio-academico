import { conflict } from '../../shared/errors.js'
import type { Rules } from '../ports.js'

export const matriculas: Rules<'matriculas'> = {
  reference: (m) => m.situacao,
  async validate(input, others, directory) {
    const [turma] = await Promise.all([
      directory.require('turmas', input.turmaId),
      directory.require('alunos', input.alunoId),
    ])
    const sameClass = others.filter((m) => m.turmaId === input.turmaId)
    conflict(
      sameClass.some((m) => m.alunoId === input.alunoId),
      'Este aluno já tem matrícula na turma.',
    )
    const occupied = sameClass.filter((m) => m.situacao === 'Ativa').length
    conflict(input.situacao === 'Ativa' && occupied >= turma.vagas, 'Não há vagas disponíveis nesta turma.')
  },
}
