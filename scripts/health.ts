import { settings, type Role } from '../src/shared/config.js'

const role = process.env.SERVICE as Role
const url = 'http://127.0.0.1:' + settings().port(role) + (role === 'gateway' ? '/ready' : '/health')
const check = await fetch(url, { signal: AbortSignal.timeout(2500) })
if (!check.ok) process.exitCode = 1
