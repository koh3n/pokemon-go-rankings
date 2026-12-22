import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { LEAGUES, LEVEL_CAPS, type IvRanker, type LeagueKey, type Mon, type SpreadRow } from '../lib/ivrank'
import { pctClass } from '../lib/format'
import { RegionGroups } from './RegionGroups'
import { Sprite } from './Sprite'

const PAGE = 100

type View = LeagueKey | 'raid'
const VIEWS: { key: View; label: string; short: string }[] = [
  { key: 'great', label: 'Great League', short: 'Great' },
  { key: 'ultra', label: 'Ultra League', short: 'Ultra' },
  { key: 'master', label: 'Master League', short: 'Master' },
  { key: 'raid', label: 'Raids (PvE)', short: 'Raid' },
]

export type Ivs = [number, number, number]
type Ranks = Record<View, { rank: number; percent: number; level: number; cp: number }>

function ranksOf(ranker: IvRanker, mon: Mon, ivs: Ivs, cap: number): Ranks {
  const [great, ultra, master] = ranker.rankIvs(mon, ...ivs, cap)
  return { great, ultra, master, raid: ranker.raidRank(mon, ...ivs, cap) }
}

/** "0/15/15", "0 15 15", "*\/14/*", or a partial like "15/15"; * matches anything. */
function matcher(text: string): ((ivs: number[]) => boolean) | null {
  const parts = text.split(/[\s/,\-.]+/).filter(Boolean)
  if (!parts.length) return null
  if (parts.length === 3) return (ivs) => parts.every((p, i) => p === '*' || Number(p) === ivs[i])
  return (ivs) => ivs.join('/').includes(parts.join('/'))
}

function Spreads({
  name,
  ranker,
  ivs,
  ranks,
  cap,
  onCap,
}: {
  name: string
  ranker: IvRanker
  ivs: Ivs | null
  ranks: Ranks | null // where the user's IVs stand, when they entered some
  cap: number
  onCap: (cap: number) => void
}) {
  const [league, setLeague] = useState<View>('great')
  const [find, setFind] = useState('')
  const [shown, setShown] = useState(PAGE)

  const mon = useMemo(() => ranker.findForm(name), [ranker, name])
  const rows = useMemo(() => (mon ? (league === 'raid' ? ranker.raidSpreads(mon, cap) : ranker.allSpreads(mon, league, cap)) : []), [ranker, mon, league, cap])
  const filtered = useMemo(() => {
    const m = matcher(find)
    return m ? rows.filter((r) => m([r[1], r[2], r[3]])) : rows
  }, [rows, find])

  if (!mon) return <p className="hint error">No Pokémon named '{name}' in the IV data.</p>
  const cpCap = LEAGUES.find((l) => l.key === league)?.cpCap ?? null
  const best = rows[0]
  const left = filtered.length - Math.min(shown, filtered.length)
  const isMine = (r: SpreadRow) => !!ivs && r[1] === ivs[0] && r[2] === ivs[1] && r[3] === ivs[2]
  const mine = rows.find(isMine)
  const row = (r: SpreadRow, key: string, pinned = false) => (
    <tr key={key} className={`${isMine(r) ? 'mine' : ''}${pinned ? ' pinned' : ''}`}>
      <td className="n">
        <b>#{r[0]}</b>
      </td>
      <td className="iv">
        {r[1]}/{r[2]}/{r[3]}
        {pinned && <small> yours</small>}
      </td>
      <td className={`n ${pctClass(r[6])}`}>{r[6].toFixed(2)}%</td>
      <td className="n">{r[4]}</td>
      <td className="n">{r[5]}</td>
      <td className="n">{r[7].toFixed(2)}</td>
      <td className="n">{r[8].toFixed(2)}</td>
      <td className="n">{r[9]}</td>
    </tr>
  )

  return (
    <>
      <div className="tabs">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            className="tab"
            role="tab"
            aria-selected={v.key === league}
            onClick={() => {
              setLeague(v.key)
              setShown(PAGE)
            }}
          >
            {v.label}
            {ranks && <small>#{ranks[v.key].rank}</small>}
          </button>
        ))}
      </div>
      <div className="toolbar">
        <div className="row">
          <label>
            Level cap:{' '}
            <select
              value={cap}
              onChange={(e) => {
                onCap(Number(e.target.value))
                setShown(PAGE)
              }}
            >
              {LEVEL_CAPS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <input
            className="flt"
            type="text"
            placeholder="Find IVs, e.g. 0/15/15 or */14/*"
            aria-label="Find an IV spread"
            autoComplete="off"
            value={find}
            onChange={(e) => {
              setFind(e.target.value)
              setShown(PAGE)
            }}
          />
        </div>
        <span style={{ color: 'var(--muted)', fontSize: 13 }}>
          {find.trim() ? `${filtered.length} of ${rows.length}` : `${rows.length} spreads`}
        </span>
      </div>
      <p className="hint" style={{ margin: '0 0 8px' }}>
        {cpCap ? `Highest level ≤ ${cap} that keeps CP at or under ${cpCap}. ` : `Powered to the level cap (${cap}). `}
        {league === 'raid' && 'Ranked by Attack × (Defense × HP)^¼, so Attack matters most. Same order for every move type. '}
        Best spread: {best[1]}/{best[2]}/{best[3]}
        {cpCap ? ` at L${best[4]} (${best[5]} CP).` : '.'} Base stats {mon.atk}/{mon.def}/{mon.sta}.
      </p>
      {!filtered.length ? (
        <div className="empty">No spreads match.</div>
      ) : (
        <div className="scroll">
<table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>IVs (Atk/Def/HP)</th>
              <th>%</th>
              <th>Level</th>
              <th>CP</th>
              <th>Atk</th>
              <th>Def</th>
              <th>HP</th>
            </tr>
          </thead>
          <tbody>
            {mine && !find.trim() && row(mine, 'yours', true)}
            {filtered.slice(0, shown).map((r) => row(r, `${r[1]}/${r[2]}/${r[3]}`))}
          </tbody>
        </table>
</div>
      )}
      {left > 0 && (
        <div className="more">
          <button type="button" onClick={() => setShown(shown + PAGE)}>
            Show {Math.min(PAGE, left)} more
          </button>
          <button type="button" onClick={() => setShown(filtered.length)}>
            Show all ({left} left)
          </button>
        </div>
      )}
    </>
  )
}

