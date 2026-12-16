import { spawn, type ChildProcess } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { roles, settings } from '../src/shared/config.js'
import { seed } from './seed.js'

const config = settings()
const children: ChildProcess[] = []
let closing = false
function stop(code: number) {
  if (closing) return
  closing = true
  process.exitCode = code
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM')
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => stop(0))
for (const role of roles) {
  const child = spawn(process.execPath, ['dist/src/main.js', role], { stdio: 'inherit' })
  child.on('exit', () => {
    if (!closing) {
      console.error('Serviço encerrado:', role)
      stop(1)
    }
  })
  children.push(child)
}
const url = config.address('gateway')
try {
  let ready = false
  for (let i = 0; i < 100 && !closing; i++) {
    await wait(150)
    try {
      if ((await fetch(url + '/ready', { signal: AbortSignal.timeout(1500) })).ok) {
        ready = true
        break
      }
    } catch {
      /* Os processos ainda estão iniciando. */
    }
  }
  if (!ready) throw Error('Falha na inicialização. Verifique as portas e os logs.')
  const marker = join(config.databaseDir, '.demo')
  if (
    !existsSync(marker) &&
    (process.env.SEED_DEMO ?? (process.env.WEBHOOK_URL ? 'false' : 'true')) === 'true'
  ) {
    await seed(url)
    mkdirSync(config.databaseDir, { recursive: true })
    writeFileSync(marker, '1')
  }
  console.log('Pátio disponível em ' + url + ' • Swagger em ' + url + '/docs')
} catch (error) {
  if (!closing) console.error(error)
  stop(1)
}
