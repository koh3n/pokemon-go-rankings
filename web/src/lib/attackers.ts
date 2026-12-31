// The "top raid attackers" page of each type: GO Hub's per-type list with the best moveset for each Pokémon.
import { hasTierView, tierView, type MovesetData, type Pick } from './movesets'
import { splitSlug, type Snapshot } from './tiers'

export const TOP = 50 // the snapshot only keeps a type's off-type attackers down to this rank, so the list has gaps below it

/** The type of a raid list's mode ("Rock-type" -> rock), or undefined for any other mode, Max Attacker lists included. */
export const typeOfMode = (mode: string): string | undefined => /^(\w+)-type$/i.exec(mode)?.[1].toLowerCase()

/** The forms the ranking pages can leave out. */
export const BOOSTED = { mega: 'Mega / Primal', shadow: 'Shadow', dynamax: 'Dynamax', gigantamax: 'Gigantamax' } as const
export type Boosted = keyof typeof BOOSTED
/** The forms to filter in raids and PvP. */
export const RAID_FORMS: Boosted[] = ['mega', 'shadow']

/** Which of those forms a slug is: a Mega (or Primal), a Shadow, a Dynamax or a Gigantamax. The snapshot's groups don't say: "555-Standard_Shadow" is in "other". */
export function boostedForm(slug: string): Boosted | null {
  const tag = splitSlug(slug)[1]?.toLowerCase() ?? ''
  if (/^(mega|primal)(_|$)/.test(tag)) return 'mega'
  const max = /^(dynamax|gigantamax)(_|$)/.exec(tag)
  if (max) return max[1] as Boosted
  return /(^|_)shadow(_|$)/.test(tag) && tag !== 'shadow_rider' ? 'shadow' : null // Calyrex's Shadow Rider isn't a Shadow
}

/** Whether a Pokémon stays in a list that leaves out the `hidden` forms. */
export function isVisible(slug: string, hidden: ReadonlySet<Boosted>): boolean {
  const form = boostedForm(slug)
  return !form || !hidden.has(form)
}

/** Address of a type's page, optionally at one Pokémon's row. */
export const typeUrl = (type: string, slug?: string) => `?${new URLSearchParams(slug ? { type, at: slug } : { type })}`

export interface Attacker {
  slug: string
  name: string
  tier: string
  rank: number
  moves: Pick | null // best moveset against a boss weak to the type; null when it can't be calculated
}

/**
 * GO Hub's top attackers of `type`, best first. The list ranks by total damage against a boss weak to the type, so
 * it also has Pokémon whose best moveset has no move of that type (Regigigas is #2 for Bug); those are in `skipped`.
 * `focus` is a slug that is listed whatever its rank and moves, so that a link to its ranking always has a row to show.
 */
export function topAttackers(snap: Snapshot, movesets: MovesetData | null, type: string, focus?: string): { rows: Attacker[]; skipped: Attacker[] } {
  const rows: Attacker[] = []
  const skipped: Attacker[] = []
  for (const p of snap.per_pokemon) {
    const r = p.rankings.find((x) => typeOfMode(x.mode) === type)
    if (!r || r.rank == null || (r.rank > TOP && p.slug !== focus)) continue
    const moves = movesets && hasTierView(movesets, p.slug) ? (tierView(movesets, p.slug, type)[1].picks[0] ?? null) : null
    const usesType = !moves || moves.fastType === type || moves.chargedType === type
    ;(usesType || p.slug === focus ? rows : skipped).push({ slug: p.slug, name: p.name, tier: r.tier, rank: r.rank, moves })
  }
  const byRank = (a: Attacker, b: Attacker) => a.rank - b.rank
  return { rows: rows.sort(byRank), skipped: skipped.sort(byRank) }
}
