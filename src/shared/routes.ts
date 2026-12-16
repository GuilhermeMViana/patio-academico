import { z } from 'zod'
import type { FastifyInstance } from 'fastify'
import { failure, idParam, inputs, names, records, type Resource } from './contracts.js'
import { apiPath } from './config.js'

export interface Command {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  id?: string
  body?: unknown
  trace: string
}

export function crudRoutes(
  app: FastifyInstance,
  resource: Resource,
  run: (action: Command) => Promise<unknown>,
) {
  const base = apiPath(resource)
  const output = records[resource]
  const errors = { 400: failure, 404: failure, 409: failure, 503: failure }
  const routes = [
    ['GET', false, 'Listar', 200],
    ['GET', true, 'Consultar por ID', 200],
    ['POST', false, 'Cadastrar', 201],
    ['PUT', true, 'Substituir por ID', 200],
    ['DELETE', true, 'Excluir por ID', 204],
  ] as const
  for (const [method, byId, summary, status] of routes) {
    const hasBody = method === 'POST' || method === 'PUT'
    const success =
      status === 204 ? { 204: z.null() } : { [status]: method === 'GET' && !byId ? output.array() : output }
    app.route({
      method,
      url: base + (byId ? '/:id' : ''),
      schema: {
        tags: [names[resource]],
        summary,
        ...(hasBody ? { body: inputs[resource] } : {}),
        ...(byId ? { params: idParam } : {}),
        response: { ...success, ...errors },
      },
      async handler(req, reply) {
        const id = (req.params as { id?: string }).id
        const data = await run({ method, id, body: req.body, trace: req.id })
        if (status === 201) reply.header('location', base + '/' + (data as { id: string }).id)
        return reply.code(status).send(data)
      },
    })
  }
}
