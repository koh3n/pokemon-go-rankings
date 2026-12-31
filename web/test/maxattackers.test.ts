import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { maxAttackers, maxMove, typeOfMaxMode } from '../src/lib/maxattackers'
import type { MovesetData } from '../src/lib/movesets'
import type { Snapshot, SnapshotPokemon } from '../src/lib/tiers'

const movesets = JSON.parse(readFileSync(new URL('data/movesets.json', import.meta.url), 'utf8')) as MovesetData
const mon = (slug: string, name: string, mode: string, rank: number): SnapshotPokemon => ({
  slug, name, group: 'dynamax', dex: parseInt(slug, 10), url: '', rankings: [{ mode, tier: 'A', rank }], unranked_modes: [],
})
const snap: Snapshot = {
  source: '',
  scraped_at: '',
  evolutions: [],
  per_pokemon: [
    mon('6-Dynamax', 'Dynamax Charizard', 'Fire-type Max Attacker', 2),
    mon('6-Gigantamax', 'Gigantamax Charizard', 'Fire-type Max Attacker', 1),
    mon('6', 'Charizard', 'Fire-type', 1),
  ],
}

describe('top Max Battle attackers by type', () => {
  it('only reads the Max Battle lists', () => {
    expect(typeOfMaxMode('Fire-type Max Attacker')).toBe('fire')
    expect(typeOfMaxMode('Fire-type')).toBeUndefined()
    expect(maxAttackers(snap, movesets, 'fire').map((r) => r.name)).toEqual(['Gigantamax Charizard', 'Dynamax Charizard'])
    expect(maxAttackers(snap, null, 'fire').map((r) => r.move?.name)).toEqual(['G-Max Wildfire', undefined])
  })
  it("takes a Dynamax Pokémon's Max Move from its fast moves of the type", () => {
    const fire = maxMove(movesets, '6-Dynamax', 'fire')!
    expect(fire.name).toBe('Max Flare')
    expect(fire.from.map((m) => m.name).sort()).toEqual(['Ember', 'Fire Spin'])
    expect(maxMove(movesets, '6-Dynamax', 'water')).toBeNull()
    expect(maxMove(movesets, '28-Dynamax_Alola', 'ice')!.from.map((m) => m.name)).toEqual(['Powder Snow'])
  })
  it('gives the Pokémon with a Max Move of their own that one', () => {
    expect(maxMove(movesets, '892-Gigantamax_Rapid_Strike', 'water')).toEqual({ name: 'G-Max Rapid Flow', from: [] })
    expect(maxMove(movesets, '888-Crowned_Sword', 'steel')).toEqual({ name: 'Behemoth Blade', from: [] })
  })
})
