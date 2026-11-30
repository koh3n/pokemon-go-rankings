import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { IvRanker, type IvData } from '../src/lib/ivrank'
import { runSearch } from '../src/lib/search'
import type { Snapshot } from '../src/lib/tiers'

const root = new URL('../../', import.meta.url)
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'))
const snap = read('web/test/data/all_rankings.json') as Snapshot
const ranker = new IvRanker(read('web/test/data/iv_data.json') as IvData)
const fx = read('web/test/fixtures.json')

describe('search matches Python', () => {
  for (const s of fx.searches) {
    it(`${s.q}${s.ivs ? ' with IVs' : ''}`, () => {
      const run = () => runSearch(snap, ranker, s.q, 'all', s.ivs, 50)
      if (s.error) {
        expect(run).toThrow()
        try {
          run()
        } catch (e) {
          expect((e as Error).message).toBe(s.error)
        }
      } else {
        // the list of tier names is metadata that grows when GO Hub adds a tier (SS), so it isn't compared
        const strip = (r: Record<string, unknown>) => ({ ...r, tier_order_best_to_worst: undefined })
        // raid (PvE) IV ranks are web-only, so they are dropped before comparing
        const got = JSON.parse(JSON.stringify(run()))
        for (const m of got.iv ?? []) delete m.raid
        for (const rows of Object.values(got.rankings) as { mode: string; iv?: unknown }[][])
          for (const r of rows) if (/^(Raid Attacker|\w+-type( Max Attacker)?)$/.test(r.mode)) delete r.iv
        expect(strip(got)).toEqual(strip(s.result))
      }
    })
  }
})

describe('raid IV ranks in search results', () => {
  const res = runSearch(snap, ranker, 'Venusaur', 'all', [15, 15, 15], 50)
  it('are on every stage of the line', () => {
    for (const m of res.iv!) expect(m.raid.rank).toBe(1)
  })
  it('fill the IV column of raid type lists', () => {
    const row = res.rankings.normal.find((r) => r.mode === 'Grass-type' && r.pokemon === 'Venusaur')!
    expect(row.iv).toMatchObject({ rank: 1, percent: 100 })
  })
})

describe('IV ranks for Mega and Dynamax forms', () => {
  // the app's real data: the frozen test copies have no Mega base stats
  const live = new IvRanker(read('data/cache/iv_data.json') as IvData)
  const res = runSearch(read('data/all_rankings.json') as Snapshot, live, 'Sableye', 'all', [15, 15, 15], 50)

  it('uses the Mega form\'s own base stats', () => {
    expect(live.findForm('Mega Sableye')).toMatchObject({ atk: 151, def: 216, sta: 137 })
    expect(live.findForm('Mega Charizard X')!.id).not.toBe(live.findForm('Mega Charizard Y')!.id)
    expect(live.findForm('Mega Nothing')).toBeNull()
  })
  it('gives Dynamax and Gigantamax the normal form\'s stats', () => {
    expect(live.findForm('Dynamax Sableye')).toBe(live.findExact('Sableye'))
    expect(live.findForm('Gigantamax Venusaur')).toBe(live.findExact('Venusaur'))
  })
  it('fills the IV column of their rankings', () => {
    for (const group of ['mega', 'dynamax']) {
      expect(res.rankings[group].length).toBeGreaterThan(0)
      for (const r of res.rankings[group]) expect(r.iv, `${r.pokemon} ${r.mode}`).toBeDefined()
    }
  })
})
