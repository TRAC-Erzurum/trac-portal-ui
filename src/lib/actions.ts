/** Sheet footer order: destructive actions sit left of the others. */
export function destructiveFirst<T extends { destructive?: boolean }>(actions: T[]): T[] {
  return [...actions].sort((a, b) => Number(!!b.destructive) - Number(!!a.destructive))
}
