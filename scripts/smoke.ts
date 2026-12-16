import assert from 'node:assert/strict'
import { resources } from '../src/shared/contracts.js'
import { settings } from '../src/shared/config.js'
import { setTimeout as sleep } from 'node:timers/promises'

const base = settings().address('gateway')
async function read(path: string) {
  const headers: Record<string, string> = process.env.ADMIN_PASSWORD
    ? { authorization: 'Basic ' + Buffer.from('admin:' + process.env.ADMIN_PASSWORD).toString('base64') }
    : {}
  const res = await fetch(base + path, { headers, signal: AbortSignal.timeout(7000) })
  assert.equal(res.status, 200, path)
  return res
}
await read('/ready')
assert.match(await (await read('/')).text(), /Pátio/)
const spec = await (await read('/docs/json')).json()
const panel = await (await read('/api/v1/painel')).json()
for (const r of resources) {
  assert.ok(spec.paths['/api/v1/' + r].post)
  assert.ok(Array.isArray(panel[r]))
}
if (process.argv.includes('--demo')) {
  assert.equal(panel.matriculas.length, 84)
  let delivered = false
  for (let n = 0; n < 40 && !delivered; n++) {
    const events = await (await read('/api/v1/atividades')).json()
    delivered = events.some(
      (event: { webhook: string; recurso: string }) =>
        event.webhook === 'Entregue' && event.recurso === 'matriculas',
    )
    if (!delivered) await sleep(500)
  }
  assert.ok(delivered, 'Nenhum webhook de matrícula entregue.')
}
console.log('Interface, serviços e contrato OpenAPI disponíveis.')
