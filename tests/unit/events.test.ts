import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { repository } from '../../src/services/repository.js'
import { inbox } from '../../src/events/consumer.js'
import { outbox } from '../../src/events/queue.js'
import type { DomainEvent } from '../../src/shared/contracts.js'

const event: DomainEvent = {
  id: randomUUID(),
  recurso: 'alunos',
  operacao: 'criou',
  registroId: randomUUID(),
  referencia: 'RM999',
  correlacao: 'teste',
  instante: new Date().toISOString(),
}
test('falha da outbox desfaz alteração de domínio na mesma transação', (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const queue = outbox(db)
  const repo = repository(db, 'alunos', queue)
  queue.add(event)
  assert.throws(
    () =>
      repo.commit(
        {
          id: event.registroId,
          ra: 'RM999',
          nome: 'Ana',
          email: 'ana@example.org',
          criadoEm: event.instante,
          atualizadoEm: event.instante,
        },
        event,
      ),
    /UNIQUE/,
  )
  assert.equal(repo.all().length, 0)
})
test('o despachante aplica espera progressiva e só remove o evento confirmado', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const queue = outbox(db)
  queue.add(event)
  let calls = 0
  const send = async () => {
    if (++calls <= 2) throw Error('offline')
  }
  for (const instant of [0, 999, 1000, 2999, 3000, 4000]) await queue.flush(send, instant)
  assert.equal(calls, 3)
  assert.equal(db.prepare('SELECT id FROM outbox').all().length, 0)
})
test('uma reentrega não duplica o evento nem o webhook', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const consumer = inbox(db, 'http://localhost/webhook')
  const send = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  consumer.receive(event)
  await consumer.flush(0)
  consumer.receive(event)
  await consumer.flush(1000)
  assert.equal(consumer.list().length, 1)
  assert.equal(send.mock.callCount(), 1)
  assert.equal(consumer.list()[0]?.webhook, 'Entregue')
})
test('webhook não confirmado vai para Falhou após oito tentativas', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const consumer = inbox(db, 'http://localhost/webhook')
  t.mock.method(globalThis, 'fetch', async () => new Response('indisponível', { status: 503 }))
  consumer.receive(event)
  for (let n = 0; n <= 10; n++) await consumer.flush(n * 61000)
  assert.equal(consumer.list()[0]?.webhook, 'Falhou')
  assert.equal(consumer.list()[0]?.tentativas, 8)
})
