import { useMemo } from 'react'
import { isVisible, type Boosted } from '../lib/attackers'
import { capitalize } from '../lib/format'
import { maxAttackers, type MaxMove } from '../lib/maxattackers'
import type { MovesetData } from '../lib/movesets'
import type { Snapshot } from '../lib/tiers'
import { FormFilter, RankRow, SuperEffective } from './RankingParts'
import { TypeIcon } from './TypeIcon'

const FORMS: Boosted[] = ['dynamax', 'gigantamax']

function MaxMoveCell({ move, type }: { move: MaxMove; type: string }) {
  return (
    <>
      <span className="mv">
        <TypeIcon type={type} />
        <span>{move.name}</span>
      </span>{' '}
      <small className="from">
        {move.from.length ? `from ${move.from.map((m) => m.name + (m.legacy ? '*' : '')).join(' or ')}` : 'with any fast move'}
      </small>
    </>
  )
}

export function MaxAttackers({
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
  const all = useMemo(() => maxAttackers(snap, movesets, type), [snap, movesets, type])
  const rows = all.filter((r) => isVisible(r.slug, hidden))
  const filtered = FORMS.some((f) => hidden.has(f))
  return (
    <div className="card attackers">
      <h2>Top {capitalize(type)}-type Max Battle attackers</h2>
      <SuperEffective type={type} />
      <FormFilter forms={FORMS} hidden={hidden} onHidden={onHidden} />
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
                <th>Max Move</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <RankRow
                  key={`${type}|${r.slug}`}
                  row={r}
                  number={filtered ? i + 1 : r.rank}
                  rankTitle={filtered ? `GO Hub rank: #${r.rank}` : undefined}
                  focused={r.slug === focus}
                  onPokemon={onPokemon}
                >
                  <td>{r.move ? <MaxMoveCell move={r.move} type={type} /> : <span className="hint">Not available</span>}</td>
                </RankRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint">
        A Dynamax Pokémon's Max Move has the type of its fast move, so it needs one of the fast moves shown. Gigantamax Pokémon,
        Eternatus, Crowned Sword Zacian and Crowned Shield Zamazenta always use their own.
      </p>
      {filtered && <p className="hint">Numbered without the Pokémon you've hidden, so these differ from GO Hub's ranks.</p>}
      {rows.some((r) => r.move?.from.some((m) => m.legacy)) && <p className="hint">* Legacy move: needs an Elite TM.</p>}
    </div>
  )
}
