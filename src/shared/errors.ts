export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function conflict(condition: boolean, message: string): asserts condition is false {
  if (condition) throw new Problem(409, message)
}