/**
 * One collapsible per Pokémon. With IVs entered, its ranks show on the closed row; the full spreads
 * are only computed once it has been opened.
 */
export function IvSection({
  name,
  ranker,
  ivs,
  initialCap,
  searched,
  openNonce,
}: {
  name: string
  ranker: IvRanker
  ivs: Ivs | null
  initialCap: number
  searched: boolean
  openNonce: number
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [opened, setOpened] = useState(false)
  const [cap, setCap] = useState(initialCap)
  const mon = useMemo(() => ranker.findForm(name), [ranker, name])
  const ranks = useMemo(() => (mon && ivs ? ranksOf(ranker, mon, ivs, cap) : null), [ranker, mon, ivs, cap])

  useEffect(() => {
    if (!openNonce || !ref.current) return
    ref.current.open = true
    setOpened(true)
    ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [openNonce])

  return (
    <details className="ivsec" ref={ref} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary>
        <Sprite dex={(mon?.id ?? 0) % 10000} form={name} />
        {name}
        {searched && <small className="searched">searched</small>}
        {ranks && (
          <span className="myranks">
            {VIEWS.map((v) => (
              <span key={v.key} className="chip" title={`${v.label}: ${ranks[v.key].percent}% of best, L${ranks[v.key].level}, ${ranks[v.key].cp} CP`}>
                {v.short} <b className={pctClass(ranks[v.key].percent)}>#{ranks[v.key].rank}</b>
              </span>
            ))}
          </span>
        )}
      </summary>
      <div className="ivbody">
        {opened && <Spreads name={name} ranker={ranker} ivs={ivs} ranks={ranks} cap={cap} onCap={setCap} />}
      </div>
    </details>
  )
}

/** The one IV card: every Pokémon in the line, collapsible as a whole. */
export function IvCard({
  names,
  ranker,
  ivs,
  cap,
  searched,
  keyPrefix,
  open,
  region,
}: {
  names: string[]
  ranker: IvRanker
  ivs: Ivs | null
  cap: number
  searched?: string // PvPoke name of the Pokémon that was searched for
  keyPrefix: string
  open: { name: string; nonce: number } // an "IV spreads" link was clicked
  region: (name: string) => string | null | undefined
}) {
  const ref = useRef<HTMLDetailsElement>(null)

  // a layout effect, so the card is open before the section's effect scrolls to itself
  useLayoutEffect(() => {
    if (open.nonce && ref.current) ref.current.open = true
  }, [open.nonce])

  return (
    <details className="card ivpanel" id="ivspreads-card" ref={ref} open>
      <summary>
        <h2>IVs (PvP and PvE)</h2>
      </summary>
      <p className="hint" style={{ margin: '0 0 6px' }}>
        {ivs
          ? `Your ${ivs.join('/')} ranks out of 4096 at level cap ${cap}. Expand a Pokémon to compare it with every other spread.`
          : 'Expand a Pokémon to see every IV spread, best first. Enter your IVs above to see where yours rank.'}
      </p>
      <div>
        <RegionGroups items={names} region={region}>
          {(list) =>
            list.map((name) => (
              <IvSection
                key={`${keyPrefix}|${name}`}
                name={name}
                ranker={ranker}
                ivs={ivs}
                initialCap={cap}
                searched={!!searched && ranker.findExact(name)?.name === searched}
                openNonce={open.name === name.toLowerCase() ? open.nonce : 0}
              />
            ))
          }
        </RegionGroups>
      </div>
    </details>
  )
}
