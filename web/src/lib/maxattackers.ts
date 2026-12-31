// The Max Battle page of each type: GO Hub's "Max Attacker" list with the Max Move each Pokémon uses.
import type { MovesetData } from './movesets'
import { splitSlug, type Snapshot } from './tiers'

/** The type of a Max Battle list's mode ("Rock-type Max Attacker" -> rock), or undefined for any other mode. */
export const typeOfMaxMode = (mode: string): string | undefined => /^(\w+)-type Max Attacker$/i.exec(mode)?.[1].toLowerCase()

/** Address of a type's Max Battle page, optionally at one Pokémon's row. */
export const maxUrl = (type: string, slug?: string) => `?${new URLSearchParams(slug ? { max: type, at: slug } : { max: type })}`

// a Dynamax Pokémon's Max Move has the type of its fast move
const MAX_MOVES: Record<string, string> = {
  normal: 'Max Strike', fire: 'Max Flare', water: 'Max Geyser', electric: 'Max Lightning', grass: 'Max Overgrowth', ice: 'Max Hailstorm',
  fighting: 'Max Knuckle', poison: 'Max Ooze', ground: 'Max Quake', flying: 'Max Airstream', psychic: 'Max Mindstorm', bug: 'Max Flutterby',
  rock: 'Max Rockfall', ghost: 'Max Phantasm', dragon: 'Max Wyrmwind', dark: 'Max Darkness', steel: 'Max Steelspike', fairy: 'Max Starfall',
}

// these always use the same one, whatever their fast move is
const G_MAX_MOVES: Record<string, string> = {
  3: 'Vine Lash', 6: 'Wildfire', 9: 'Cannonade', 12: 'Befuddle', 52: 'Gold Rush', 68: 'Chi Strike', 94: 'Terror', 99: 'Foam Burst',
  131: 'Resonance', 133: 'Cuddle', 143: 'Replenish', 569: 'Malodor', 809: 'Meltdown', 812: 'Drum Solo', 815: 'Fireball', 818: 'Hydrosnipe',
  823: 'Wind Rage', 826: 'Gravitas', 834: 'Stonesurge', 839: 'Volcalith', 841: 'Tartness', 842: 'Sweetness', 844: 'Sandblast',
  849: 'Stun Shock', 851: 'Centiferno', 858: 'Smite', 861: 'Snooze', 869: 'Finale', 879: 'Steelsurge', 884: 'Depletion',
}
const OWN_MOVES: Record<string, string> = {
  '888-Crowned_Sword': 'Behemoth Blade',
  '889-Crowned_Shield': 'Behemoth Bash',
  '890': 'Dynamax Cannon',
  '892-Gigantamax_Rapid_Strike': 'G-Max Rapid Flow',
  '892-Gigantamax_Single_Strike': 'G-Max One Blow',
}

export interface MaxMove {
  name: string
  from: { name: string; legacy: boolean }[] // the fast moves that give it; empty when any does
}

/** The Max Move `slug` hits with in the `type` list; null when it isn't known. */
export function maxMove(movesets: MovesetData | null, slug: string, type: string): MaxMove | null {
  const [dex, tag] = splitSlug(slug)
  if (OWN_MOVES[slug]) return { name: OWN_MOVES[slug], from: [] }
  if (/^gigantamax/i.test(tag ?? '')) return G_MAX_MOVES[dex!] ? { name: `G-Max ${G_MAX_MOVES[dex!]}`, from: [] } : null
  // the moves are listed under the Pokémon's usual form: 28-Dynamax_Alola -> 28-Alola
  const entry = movesets?.pokemon[slug.replace(/-dynamax(_|$)/i, (_, more) => (more ? '-' : ''))]
  const from = (entry?.m ?? []).flatMap(([id, legacy]) => {
    const move = movesets!.moves[String(id)]
    return move?.[5] === 1 && move[1] === type ? [{ name: move[0], legacy: legacy === 1 }] : []
  })
  return from.length ? { name: MAX_MOVES[type], from } : null
}

export interface MaxAttacker {
  slug: string
  name: string
  tier: string
  rank: number
  move: MaxMove | null
}

/** GO Hub's Max Battle attackers of `type`, best first. The lists are short, so all of it is shown. */
export function maxAttackers(snap: Snapshot, movesets: MovesetData | null, type: string): MaxAttacker[] {
  const rows: MaxAttacker[] = []
  for (const p of snap.per_pokemon) {
    const r = p.rankings.find((x) => typeOfMaxMode(x.mode) === type)
    if (r?.rank != null) rows.push({ slug: p.slug, name: p.name, tier: r.tier, rank: r.rank, move: maxMove(movesets, p.slug, type) })
  }
  return rows.sort((a, b) => a.rank - b.rank)
}
