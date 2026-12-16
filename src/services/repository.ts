import type { DatabaseSync } from 'node:sqlite'
import type { Entity, Resource } from '../shared/contracts.js'
import { transaction } from '../shared/database.js'
import type { outbox } from '../events/queue.js'
import type { Repository } from './ports.js'

// As tabelas e colunas são definidas pelo serviço. Nenhum identificador SQL vem da requisição.
const definitions = {
  alunos: 'nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE, ra TEXT NOT NULL UNIQUE',
  cursos: 'nome TEXT NOT NULL UNIQUE, cargaHoraria INTEGER NOT NULL, modalidade TEXT NOT NULL',
  turmas:
    'codigo TEXT NOT NULL UNIQUE, cursoId TEXT NOT NULL, semestre TEXT NOT NULL, turno TEXT NOT NULL, vagas INTEGER NOT NULL CHECK(vagas>0)',
  matriculas:
    'alunoId TEXT NOT NULL, turmaId TEXT NOT NULL, data TEXT NOT NULL, situacao TEXT NOT NULL, UNIQUE(alunoId, turmaId)',
}

export function repository<R extends Resource>(
  db: DatabaseSync,
  table: R,
  queue: ReturnType<typeof outbox>,
): Repository<R> {
  db.exec(`CREATE TABLE IF NOT EXISTS ${table} (
    id TEXT PRIMARY KEY, criadoEm TEXT NOT NULL, atualizadoEm TEXT NOT NULL, ${definitions[table]}
  ) STRICT`)
  const columns = db
    .prepare('PRAGMA table_info(' + table + ')')
    .all()
    .map((c) => String(c.name))
  const update = columns
    .filter((c) => c !== 'id')
    .map((c) => c + '=excluded.' + c)
    .join(',')
  const upsert = db.prepare(`INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?')})
    ON CONFLICT(id) DO UPDATE SET ${update}`)
  const remove = db.prepare('DELETE FROM ' + table + ' WHERE id=?')
  const one = db.prepare('SELECT * FROM ' + table + ' WHERE id=?')
  const all = db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid DESC')
  return {
    all: () => all.all() as Entity<R>[],
    find: (id) => one.get(id) as Entity<R> | undefined,
    commit(data, event) {
      transaction(db, () => {
        if (data) upsert.run(...columns.map((c) => (data as Record<string, string | number>)[c]!))
        else remove.run(event.registroId)
        queue.add(event)
      })
    },
  }
}
