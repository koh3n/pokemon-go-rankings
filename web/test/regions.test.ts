import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { byRegion, lineRegions, rankingsByRegion, regionOf, spriteId } from '../src/lib/regions'
import { buildFromSnapshot, FORM_GROUPS, type Snapshot } from '../src/lib/tiers'

const snap = JSON.parse(readFileSync(new URL('./data/all_rankings.json', import.meta.url), 'utf8')) as Snapshot

describe('regional sprites', () => {
  it('has separate art for every regional form, from its slug and from its name', () => {
    const forms = snap.per_pokemon.filter((p) => p.group === 'regional' || p.group === 'regional-shadow')
    expect(forms.length).toBeGreaterThan(50)
    for (const p of forms) {
      expect(spriteId(p.dex, p.slug), p.slug).toBeGreaterThan(10000)
      expect(spriteId(p.dex, p.name), p.name).toBe(spriteId(p.dex, p.slug))
    }
    const plain = forms.filter((p) => p.group === 'regional').map((p) => spriteId(p.dex, p.slug))
    expect(new Set(plain).size).toBe(plain.length)
  })

  it('picks the right ids', () => {
    expect(spriteId(38, '38')).toBe(38)
    expect(spriteId(38, '38-Alola_Shadow')).toBe(10104)
    expect(spriteId(105, '105-Alola')).toBe(10115)
    expect(spriteId(555, '555-Galarian_Standard')).toBe(10177)
    expect(spriteId(724, '724-Hisuian')).toBe(10244)
    expect(spriteId(6, '6-Dynamax')).toBe(6)
    expect(spriteId(6, 'Gigantamax Charizard')).toBe(10196)
    expect(spriteId(884, '884-Gigantamax')).toBe(10225)
    expect(spriteId(892, '892-Gigantamax_Single_Strike')).toBe(10226)
    expect(spriteId(892, '892-Gigantamax_Rapid_Strike')).toBe(10227)
  })
})

describe('Mega and Primal sprites', () => {
  it('has separate art for every one, from its slug and from its name', () => {
    const forms = snap.per_pokemon.filter((p) => p.group === 'mega' || p.group === 'primal')
    expect(forms.length).toBeGreaterThan(50)
    for (const p of forms) {
      expect(spriteId(p.dex, p.slug), p.slug).toBeGreaterThan(10000)
      expect(spriteId(p.dex, p.name), p.name).toBe(spriteId(p.dex, p.slug))
    }
    expect(new Set(forms.map((p) => spriteId(p.dex, p.slug))).size).toBe(forms.length)
  })
  it('picks the right ids', () => {
    expect(spriteId(6, '6-Mega_X')).toBe(10034)
    expect(spriteId(6, 'Charizard (Mega Y)')).toBe(10035)
    expect(spriteId(445, '445-Mega_Z')).toBe(10309)
    expect(spriteId(382, '382-Primal')).toBe(10077)
    expect(spriteId(655, '655-Mega')).toBe(10293)
    expect(spriteId(154, '154-Shadow')).toBe(154) // Meganium isn't a Mega
  })
})

describe('rankings by region, then form', () => {
  const search = (q: string) => buildFromSnapshot(snap, q, new Set(FORM_GROUPS))
  const slugs = (q: string, region: string, form: string) => [
    ...new Set(rankingsByRegion(search(q)).find((r) => r.region === region)?.forms.get(form)?.rows.map((r) => r.slug)),
  ].sort()

  it('has the same forms inside each region', () => {
    expect(rankingsByRegion(search('ninetales')).map((r) => r.region)).toEqual(['Original', 'Alolan'])
    expect(slugs('ninetales', 'Original', 'shadow').every((s) => /^\d+-Shadow$/.test(s))).toBe(true)
    expect(slugs('ninetales', 'Alolan', 'normal')).toEqual(['38-Alola']) // Vulpix has no rankings in the test data
    expect(slugs('ninetales', 'Alolan', 'shadow').every((s) => /Alola_Shadow$/.test(s))).toBe(true)
  })

  it('puts Perrserker with Galarian Meowth', () => {
    expect(slugs('meowth', 'Galarian', 'normal')).toContain('863')
    expect(slugs('meowth', 'Original', 'normal')).not.toContain('863')
  })

  it('loses no rankings, for every Pokémon with a regional form', () => {
    const dexes = new Set(snap.per_pokemon.filter((p) => p.group === 'regional').map((p) => p.dex))
    const count = (rows: Record<string, unknown[]>) => Object.values(rows).reduce((n, r) => n + r.length, 0)
    for (const dex of dexes) {
      const slug = snap.per_pokemon.find((p) => p.dex === dex)!.slug
      const result = search(slug)
      const split = rankingsByRegion(result).flatMap((r) => [...r.forms.values()].map((f) => f.rows.length))
      expect(split.reduce((a, b) => a + b, 0), slug).toBe(count(result.rankings))
    }
  })
})

describe('splitting a line by region', () => {
  it('keeps evolutions of a regional form with that form', () => {
    const regions = lineRegions(buildFromSnapshot(snap, 'meowth', new Set(FORM_GROUPS)).evolution_tree)
    expect(regions.get('Perrserker')).toBe('Galarian')
    expect(regions.get('Alolan Persian')).toBe('Alolan')
    expect(regions.get('Persian')).toBeUndefined()
  })

  it('puts the original forms first', () => {
    expect(byRegion(['Alolan Vulpix', 'Vulpix', 'Alolan Ninetales', 'Ninetales'], regionOf)).toEqual([
      ['Original', ['Vulpix', 'Ninetales']],
      ['Alolan', ['Alolan Vulpix', 'Alolan Ninetales']],
    ])
  })
})
