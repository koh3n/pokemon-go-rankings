// Regional forms: which region a Pokémon belongs to. Also the PokeAPI sprite of every form that has its own.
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

// Megas and Primals the same way: first sprite id, then the Pokédex numbers (with X, Y or Z where there are several)
const megaRuns: [number, string][] = [
  [10033, '3 6X 6Y 9 65 94 115 127 130 142 150X 150Y 181 212 214 229 248 257 282 303 306 308 310 354 359 445 448 460'],
  [10062, '380 381 260 254 302 334 475 531 319 80 208 18 362 719 376 382 383 384'],
  [10087, '323 428 373 15'],
  [10278, '36 71 121 149 154 160 227 478 500 530 545 560 604 609 652 655 658 668 670 687 689 691 701 718 780 870 26X 26Y 358 359Z 398 445Z 448Z 485 491 623 678 740 768 801'],
  [10319, '807 952 970'],
  [10325, '998'],
]
const MEGA_IDS = new Map(megaRuns.flatMap(([first, keys]) => keys.split(' ').map((key, i) => [key, first + i] as const)))

/** Sprite id of a Mega or Primal, from its slug ("6-Mega_X") or name ("Mega Charizard X"); undefined for other forms. */
function megaSpriteId(dex: number, form: string): number | undefined {
  const words = form.toLowerCase().split(/[^a-z0-9]+/)
  if (!words.includes('mega') && !words.includes('primal')) return undefined
  if (dex === 801 && words.includes('original')) return 10318
  if (dex === 978) return words.includes('droopy') ? 10323 : words.includes('stretchy') ? 10324 : 10322
  const variant = words.find((w) => /^[xyz]$/.test(w))?.toUpperCase() ?? ''
  return MEGA_IDS.get(`${dex}${variant}`)
}

// Gigantamax forms, in PokeAPI's order
const GMAX_DEX = '3 6 9 12 25 52 68 94 99 131 133 143 569 809 812 815 818 823 826 834 839 841 842 844 849 851 858 861 869 879 884 892'
const GMAX_IDS = new Map(GMAX_DEX.split(' ').map((dex, i) => [Number(dex), 10195 + i] as const))

/** Sprite id for a Pokédex number and the form's slug or name. Forms without art of their own use the Pokédex number. */
export function spriteId(dex: number, form: string): number {
  const mega = megaSpriteId(dex, form)
  if (mega) return mega
  if (/gigantamax/i.test(form)) return dex === 892 && /rapid/i.test(form) ? 10227 : (GMAX_IDS.get(dex) ?? dex)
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
