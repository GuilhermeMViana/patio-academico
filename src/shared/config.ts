import { resources, type Resource } from './contracts.js'

export const roles = [...resources, 'eventos', 'receptor', 'gateway'] as const
export type Role = (typeof roles)[number]
const offsets: Record<Role, number> = {
  gateway: 0,
  alunos: 1,
  cursos: 2,
  turmas: 3,
  matriculas: 4,
  eventos: 5,
  receptor: 6,
}

export function settings(env: NodeJS.ProcessEnv = process.env) {
  const base = Number(env.PORT ?? 8080)
  const address = (role: Role) =>
    env[role.toUpperCase() + '_URL'] ?? 'http://127.0.0.1:' + (base + offsets[role])
  const webhook = env.WEBHOOK_URL ?? address('receptor') + '/webhook'
  if (webhook && !['http:', 'https:'].includes(new URL(webhook).protocol))
    throw Error('URL de webhook inválida.')
  return {
    host: env.HOST_BIND ?? '127.0.0.1',
    port: (role: Role) => base + offsets[role],
    address,
    databaseDir: env.DATA_DIR ?? '.data',
    webhook,
    password: env.ADMIN_PASSWORD,
    logLevel: env.LOG_LEVEL ?? 'info',
    tick: Number(env.DISPATCH_MS ?? 500),
  }
}
export type Config = ReturnType<typeof settings>
export const apiPath = (resource: Resource) => '/api/v1/' + resource
