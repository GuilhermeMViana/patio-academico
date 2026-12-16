import type { DomainEvent, Entity, Input, Resource } from '../shared/contracts.js'

export interface Repository<R extends Resource> {
  all(): Entity<R>[]
  find(id: string): Entity<R> | undefined
  commit(record: Entity<R> | undefined, event: DomainEvent): void
}
export interface Directory {
  list<K extends Resource>(resource: K): Promise<Entity<K>[]>
  require<K extends Resource>(resource: K, id: string): Promise<Entity<K>>
}
export interface Rules<R extends Resource> {
  reference(value: Input<R>): string
  validate(value: Input<R>, others: Entity<R>[], directory: Directory, before?: Entity<R>): Promise<void>
  beforeDelete?(before: Entity<R>, directory: Directory): Promise<void>
}
