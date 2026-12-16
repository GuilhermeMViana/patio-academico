import { z } from 'zod'
import type { Config } from '../shared/config.js'
import { eventSchema } from '../shared/contracts.js'
import { database } from '../shared/database.js'
import { createServer } from '../shared/http.js'
import { inbox } from './consumer.js'
import { startWorker } from './queue.js'

export function eventService(config: Config) {
  const app = createServer('eventos', config)
  const db = database(config, 'eventos')
  const events = inbox(db, config.webhook)
  app.post('/interno/eventos', { schema: { body: eventSchema } }, async (req, reply) => {
    events.receive(eventSchema.parse(req.body))
    return reply.code(204).send()
  })
  app.get('/api/v1/atividades', async () => events.list())
  const stop = startWorker(
    config.tick,
    () => events.flush(),
    (err) => app.log.error(err),
  )
  app.addHook('onClose', async () => {
    await stop()
    db.close()
  })
  return app
}

export function receiver(config: Config) {
  const app = createServer('receptor', config)
  const payload = z.strictObject({ text: z.string().max(300), eventoId: z.uuid() })
  const receipts = new Map<string, string>()
  app.post('/webhook', { schema: { body: payload } }, async (req, reply) => {
    const { text, eventoId } = payload.parse(req.body)
    receipts.set(eventoId, text)
    if (receipts.size > 200) receipts.delete(receipts.keys().next().value!)
    req.log.info({ eventoId, text }, 'Webhook recebido')
    return reply.code(204).send()
  })
  app.get('/recebimentos', async () =>
    Array.from(receipts, ([eventoId, text]) => ({ eventoId, text })).reverse(),
  )
  return app
}
