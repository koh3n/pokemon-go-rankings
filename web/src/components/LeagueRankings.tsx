import { Fragment, useMemo } from 'react'
import { RAID_FORMS, isVisible, type Boosted } from '../lib/attackers'
import { LEAGUE_KEYS, LEAGUE_PAGES, LEAGUE_TOP, leagueUrl, topOfLeague, type League, type PvpData, type PvpMove } from '../lib/leagues'
import { inApp } from '../lib/links'
import type { Snapshot } from '../lib/tiers'
import { FormFilter, RankRow } from './RankingParts'
import { TypeIcon } from './TypeIcon'

/** Links to the page of every league. */
export function LeagueNav({ active, onLeague }: { active?: League; onLeague: (league: League) => void }) {
  return (
    <nav className="types leagues" aria-label="PvP rankings by league">
      {LEAGUE_KEYS.map((l) => (
        <a key={l} href={leagueUrl(l)} className="type-link" aria-current={l === active ? 'page' : undefined} onClick={inApp(() => onLeague(l))}>
          {LEAGUE_PAGES[l].label}
        </a>
      ))}
    </nav>
  )
}

function PvpMoveName({ move }: { move: PvpMove }) {
  return (
    <span className="mv">
      <TypeIcon type={move.type} />
      <span>
        {move.name}
        {move.legacy && '*'}
      </span>
    </span>
  )
}

/** "fast / charged + charged" on one line; on phones the charged moves get a line of their own. */
function PvpMoves({ moves: [fast, ...charged] }: { moves: PvpMove[] }) {
  return (
    <>
      <PvpMoveName move={fast} />
      <span className="mv-sep fast-sep">/</span>
      <span className="charged">
        {charged.map((m, i) => (
          <Fragment key={m.name}>
            {i > 0 && ' '}
            <span className="charged-mv">
              {i > 0 && <span className="mv-sep">+</span>}
              <PvpMoveName move={m} />
            </span>
          </Fragment>
        ))}
      </span>
    </>
  )
}

export function LeagueRankings({
  league,
  focus,
  hidden,
  onHidden,
  snap,
  pvp,
  onPokemon,
}: {
  league: League
  focus?: string // slug of the Pokémon whose ranking was linked to
  hidden: ReadonlySet<Boosted> // forms left out of the list
  onHidden: (hidden: Set<Boosted>) => void
  snap: Snapshot
  pvp: PvpData | null
  onPokemon: (slug: string, name: string) => void
}) {
  const top = useMemo(() => topOfLeague(snap, pvp, league, focus), [snap, pvp, league, focus])
  const rows = top.filter((r) => isVisible(r.slug, hidden))
  const filtered = RAID_FORMS.some((f) => hidden.has(f))
  const { label, limit } = LEAGUE_PAGES[league]
  return (
    <div className="card attackers">
      <h2>Top {label} Pokémon</h2>
      <p className="hint limit">{limit}. Megas are allowed (PvPoke's Mega Edition rankings).</p>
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
                {pvp && <th>Best moveset</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <RankRow
                  key={`${league}|${r.slug}`}
                  row={r}
                  // a linked Pokémon from below the top list keeps its own rank: the ones in between aren't shown
                  number={filtered && r.rank <= LEAGUE_TOP ? i + 1 : r.rank}
                  rankTitle={filtered ? `PvPoke rank: #${r.rank}` : undefined}
                  focused={r.slug === focus}
                  onPokemon={onPokemon}
                >
                  {pvp && <td>{r.moves.length ? <PvpMoves moves={r.moves} /> : <span className="hint">Not available</span>}</td>}
                </RankRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pvp && <p className="hint">Movesets are PvPoke's: the fast move, then the charged moves.</p>}
      {filtered && <p className="hint">Numbered without the Pokémon you've hidden, so these differ from PvPoke's ranks.</p>}
      {rows.some((r) => r.moves.some((m) => m.legacy)) && <p className="hint">* Legacy move: needs an Elite TM.</p>}
    </div>
  )
}
