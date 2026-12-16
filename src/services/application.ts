import { serial } from '../shared/serial.js'
import { randomUUID } from 'node:crypto'
import { type Entity, type Input, type Resource } from '../shared/contracts.js'
import { Problem } from '../shared/errors.js'
import type { Directory, Repository, Rules } from './ports.js'

export function application<R extends Resource>(resource: R, repo: Repository<R>, rules: Rules<R>) {
  const write = serial()
  function get(id: string) {
    const record = repo.find(id)
    if (!record) throw new Problem(404, 'Registro não encontrado.')
    return record
  }
  return {
    list: repo.all,
    get,
    save(input: Input<R>, directory: Directory, trace: string, id?: string) {
      return write(async () => {
        const before = id ? get(id) : undefined
        await rules.validate(
          input,
          repo.all().filter((row) => row.id !== id),
          directory,
          before,
        )
        const now = new Date().toISOString()
        const record = {
          ...input,
          id: id ?? randomUUID(),
          criadoEm: before?.criadoEm ?? now,
          atualizadoEm: now,
        } as Entity<R>
        repo.commit(record, {
          id: randomUUID(),
          recurso: resource,
          operacao: before ? 'atualizou' : 'criou',
          registroId: record.id,
          instante: now,
          referencia: rules.reference(input),
          correlacao: trace,
        })
        return record
      })
    },
    remove(id: string, directory: Directory, trace: string) {
      return write(async () => {
        const existing = get(id)
        await rules.beforeDelete?.(existing, directory)
        repo.commit(undefined, {
          id: randomUUID(),
          recurso: resource,
          operacao: 'excluiu',
          registroId: id,
          instante: new Date().toISOString(),
          referencia: rules.reference(existing),
          correlacao: trace,
        })
      })
    },
  }
}
