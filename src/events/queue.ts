import type { DatabaseSync } from 'node:sqlite'
import type { DomainEvent } from '../shared/contracts.js'

// A outbox usa a mesma conexão da gravação de domínio. Só há um despachante por banco.
export function outbox(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS outbox(
    id TEXT PRIMARY KEY, payload TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
    due INTEGER NOT NULL DEFAULT 0
  ); CREATE INDEX IF NOT EXISTS due_events ON outbox(due)`)
  const insert = db.prepare('INSERT INTO outbox(id, payload) VALUES(?, ?)')
  const next = db.prepare('SELECT * FROM outbox WHERE due <= ? ORDER BY rowid LIMIT 20')
  const remove = db.prepare('DELETE FROM outbox WHERE id=?')
  const retry = db.prepare('UPDATE outbox SET due=?, attempts=attempts+1 WHERE id=?')
  return {
    add(event: DomainEvent) {
      insert.run(event.id, JSON.stringify(event))
    },
    async flush(send: (event: DomainEvent) => Promise<void>, now = Date.now()) {
      for (const row of next.all(now)) {
        const event = JSON.parse(String(row.payload)) as DomainEvent
        try {
          await send(event)
          remove.run(event.id)
        } catch {
          retry.run(now + backoff(Number(row.attempts)), event.id)
        }
      }
    },
  }
}

export const backoff = (attempt: number) => Math.min(60000, 1000 * 2 ** attempt)

export function startWorker(interval: number, work: () => Promise<void>, onError: (error: unknown) => void) {
  let current: Promise<void> | undefined
  const timer = setInterval(() => {
    if (!current)
      current = work()
        .catch(onError)
        .finally(() => {
          current = undefined
        })
  }, interval)
  timer.unref()
  return async () => {
    clearInterval(timer)
    await current
  }
}
