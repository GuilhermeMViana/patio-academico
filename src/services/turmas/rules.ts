import { conflict } from '../../shared/errors.js'
import type { Rules } from '../ports.js'

export const turmas: Rules<'turmas'> = {
  reference: (t) => t.codigo,
  async validate(input, others, directory, before) {
    conflict(
      others.some((t) => t.codigo === input.codigo),
      'Já existe uma turma com este código.',
    )
    await directory.require('cursos', input.cursoId)
    if (!before) return
    const links = (await directory.list('matriculas')).filter((m) => m.turmaId === before.id)
    conflict(
      links.length > 0 && before.cursoId !== input.cursoId,
      'A turma já tem matrículas e não pode mudar de curso.',
    )
    conflict(
      links.filter((m) => m.situacao === 'Ativa').length > input.vagas,
      'Há mais matrículas ativas do que vagas informadas.',
    )
  },
  async beforeDelete(turma, directory) {
    const matriculas = await directory.list('matriculas')
    conflict(
      matriculas.some((m) => m.turmaId === turma.id),
      'Remova as matrículas antes de excluir a turma.',
    )
  },
}
