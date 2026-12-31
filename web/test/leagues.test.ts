import { describe, expect, it } from 'vitest'
import { rankingUrl, topOfLeague, type PvpData } from '../src/lib/leagues'
import type { Snapshot, SnapshotPokemon } from '../src/lib/tiers'

const GREAT = 'Great League: Mega Edition'
const mon = (slug: string, name: string, mode: string, rank: number): SnapshotPokemon => ({
  slug, name, group: 'normal', dex: parseInt(slug, 10), url: '', rankings: [{ mode, tier: 'A', rank }], unranked_modes: [],
})
const snap: Snapshot = {
  source: '',
  scraped_at: '',
  evolutions: [],
  per_pokemon: [mon('195', 'Quagsire', GREAT, 2), mon('302-Mega', 'Mega Sableye', GREAT, 1), mon('1', 'Bulbasaur', GREAT, 900), mon('4', 'Charmander', 'Little Cup', 1)],
}
const pvp: PvpData = {
  moves: { CLAW: ['Shadow Claw', 'ghost'], FOUL: ['Foul Play', 'dark'] },
  leagues: { [GREAT]: { '302-Mega': ['CLAW', 'FOUL*'] } },
}

describe('PvP rankings', () => {
  it("lists the league's top Pokémon in rank order, with PvPoke's moveset where there is one", () => {
    const rows = topOfLeague(snap, pvp, 'great')
    expect(rows.map((r) => r.name)).toEqual(['Mega Sableye', 'Quagsire'])
    expect(rows[0]).toMatchObject({
      moves: [{ name: 'Shadow Claw', type: 'ghost', legacy: false }, { name: 'Foul Play', type: 'dark', legacy: true }],
    })
    expect(rows[1]).toMatchObject({ moves: [] })
  })
  it('always lists the Pokémon that was linked to, and works without the moveset data', () => {
    expect(topOfLeague(snap, null, 'great', '1').map((r) => r.rank)).toEqual([1, 2, 900])
  })
  it('links a ranking to its page', () => {
    expect(rankingUrl(GREAT, '195')).toBe('?league=great&at=195')
    expect(rankingUrl('Fire-type', '6-Shadow')).toBe('?type=fire&at=6-Shadow')
    expect(rankingUrl('Little Cup', '4')).toBeUndefined()
    expect(rankingUrl('Fire-type Max Attacker', '6-Dynamax')).toBe('?max=fire&at=6-Dynamax')
  })
})
