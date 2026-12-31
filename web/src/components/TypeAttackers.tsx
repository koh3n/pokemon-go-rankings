import { useMemo } from 'react'
import { RAID_FORMS, TOP, isVisible, topAttackers, typeUrl, type Boosted } from '../lib/attackers'
import { capitalize } from '../lib/format'
import { inApp } from '../lib/links'
import { maxUrl } from '../lib/maxattackers'
import { TYPES, type MovesetData } from '../lib/movesets'
import type { Snapshot } from '../lib/tiers'
import { Moves } from './MovesetSection'
import { FormFilter, RankRow, SuperEffective } from './RankingParts'
import { TypeIcon } from './TypeIcon'

/** Switches between a type's raid and Max Battle pages. */
export function BattleTabs({ type, max, onGo }: { type: string; max: boolean; onGo: (type: string, max: boolean) => void }) {
  return (
    <nav className="tabs" aria-label="Battle">
      {[false, true].map((m) => (
        <a key={String(m)} className="tab" href={(m ? maxUrl : typeUrl)(type)} aria-current={m === max ? 'page' : undefined} onClick={inApp(() => onGo(type, m))}>
          {m ? 'Max Battles' : 'Raids'}
        </a>
      ))}
    </nav>
  )
}

/** Links to the raid page (or, with `max`, the Max Battle page) of every type. */
export function TypeNav({ active, max = false, onType }: { active?: string; max?: boolean; onType: (type: string) => void }) {
  return (
    <nav className="types" aria-label={max ? 'Max Battle attackers by type' : 'Raid attackers by type'}>
      {TYPES.map((t) => (
        <a key={t} href={(max ? maxUrl : typeUrl)(t)} className="type-link" aria-current={t === active ? 'page' : undefined} onClick={inApp(() => onType(t))}>
          <TypeIcon type={t} />
          {capitalize(t)}
        </a>
      ))}
    </nav>
  )
}

export function TypeAttackers({
  type,
  focus,
  hidden,
  onHidden,
  snap,
  movesets,
  onPokemon,
}: {
  type: string
  focus?: string // slug of the Pokémon whose ranking was linked to
  hidden: ReadonlySet<Boosted> // forms left out of the list
  onHidden: (hidden: Set<Boosted>) => void
  snap: Snapshot
  movesets: MovesetData | null
  onPokemon: (slug: string, name: string) => void
}) {
  const top = useMemo(() => topAttackers(snap, movesets, type, focus), [snap, movesets, type, focus])
  const rows = top.rows.filter((r) => isVisible(r.slug, hidden))
  const skipped = top.skipped.filter((r) => isVisible(r.slug, hidden))
  const filtered = RAID_FORMS.some((f) => hidden.has(f))
  const label = capitalize(type)
  return (
    <div className="card attackers">
      <h2>Top {label}-type raid attackers</h2>
      <SuperEffective type={type} />
      <FormFilter hidden={hidden} onHidden={onHidden} />
      {rows.length === 0 ? (
        <div className="empty">No rankings to show.</div>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Pokémon</th>
                <th>Tier</th>
                {movesets && <th>Best moveset</th>}
                {movesets && <th>eDPS</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <RankRow
                  key={`${type}|${r.slug}`}
                  row={r}
                  // a linked Pokémon from below the top list keeps its own rank: the ones in between aren't shown
                  number={filtered && r.rank <= TOP ? i + 1 : r.rank}
                  rankTitle={filtered ? `GO Hub rank: #${r.rank}` : undefined}
                  focused={r.slug === focus}
                  onPokemon={onPokemon}
                >
                  {movesets && <td>{r.moves ? <Moves p={r.moves} /> : <span className="hint">Not available</span>}</td>}
                  {movesets && (
                    <td className="dps">
                      {r.moves && (
                        <>
                          <b>{r.moves.edps.toFixed(1)}</b> <small>{r.moves.dps.toFixed(1)} DPS</small>
                        </>
                      )}
                    </td>
                  )}
                </RankRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.some((r) => r.moves) && (
        <p className="hint">
          DPS is the site's estimate for the moveset shown against a boss weak to {label}. eDPS also counts the time lost when the Pokémon
          faints; GO Hub ranks by its own eDPS, so the order can differ a little from these numbers.
        </p>
      )}
      {filtered && <p className="hint">Numbered without the Pokémon you've hidden, so these differ from GO Hub's ranks.</p>}
      {rows.some((r) => r.moves?.fastLegacy || r.moves?.chargedLegacy) && <p className="hint">* Legacy move: needs an Elite TM.</p>}
      {skipped.length > 0 && (
        <p className="hint">
          Left out because their best moveset has no {label} move:{' '}
          {skipped.map((s) => (filtered ? s.name : `${s.name} (#${s.rank})`)).join(', ')}.
          {!filtered && " The other ranks are GO Hub's own, so those numbers are skipped."}
        </p>
      )}
    </div>
  )
}
