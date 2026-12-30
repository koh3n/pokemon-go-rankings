import { useMemo } from 'react'
import { TOP, isVisible, topAttackers, typeUrl, type Boosted } from '../lib/attackers'
import { capitalize } from '../lib/format'
import { inApp } from '../lib/links'
import { TYPES, superEffectiveAgainst, type MovesetData } from '../lib/movesets'
import type { Snapshot } from '../lib/tiers'
import { Moves } from './MovesetSection'
import { FormFilter, RankRow } from './RankingParts'
import { TypeIcon } from './TypeIcon'

/** Links to the page of every type. */
export function TypeNav({ active, onType }: { active?: string; onType: (type: string) => void }) {
  return (
    <nav className="types" aria-label="Raid attackers by type">
      {TYPES.map((t) => (
        <a key={t} href={typeUrl(t)} className="type-link" aria-current={t === active ? 'page' : undefined} onClick={inApp(() => onType(t))}>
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
  const filtered = hidden.size > 0
  const against = superEffectiveAgainst(type)
  const label = capitalize(type)
  return (
    <div className="card attackers">
      <h2>Top {label}-type raid attackers</h2>
      <div className="se">
        <span>Super effective against</span>
        {against.length ? (
          against.map((t) => (
            <span key={t} className="chip se-chip">
              <TypeIcon type={t} />
              {capitalize(t)}
            </span>
          ))
        ) : (
          <span className="chip se-chip">nothing</span>
        )}
      </div>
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
