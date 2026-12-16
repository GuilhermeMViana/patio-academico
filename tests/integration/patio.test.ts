import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import { settings, type Role } from '../../src/shared/config.js'
import { resources, type Resource } from '../../src/shared/contracts.js'
import { service } from '../../src/services/server.js'
import { gateway } from '../../src/gateway/server.js'
import { receiver, eventService } from '../../src/events/server.js'

async function cluster(t: TestContext, withEvents = true) {
  const addresses = new Map<Role, string>()
  const dir = mkdtempSync(join(tmpdir(), 'patio-http-'))
  const config = {
    ...settings({ LOG_LEVEL: 'silent', DATA_DIR: dir, DISPATCH_MS: '30' }),
    address: (r: Role) => addresses.get(r) ?? 'http://127.0.0.1:1',
  }
  const servers = new Map<Role, Awaited<ReturnType<typeof service>>>()
  t.after(async () => {
    await Promise.all([...servers.values()].map((s) => s.close()))
    rmSync(dir, { recursive: true, force: true })
  })
  async function launch(role: Role) {
    const server =
      role === 'gateway'
        ? await gateway(config)
        : role === 'eventos'
          ? eventService(config)
          : role === 'receptor'
            ? receiver(config)
            : service(role, config)
    const address = await server.listen({ host: '127.0.0.1', port: 0 })
    addresses.set(role, address)
    servers.set(role, server)
    return address
  }
  config.webhook = (await launch('receptor')) + '/webhook'
  if (withEvents) await launch('eventos')
  for (const r of resources) await launch(r)
  const base = await launch('gateway')
  const call = async (path: string, method = 'GET', body?: unknown) =>
    fetch(base + '/api/v1/' + path, {
      method,
      headers: { 'x-correlation-id': 'prova-fiAp', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  async function create(resource: Resource, body: object) {
    const res = await call(resource, 'POST', body)
    assert.equal(res.status, 201)
    const id = ((await res.json()) as { id: string }).id
    assert.equal(res.headers.get('location'), '/api/v1/' + resource + '/' + id)
    return id
  }
  return { call, create, base, servers, launch, config }
}

const aluno = { nome: 'Maria Lima', email: 'maria@example.org', ra: 'RM20' }
const curso = { nome: 'Engenharia', modalidade: 'Online', cargaHoraria: 200 }
const turma = { codigo: 'ES-03', turno: 'Noite', vagas: 1, semestre: '2026.2' }
const matricula = { situacao: 'Ativa', data: '2026-03-12' }

test('CRUD completo, composição, correlação e integridade nos quatro serviços', async (t) => {
  const { call, create } = await cluster(t)
  const alunoId = await create('alunos', aluno)
  const cursoId = await create('cursos', curso)
  const turmaId = await create('turmas', { ...turma, cursoId })
  const matriculaId = await create('matriculas', { ...matricula, turmaId, alunoId })
  const ids = { alunos: alunoId, cursos: cursoId, turmas: turmaId, matriculas: matriculaId }
  const updated = {
    alunos: { ...aluno, nome: 'Maria S.' },
    cursos: { ...curso, cargaHoraria: 250 },
    turmas: { ...turma, cursoId, vagas: 2 },
    matriculas: { ...matricula, turmaId, alunoId, situacao: 'Concluída' },
  }
  for (const r of resources) {
    const path = r + '/' + ids[r]
    assert.equal((await call(path, 'PUT', updated[r])).status, 200)
    const one = await call(path)
    assert.equal(one.headers.get('x-correlation-id'), 'prova-fiAp')
    const record = await one.json()
    assert.deepEqual(record, { ...record, ...updated[r] })
    assert.deepEqual(await (await call(r)).json(), [record])
    if (r !== 'matriculas') assert.equal((await call(path, 'DELETE')).status, 409)
  }
  const panel = await (await call('painel')).json()
  assert.equal(panel.matriculas[0].situacao, 'Concluída')
  for (const r of [...resources].reverse()) {
    const path = r + '/' + ids[r]
    assert.equal((await call(path, 'DELETE')).status, 204)
    assert.equal((await call(path)).status, 404)
  }
})

test('última vaga aceita apenas uma de duas solicitações concorrentes', async (t) => {
  const { call, create } = await cluster(t)
  const first = await create('alunos', aluno)
  const second = await create('alunos', { ...aluno, ra: 'RM21', email: 'outra@example.org' })
  const cursoId = await create('cursos', curso)
  const turmaId = await create('turmas', { ...turma, cursoId })
  const result = await Promise.all(
    [first, second].map((alunoId) => call('matriculas', 'POST', { ...matricula, alunoId, turmaId })),
  )
  assert.deepEqual(result.map((r) => r.status).sort(), [201, 409])
  assert.equal((await (await call('matriculas')).json()).length, 1)
})

test('validação HTTP, referências inexistentes, documentação e persistência após reinício', async (t) => {
  const { call, create, servers, launch, base } = await cluster(t)
  assert.equal((await call('alunos', 'POST', { ...aluno, email: 'x' })).status, 400)
  assert.equal((await call('alunos/invalido')).status, 400)
  assert.equal((await call('turmas', 'POST', { ...turma, cursoId: randomUUID() })).status, 409)
  const id = await create('alunos', aluno)
  await servers.get('alunos')!.close()
  assert.equal((await call('painel')).status, 503)
  await launch('alunos')
  assert.equal((await call('alunos/' + id)).status, 200)
  const spec = await (await fetch(base + '/docs/json')).json()
  for (const r of resources) {
    const path = '/api/v1/' + r
    assert.ok(spec.paths[path].post.requestBody)
    assert.ok(spec.paths[path + '/{id}'].delete)
  }
  assert.match(await (await fetch(base + '/metrics')).text(), /patio_requests_total/)
})

test('outbox sobrevive à indisponibilidade e entrega webhook real com o mesmo ID', async (t) => {
  const { call, create, launch, config, servers } = await cluster(t, false)
  const id = await create('alunos', aluno)
  await sleep(90)
  await servers.get('alunos')!.close()
  await launch('alunos')
  await launch('eventos')
  for (let i = 0; i < 80; i++) {
    const event = (await (await call('atividades')).json())[0]
    if (event?.webhook === 'Entregue') {
      assert.equal(event.registroId, id)
      assert.equal(event.correlacao, 'prova-fiAp')
      const receipts = await (await fetch(config.address('receptor') + '/recebimentos')).json()
      assert.equal(receipts[0].eventoId, event.id)
      assert.ok(!JSON.stringify(receipts).includes(aluno.email))
      return
    }
    await sleep(60)
  }
  assert.fail('Webhook não recebido')
})

test('o gateway protege a API, o Swagger e o painel quando há senha', async (t) => {
  const app = await gateway(settings({ LOG_LEVEL: 'silent', ADMIN_PASSWORD: 'senha-do-teste' }))
  t.after(async () => {
    await app.close()
  })
  for (const url of ['/api/v1/alunos', '/docs/json', '/metrics', '/']) {
    const response = await app.inject({ url })
    assert.equal(response.statusCode, 401, url)
  }
  const headers = { authorization: 'Basic ' + Buffer.from('admin:senha-do-teste').toString('base64') }
  assert.equal((await app.inject({ url: '/docs/json', headers })).statusCode, 200)
  assert.equal((await app.inject({ url: '/health' })).statusCode, 200)
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/alunos',
        headers: { ...headers, origin: 'https://invalido.example' },
        payload: aluno,
      })
    ).statusCode,
    403,
  )
})
