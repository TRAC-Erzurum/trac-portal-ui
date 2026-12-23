/** Fold Turkish text for case- and diacritic-insensitive palette matching. */
export function foldPaletteText(value: string): string {
  return value
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/** Prefix matches come before substring matches; original order breaks ties. */
export function rankPaletteMatches<T>(items: T[], query: string, getLabel: (item: T) => string): T[] {
  const foldedQuery = foldPaletteText(query.trim())
  if (!foldedQuery) return items

  return items
    .map((item, index) => {
      const label = foldPaletteText(getLabel(item))
      return { item, index, rank: label.startsWith(foldedQuery) ? 0 : label.includes(foldedQuery) ? 1 : 2 }
    })
    .filter(({ rank }) => rank < 2)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ item }) => item)
}
