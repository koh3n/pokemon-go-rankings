// The PvP rankings pages: PvPoke's top Pokémon in each main league, with the recommended moveset.
import { typeOfMode, typeUrl } from './attackers'
import { maxUrl, typeOfMaxMode } from './maxattackers'
import type { Snapshot } from './tiers'

export const LEAGUE_TOP = 100

// PvPoke's Mega Edition rankings: the only version of these leagues the site shows (HIDDEN in src/pvpoke_tiers.py)
export const LEAGUE_PAGES = {
  great: { label: 'Great League', mode: 'Great League: Mega Edition', limit: '1,500 CP or less' },
  ultra: { label: 'Ultra League', mode: 'Ultra League: Mega Edition', limit: '2,500 CP or less' },
  master: { label: 'Master League', mode: 'Master League: Mega Edition', limit: 'No CP limit' },
} as const
export type League = keyof typeof LEAGUE_PAGES
export const LEAGUE_KEYS = Object.keys(LEAGUE_PAGES) as League[]

/** data/pvp_movesets.json, written by src/pvpoke_movesets.py. */
export interface PvpData {
  moves: Record<string, [name: string, type: string]>
  leagues: Record<string, Record<string, string[]>> // mode -> slug; "*" after a move marks a legacy one
}

export interface PvpMove {
  name: string
  type: string
  legacy: boolean
}

export interface LeagueRow {
  slug: string
  name: string
  tier: string
  rank: number
  moves: PvpMove[] // the fast move, then the charged moves; empty when unknown
}

/** Address of a league's page, optionally at one Pokémon's row. */
export const leagueUrl = (league: League, slug?: string) => `?${new URLSearchParams(slug ? { league, at: slug } : { league })}`

/** Address of the page that has a mode's ranking (a raid or Max Battle type, or a main league), at the Pokémon's row. */
export function rankingUrl(mode: string, slug: string): string | undefined {
  const type = typeOfMode(mode)
  if (type) return typeUrl(type, slug)
  const max = typeOfMaxMode(mode)
  if (max) return maxUrl(max, slug)
  const league = LEAGUE_KEYS.find((l) => LEAGUE_PAGES[l].mode === mode)
  return league && leagueUrl(league, slug)
}

/** The league's top Pokémon, best first. `focus` is a slug that is listed whatever its rank. */
export function topOfLeague(snap: Snapshot, pvp: PvpData | null, league: League, focus?: string): LeagueRow[] {
  const { mode } = LEAGUE_PAGES[league]
  const rows: LeagueRow[] = []
  for (const p of snap.per_pokemon) {
    const r = p.rankings.find((x) => x.mode === mode)
    if (!r || r.rank == null || (r.rank > LEAGUE_TOP && p.slug !== focus)) continue
    const ids = pvp?.leagues[mode]?.[p.slug] ?? []
    const moves = ids.flatMap((id) => {
      const move = pvp?.moves[id.replace('*', '')]
      return move ? [{ name: move[0], type: move[1], legacy: id.endsWith('*') }] : []
    })
    rows.push({ slug: p.slug, name: p.name, tier: r.tier, rank: r.rank, moves })
  }
  return rows.sort((a, b) => a.rank - b.rank)
}
