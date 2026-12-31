import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { boostedForm, topAttackers, typeOfMode } from '../src/lib/attackers'
import type { MovesetData } from '../src/lib/movesets'
import type { Snapshot, SnapshotPokemon } from '../src/lib/tiers'

const movesets = JSON.parse(readFileSync(new URL('data/movesets.json', import.meta.url), 'utf8')) as MovesetData

// the pinned snapshot is older than the per-type lists, so this is a small one of its own
const mon = (slug: string, name: string, mode: string, rank: number | null): SnapshotPokemon => ({
  slug, name, group: 'normal', dex: parseInt(slug, 10), url: '', rankings: [{ mode, tier: 'A', rank }], unranked_modes: [],
})
const snap: Snapshot = {
  source: '',
  scraped_at: '',
  evolutions: [],
  per_pokemon: [
    mon('94', 'Gengar', 'Ghost-type', 3),
    mon('486', 'Regigigas', 'Ghost-type', 2), // its best moveset is Normal-type
    mon('609', 'Chandelure', 'Ghost-type', 1),
    mon('0', 'No moveset data', 'Ghost-type', 4),
    mon('93', 'Haunter', 'Ghost-type', 51),
    mon('92', 'Gastly', 'Ghost-type', null),
    mon('150', 'Mewtwo', 'Ghost-type Max Attacker', 1),
    mon('6', 'Charizard', 'Fire-type', 1),
  ],
}

describe('top raid attackers by type', () => {
  it('only reads the raid lists', () => {
    expect(typeOfMode('Fire-type')).toBe('fire')
    expect(typeOfMode('Fire-type Max Attacker')).toBeUndefined()
    expect(typeOfMode('Raid Attacker')).toBeUndefined()
  })
  it("lists the type's top 50 in rank order, without those that have no move of the type in their best moveset", () => {
    const { rows, skipped } = topAttackers(snap, movesets, 'ghost')
    expect(rows.map((r) => r.name)).toEqual(['Chandelure', 'Gengar', 'No moveset data'])
    expect(skipped.map((r) => r.name)).toEqual(['Regigigas'])
    expect([rows[1].moves!.fastType, rows[1].moves!.chargedType]).toContain('ghost')
    expect(rows[2].moves).toBeNull()
  })
  it('tells Megas and Shadows apart from other forms', () => {
    for (const s of ['6-Mega_Y', '655-Mega', '382-Primal']) expect(boostedForm(s)).toBe('mega')
    for (const s of ['6-Shadow', '38-Alola_Shadow', '555-Standard_Shadow']) expect(boostedForm(s)).toBe('shadow')
    for (const s of ['6', '802', '898-Shadow_Rider', '888-Crowned_Sword', '890']) expect(boostedForm(s)).toBeNull()
  })
  it('tells Dynamax and Gigantamax apart', () => {
    expect(boostedForm('28-Dynamax_Alola')).toBe('dynamax')
    expect(boostedForm('6-Gigantamax')).toBe('gigantamax')
  })
  it('always lists the Pokémon that was linked to, in its place', () => {
    const names = (slug: string) => topAttackers(snap, movesets, 'ghost', slug).rows.map((r) => r.name)
    expect(names('93')).toEqual(['Chandelure', 'Gengar', 'No moveset data', 'Haunter'])
    expect(names('486')).toEqual(['Chandelure', 'Regigigas', 'Gengar', 'No moveset data'])
  })
  it('still lists everyone when the moveset data is missing', () => {
    const { rows, skipped } = topAttackers(snap, null, 'ghost')
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4])
    expect(skipped).toEqual([])
  })
})
