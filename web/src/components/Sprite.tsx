import { spriteId } from '../lib/regions'

// Sprites come from the PokeAPI sprite repo; regional forms have their own. They are lazy loaded and have
// fixed dimensions, so they never delay the search or shift the layout.
const SPRITE_URL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'

/** `form` is the slug or name that tells a regional form apart, when `dex` is only a number. */
export function Sprite({ dex, form = String(dex), big = false }: { dex: string | number; form?: string; big?: boolean }) {
  const n = parseInt(String(dex), 10)
  if (!n) return null
  const size = big ? 48 : 40
  return (
    <img
      key={form}
      className={`spr${big ? ' big' : ''}`}
      src={`${SPRITE_URL}${spriteId(n, form)}.png`}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      decoding="async"
      onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
    />
  )
}
