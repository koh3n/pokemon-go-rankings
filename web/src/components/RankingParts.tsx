// What the raid and PvP ranking pages have in common.
import { useEffect, useRef } from 'react'
import { BOOSTED, type Boosted } from '../lib/attackers'
import { inApp } from '../lib/links'
import { Sprite } from './Sprite'

/** Checkboxes that leave Megas or Shadows out of the list. */
export function FormFilter({ hidden, onHidden }: { hidden: ReadonlySet<Boosted>; onHidden: (hidden: Set<Boosted>) => void }) {
  return (
    <div className="forms">
      <span>Include:</span>
      {(Object.keys(BOOSTED) as Boosted[]).map((form) => (
        <label key={form}>
          <input
            type="checkbox"
            checked={!hidden.has(form)}
            onChange={(e) => {
              const next = new Set(hidden)
              if (e.target.checked) next.delete(form)
              else next.add(form)
              onHidden(next)
            }}
          />{' '}
          {BOOSTED[form]}
        </label>
      ))}
    </div>
  )
}

/** The rank, Pokémon and tier cells of a row, followed by the page's own cells. */
export function RankRow({
  row,
  number,
  rankTitle,
  focused,
  onPokemon,
  children,
}: {
  row: { slug: string; name: string; tier: string }
  number: number
  rankTitle?: string
  focused: boolean // the ranking that was linked to: scrolled to and highlighted
  onPokemon: (slug: string, name: string) => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'center' })
  }, [focused])
  return (
    <tr ref={ref} className={focused ? 'focused' : undefined}>
      <td className="rank" title={rankTitle}>
        #{number}
      </td>
      <td>
        <span className="who name">
          <Sprite dex={row.slug} />
          <a href={`?${new URLSearchParams({ q: row.name })}`} onClick={inApp(() => onPokemon(row.slug, row.name))}>
            {row.name}
          </a>
        </span>
      </td>
      <td>
        <span className={`badge tier-${row.tier[0].toLowerCase()}`}>{row.tier}</span>
      </td>
      {children}
    </tr>
  )
}
