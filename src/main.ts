import { roles, settings, type Role } from './shared/config.js'
import { gateway } from './gateway/server.js'
import { service } from './services/server.js'
import { eventService, receiver } from './events/server.js'

const config = settings()
const role = (process.argv[2] ?? process.env.SERVICE) as Role
if (!roles.includes(role)) throw Error('Serviço desconhecido.')
const app =
  role === 'gateway'
    ? await gateway(config)
    : role === 'eventos'
      ? eventService(config)
      : role === 'receptor'
        ? receiver(config)
        : service(role, config)
await app.listen({ host: config.host, port: config.port(role) })
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, async () => {
    await app.close()
  })
}
