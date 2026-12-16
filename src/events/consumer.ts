import type { DatabaseSync } from 'node:sqlite'
import { type Activity, type DomainEvent, names } from '../shared/contracts.js'
import { backoff } from './queue.js'

export function inbox(db: DatabaseSync, destination: string) {
  db.exec(`CREATE TABLE IF NOT EXISTS inbox (
    id TEXT PRIMARY KEY, payload TEXT NOT NULL, status TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0
  ); CREATE INDEX IF NOT EXISTS pending ON inbox(status, due)`)
  const insert = db.prepare('INSERT INTO inbox(id,payload,status) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING')
  const latest = db.prepare(
    "SELECT * FROM inbox ORDER BY json_extract(payload,'$.instante') DESC, rowid DESC LIMIT 100",
  )
  const pending = db.prepare("SELECT * FROM inbox WHERE status='Pendente' AND due<=? ORDER BY rowid LIMIT 10")
  const update = db.prepare('UPDATE inbox SET status=?, attempts=attempts+1, due=? WHERE id=?')
  return {
    receive(event: DomainEvent) {
      insert.run(event.id, JSON.stringify(event), destination ? 'Pendente' : 'Desligado')
    },
    list(): Activity[] {
      return latest
        .all()
        .map((row) => ({ ...JSON.parse(String(row.payload)), webhook: row.status, tentativas: row.attempts }))
    },
    async flush(now = Date.now()) {
      if (!destination) return
      await Promise.all(
        pending.all(now).map(async (row) => {
          const event = JSON.parse(String(row.payload)) as DomainEvent
          const attempts = Number(row.attempts)
          const action = { criou: 'Criação', atualizou: 'Atualização', excluiu: 'Exclusão' }[event.operacao]
          // Nenhum dado cadastral é necessário para a mensagem externa.
          const text = 'Pátio • ' + action + ' em ' + names[event.recurso] + ' • ' + event.instante
          let ok = false
          try {
            const response = await fetch(destination, {
              method: 'POST',
              signal: AbortSignal.timeout(2500),
              redirect: 'error',
              headers: {
                'content-type': 'application/json',
                'idempotency-key': event.id,
                'x-correlation-id': event.correlacao,
              },
              body: JSON.stringify({ text, eventoId: event.id }),
            })
            ok = response.ok
            await response.body?.cancel()
          } catch {
            /* Falha temporária. A próxima tentativa fica persistida. */
          }
          update.run(
            ok ? 'Entregue' : attempts >= 7 ? 'Falhou' : 'Pendente',
            now + backoff(attempts),
            event.id,
          )
        }),
      )
    },
  }
}
