import { apiPath, type Config } from '../shared/config.js'
import type { Resource, Input, Entity } from '../shared/contracts.js'
import { createServer, Problem, request } from '../shared/http.js'
import { database } from '../shared/database.js'
import { crudRoutes } from '../shared/routes.js'
import { outbox, startWorker } from '../events/queue.js'
import { repository } from './repository.js'
import { application } from './application.js'
import type { Directory, Rules } from './ports.js'
import { alunos } from './alunos/rules.js'
import { cursos } from './cursos/rules.js'
import { turmas } from './turmas/rules.js'
import { matriculas } from './matriculas/rules.js'

const policies: { [K in Resource]: Rules<K> } = { alunos, cursos, turmas, matriculas }
function directory(config: Config, trace: string): Directory {
  return {
    list: (r) => request(config.address(r) + apiPath(r), trace),
    async require<K extends Resource>(r: K, id: string) {
      try {
        return await request<Entity<K>>(config.address(r) + apiPath(r) + '/' + id, trace)
      } catch (error) {
        if (error instanceof Problem && error.status === 404)
          throw new Problem(409, 'Referência inexistente em ' + r + '.')
        throw error
      }
    },
  }
}

export function service<R extends Resource>(resource: R, config: Config) {
  const app = createServer(resource, config)
  const db = database(config, resource)
  const queue = outbox(db)
  const useCases = application(resource, repository(db, resource, queue), policies[resource])
  crudRoutes(app, resource, async ({ method, id, trace, body }) => {
    if (method === 'GET') return id ? useCases.get(id) : useCases.list()
    const clients = directory(config, trace)
    if (method === 'DELETE') return useCases.remove(id!, clients, trace)
    return useCases.save(body as Input<R>, clients, trace, id)
  })
  const stop = startWorker(
    config.tick,
    () =>
      queue.flush((event) =>
        request<void>(config.address('eventos') + '/interno/eventos', event.correlacao, 'POST', event, 1500),
      ),
    (err) => app.log.error(err),
  )
  app.addHook('onClose', async () => {
    await stop()
    db.close()
  })
  return app
}
