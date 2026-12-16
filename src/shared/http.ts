import Fastify from 'fastify'
import { randomUUID } from 'node:crypto'
import { validatorCompiler, serializerCompiler } from 'fastify-type-provider-zod'
import type { Config, Role } from './config.js'

import { Problem } from './errors.js'
export { Problem } from './errors.js'
export function createServer(role: Role, config: Config) {
  const app = Fastify({
    bodyLimit: 32768,
    logController: new Fastify.LogController({ disableRequestLogging: true }),
    requestTimeout: 15000,
    logger: { level: config.logLevel, base: { servico: role } },
    genReqId(req) {
      const id = req.headers['x-correlation-id']
      return typeof id === 'string' && /^[\w.-]{1,80}$/.test(id) ? id : randomUUID()
    },
  })
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  let requests = 0,
    errors = 0,
    duration = 0
  app.addHook('onRequest', async (req, reply) => {
    reply.header('x-correlation-id', req.id).header('x-content-type-options', 'nosniff')
  })
  app.addHook('onResponse', async (req, res) => {
    const route = req.routeOptions.url
    if (route === '/health' || route === '/metrics') return
    requests++
    if (res.statusCode >= 500) errors++
    duration += res.elapsedTime
    req.log.info(
      { rota: route, metodo: req.method, status: res.statusCode, ms: Math.round(res.elapsedTime) },
      'HTTP',
    )
  })
  app.setErrorHandler((error, req, reply) => {
    const e = error as Error & {
      validation?: { instancePath: string; message: string }[]
      statusCode?: number
    }
    const issue = e.validation?.[0]
    const status = e instanceof Problem ? e.status : (e.statusCode ?? 500)
    if (status >= 500) req.log.error({ tipo: e.name, status }, 'Falha ao responder')
    let message = e instanceof Problem ? e.message : status >= 500 ? 'Erro interno.' : 'Requisição inválida.'
    if (issue) {
      const field = issue.instancePath.slice(1)
      message = 'Confira o campo ' + (field || 'informado') + '.'
      if (issue.message.startsWith('Use ') || issue.message.startsWith('Informe ')) message = issue.message
    }
    reply.code(status).send({ erro: message, correlacao: req.id })
  })
  app.get('/health', { schema: { hide: true } }, async () => ({ status: 'ok', servico: role }))
  app.get('/metrics', { schema: { hide: true } }, async (_, reply) => {
    reply.type('text/plain; version=0.0.4')
    const labels = '{service="' + role + '"}'
    return (
      'patio_requests_total' +
      labels +
      ' ' +
      requests +
      '\n' +
      'patio_server_errors_total' +
      labels +
      ' ' +
      errors +
      '\n' +
      'patio_request_duration_seconds_sum' +
      labels +
      ' ' +
      duration / 1000 +
      '\n'
    )
  })
  return app
}

// Timeout e correlação fazem parte do adaptador de saída, inclusive nas consultas entre serviços.
export async function request<T>(
  url: string,
  trace: string,
  method = 'GET',
  data?: unknown,
  timeout = 3000,
): Promise<T> {
  try {
    const response = await fetch(url, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
      headers: {
        'x-correlation-id': trace,
        ...(data !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
    if (response.status === 204) return undefined as T
    const json = (await response.json()) as { erro?: string }
    if (!response.ok) throw new Problem(response.status, json.erro || 'Falha no serviço.')
    return json as T
  } catch (e) {
    if (e instanceof Problem) throw e
    throw new Problem(503, 'Serviço indisponível. Tente de novo em instantes.')
  }
}
