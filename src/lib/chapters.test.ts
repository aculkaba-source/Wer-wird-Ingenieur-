import { describe, expect, it } from 'vitest'
import { chaptersFromSearch, chaptersToSearch } from './chapters.ts'

describe('chapter selection in the URL', () => {
  const known = ['Mechanik', 'Werkstoffe & Co', 'Thermo']

  it('round-trips chapter names with special characters', () => {
    const search = chaptersToSearch(['Werkstoffe & Co', 'Thermo'])
    expect(chaptersFromSearch(new URLSearchParams(search), known)).toEqual(['Werkstoffe & Co', 'Thermo'])
  })

  it('treats no selection and full selection as "all"', () => {
    expect(chaptersToSearch([])).toBe('')
    expect(chaptersFromSearch(new URLSearchParams(''), known)).toEqual([])
    expect(chaptersFromSearch(new URLSearchParams(chaptersToSearch(known)), known)).toEqual([])
  })

  it('ignores unknown chapters', () => {
    expect(chaptersFromSearch(new URLSearchParams('?k=Gibtsnicht&k=Thermo'), known)).toEqual(['Thermo'])
  })
})
