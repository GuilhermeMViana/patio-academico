import { conflict } from '../../shared/errors.js'
import type { Rules } from '../ports.js'

const key = (name: string) => name.normalize('NFC').toLocaleLowerCase('pt-BR')
export const cursos: Rules<'cursos'> = {
  reference: (c) => c.nome,
  async validate(input, others) {
    conflict(
      others.some((c) => key(c.nome) === key(input.nome)),
      'Já existe um curso com este nome.',
    )
  },
  async beforeDelete(curso, directory) {
    const turmas = await directory.list('turmas')
    conflict(
      turmas.some((t) => t.cursoId === curso.id),
      'Remova as turmas vinculadas antes de excluir o curso.',
    )
  },
}
