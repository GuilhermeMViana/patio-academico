// A fila é local ao processo. Cada instância possui seu próprio arquivo SQLite.
export function serial() {
  let last = Promise.resolve()
  return <T>(operation: () => Promise<T>) => {
    const result = last.then(operation)
    last = result.then(
      () => {},
      () => {},
    )
    return result
  }
}
