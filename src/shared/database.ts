import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Config, Role } from './config.js'

export function database(config: Config, role: Role) {
  mkdirSync(config.databaseDir, { recursive: true })
  const db = new DatabaseSync(join(config.databaseDir, role + '.sqlite'))
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL;')
  return db
}

export function transaction(db: DatabaseSync, write: () => void) {
  db.exec('BEGIN IMMEDIATE')
  try {
    write()
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
