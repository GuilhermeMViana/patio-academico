import { serial } from '../shared/serial.js'
import { timingSafeEqual } from 'node:crypto'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import serve from '@fastify/static'
import { jsonSchemaTransform } from 'fastify-type-provider-zod'
import type { Config } from '../shared/config.js'
import { apiPath } from '../shared/config.js'
import { activitySchema, catalog, failure, resources } from '../shared/contracts.js'
import { createServer, request, Problem } from '../shared/http.js'
import { crudRoutes } from '../shared/routes.js'

export async function gateway(config: Config) {
  const app = createServer('gateway', config)
  const credential = Buffer.from('Basic ' + Buffer.from('admin:' + config.password).toString('base64'))
  app.addHook('onRequest', async (req, reply) => {
    if (config.password && req.url !== '/health' && req.url !== '/ready') {
      const auth = Buffer.from(req.headers.authorization ?? '')
      if (credential.length !== auth.length || !timingSafeEqual(credential, auth)) {
        reply.header('WWW-Authenticate', 'Basic realm="Patio"')
        throw new Problem(401, 'Autenticação necessária.')
      }
    }
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin) {
      if (req.headers.origin !== 'http://' + req.host && req.headers.origin !== 'https://' + req.host)
        throw new Problem(403, 'Origem não permitida.')
    }
    if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store')
  })
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'Pátio • Gestão acadêmica',
        version: '1.0.0',
        description:
          'Gerencie alunos, cursos, turmas e matrículas. Use o ID retornado por um cadastro nas operações relacionadas.',
      },
    },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: '/docs', uiConfig: { docExpansion: 'none' } })
  // Uma entrada para comandos evita corrida entre exclusões e a criação de vínculos.
  const write = serial()
  for (const resource of resources) {
    crudRoutes(app, resource, async ({ method, id, body, trace }) => {
      const url = config.address(resource) + apiPath(resource) + (id ? '/' + id : '')
      const forward = () => request(url, trace, method, body, 6500)
      return method === 'GET' ? forward() : write(forward)
    })
  }
  app.get(
    '/api/v1/painel',
    {
      schema: {
        tags: ['Painel'],
        summary: 'Compor os dados acadêmicos',
        response: { 200: catalog, 503: failure },
      },
    },
    async (req) => {
      const results = await Promise.all(
        resources.map(async (r) => [r, await request(config.address(r) + apiPath(r), req.id)]),
      )
      return Object.fromEntries(results)
    },
  )
  app.get(
    '/api/v1/atividades',
    {
      schema: {
        tags: ['Painel'],
        summary: 'Últimos 100 eventos e entregas',
        response: { 200: activitySchema.array(), 503: failure },
      },
    },
    async (req) => request(config.address('eventos') + '/api/v1/atividades', req.id),
  )
  app.get('/ready', { schema: { hide: true } }, async (req) => {
    await Promise.all(
      [...resources, 'eventos' as const].map((r) =>
        request(config.address(r) + '/health', req.id, 'GET', undefined, 1500),
      ),
    )
    return { status: 'ok' }
  })
  const root = resolve('web/dist')
  if (existsSync(root)) await app.register(serve, { root, wildcard: false, schemaHide: true })
  return app
}
