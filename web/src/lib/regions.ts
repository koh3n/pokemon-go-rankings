// Regional forms: which region a Pokémon belongs to and the PokeAPI sprite that shows it.
import { byTier, splitSlug, type EvoNode, type RankRow, type SnapshotPokemon, type TierResult } from './tiers'

export const ORIGINAL = 'Original'
const REGIONS: [RegExp, string][] = [
  [/alola/i, 'Alolan'],
  [/galar/i, 'Galarian'],
  [/hisui/i, 'Hisuian'],
  [/paldea/i, 'Paldean'],
]

/** Region of a slug ("38-Alola_Shadow") or a name ("Shadow Alolan Ninetales"), or null for the original form. */
export const regionOf = (text: string): string | null => REGIONS.find(([re]) => re.test(text))?.[1] ?? null

// PokeAPI numbers each region's forms in Pokédex order: first sprite id, then the Pokédex numbers
const runs: [string, number, number[]][] = [
  ['Alolan', 10091, [19, 20]], // 10093 is Totem Raticate
  ['Alolan', 10100, [26, 27, 28, 37, 38, 50, 51, 52, 53, 74, 75, 76, 88, 89, 103, 105]],
  ['Galarian', 10161, [52, 77, 78, 79, 80, 83, 110, 122, 144, 145, 146, 199, 222, 263, 264, 554, 555]],
  ['Galarian', 10179, [562, 618]], // 10178 is Zen Mode Darmanitan
  ['Hisuian', 10229, [58, 59, 100, 101, 157, 211, 215, 503, 549, 570, 571, 628, 705, 706, 713, 724]],
  ['Paldean', 10253, [194]],
]
const SPRITE_IDS = new Map(runs.flatMap(([region, first, dexes]) => dexes.map((dex, i) => [`${region}|${dex}`, first + i] as const)))

/** Sprite id for a Pokédex number and the form's slug or name. Forms without art of their own use the Pokédex number. */
export function spriteId(dex: number, form: string): number {
  const region = regionOf(form)
  if (!region) return dex
  if (dex === 128) return /blaze/i.test(form) ? 10251 : /aqua/i.test(form) ? 10252 : 10250
  if (dex === 555 && /zen/i.test(form)) return 10178
  return SPRITE_IDS.get(`${region}|${dex}`) ?? dex
}

/** Region of every slug and name in the tree. Evolutions of a regional form count with it: Perrserker is Galarian. */
export function lineRegions(roots: EvoNode[]): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (nodes: EvoNode[], parent: string | null) => {
    for (const n of nodes) {
      const region = regionOf(n.slug) ?? parent
      if (region) out.set(n.slug, region).set(n.name, region)
      walk(n.evolves_to, region)
    }
  }
  walk(roots, null)
  return out
}

/** Split a list by region, the original forms first. */
export function byRegion<T>(items: T[], region: (item: T) => string | null | undefined): [string, T[]][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = region(item) ?? ORIGINAL
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups].sort(([a], [b]) => +(a !== ORIGINAL) - +(b !== ORIGINAL))
}

export interface FormRankings {
  rows: RankRow[] // best first
  pokemon: SnapshotPokemon[]
}
export interface RegionRankings {
  region: string
  slug: string // the Pokémon that stands for the region: the one searched for, if the region has it
  forms: Map<string, FormRankings> // "normal", "shadow", "mega"... within the region
}

/** Region of any form in the result, including forms of a regional evolution (Shadow Perrserker is Galarian). */
export function regionOfForm(slug: string, regions: Map<string, string>): string {
  return regionOf(slug) ?? regions.get(slug) ?? regions.get(String(splitSlug(slug)[0])) ?? ORIGINAL
}

/** The rankings split by region first and by form second, leaving out what has no rankings. Original comes first. */
export function rankingsByRegion(result: TierResult): RegionRankings[] {
  const regions = lineRegions(result.evolution_tree)
  const searched = splitSlug(result.resolved_slug)[0]
  // "regional" and "regional-shadow" are the normal and shadow forms of their region
  const formOf = (group: string) => (group === 'regional' ? 'normal' : group === 'regional-shadow' ? 'shadow' : group)
  return byRegion(result.per_pokemon, (p) => regionOfForm(p.slug, regions)).flatMap(([region, pokemon]) => {
    const forms = new Map<string, FormRankings>()
    for (const p of pokemon) {
      const form = formOf(p.group)
      const entry = forms.get(form) ?? forms.set(form, { rows: [], pokemon: [] }).get(form)!
      entry.pokemon.push(p)
      entry.rows.push(...(result.rankings[p.group] ?? []).filter((r) => r.slug === p.slug))
    }
    for (const [form, entry] of forms) {
      if (entry.rows.length) entry.rows.sort(byTier)
      else forms.delete(form)
    }
    if (!forms.size) return []
    return [{ region, slug: (pokemon.find((p) => p.dex === searched) ?? pokemon[0]).slug, forms }]
  })
}
