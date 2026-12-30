import { useMemo, useState } from 'react'
import { modeLabel, pctClass } from '../lib/format'
import { rankingUrl } from '../lib/leagues'
import { inApp } from '../lib/links'
import type { FormRankings } from '../lib/regions'
import { BASE } from '../lib/tiers'
import { ExtraLinks } from './ExtraLinks'
import { Sprite } from './Sprite'

const PAGE_SIZE = 5

export function TierTable({
  rankings,
  scope: view,
  hasIvs,
  mode,
  onMode,
  onIv,
  onMoves,
  hasMoves,
  onRanking,
}: {
  rankings: FormRankings | undefined
  scope: string // changes with the search, region or form: back to the first page
  hasIvs: boolean
  mode: string
  onMode: (m: string) => void
  onIv: (name: string) => void
  onMoves?: (slug: string, name: string, type?: string) => void
  hasMoves?: (slug: string) => boolean
  onRanking: (url: string, slug: string) => void
}) {
  const all = useMemo(() => rankings?.rows ?? [], [rankings])
  const modes = useMemo(() => [...new Set(all.map((r) => r.mode))], [all])
  const active = modes.includes(mode) ? mode : ''
  const rows = active ? all.filter((r) => r.mode === active) : all
  const hasIv = hasIvs && rows.some((r) => r.iv)
  // five rankings per page; the page resets whenever the search, region, form or mode changes
  const scope = `${view}|${active}`
  const [pageState, setPageState] = useState({ scope, page: 0 })
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const page = pageState.scope === scope ? Math.min(pageState.page, pages - 1) : 0
  const goTo = (p: number) => setPageState({ scope, page: p })
  const shown = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const unranked = (rankings?.pokemon ?? []).filter((p) => p.unranked_modes.length)

  return (
    <>
      <div className="toolbar">
        <label>
          Mode:{' '}
          <select value={active} onChange={(e) => onMode(e.target.value)}>
            <option value="">All modes</option>
            {modes.map((m) => (
              <option key={m} value={m}>
                {modeLabel(m)}
              </option>
            ))}
          </select>
        </label>
        <span style={{ color: 'var(--muted)', fontSize: 13 }}>
          {rows.length ? `${rows.length} ranking${rows.length === 1 ? '' : 's'}, best first` : ''}
        </span>
      </div>
      {!rows.length ? (
        <div className="empty">No rankings for this group — these Pokémon aren't ranked in any mode on the site.</div>
      ) : (
        <>
        <div className="scroll">
<table>
          <thead>
            <tr>
              <th>#</th>
              <th>Pokémon</th>
              <th>Mode</th>
              <th>Tier</th>
              <th>Rank</th>
              {hasIv && <th>Your IV rank</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => {
              const url = r.rank == null ? undefined : rankingUrl(r.mode, r.slug)
              return (
              <tr key={`${r.slug}|${r.mode}`}>
                <td className="num">{page * PAGE_SIZE + i + 1}</td>
                <td>
                  <span className="who">
                    <Sprite dex={r.slug} />
                    <a href={`${BASE}/pokemon/${encodeURIComponent(r.slug)}`} target="_blank" rel="noopener" style={{ color: 'inherit' }}>
                      {r.pokemon}
                    </a>
                  </span>
                  <ExtraLinks
                    slug={r.slug}
                    name={r.pokemon}
                    mode={r.mode}
                    onIv={onIv}
                    onMoves={onMoves && hasMoves?.(r.slug) ? () => onMoves(r.slug, r.pokemon, /^(\w+)-type$/i.exec(r.mode)?.[1].toLowerCase()) : undefined}
                  />
                </td>
                <td>
                  {url ? (
                    <a
                      className="rank-link"
                      href={url}
                      title={`See ${r.pokemon} in the ${modeLabel(r.mode)} ranking`}
                      onClick={inApp(() => onRanking(url, r.slug))}
                    >
                      {modeLabel(r.mode)}
                    </a>
                  ) : (
                    modeLabel(r.mode)
                  )}
                </td>
                <td>
                  <span className={`badge tier-${r.tier[0].toLowerCase()}`}>{r.tier}</span>
                </td>
                <td className="rank">{r.rank == null ? '' : `#${r.rank}`}</td>
                {hasIv &&
                  (r.iv ? (
                    <td className="rank">
                      <b className={pctClass(r.iv.percent)}>#{r.iv.rank}</b>{' '}
                      <small>
                        {r.iv.percent}% · L{r.iv.level} · {r.iv.cp} CP
                      </small>
                    </td>
                  ) : (
                    <td className="dim"></td>
                  ))}
              </tr>
              )
            })}
          </tbody>
        </table>
</div>
        {pages > 1 && (
          <div className="pager">
            <button type="button" disabled={page === 0} onClick={() => goTo(page - 1)}>
              ‹ Previous
            </button>
            <span>
              {page * PAGE_SIZE + 1}–{Math.min(rows.length, (page + 1) * PAGE_SIZE)} of {rows.length} · page {page + 1} of {pages}
            </span>
            <button type="button" disabled={page === pages - 1} onClick={() => goTo(page + 1)}>
              Next ›
            </button>
          </div>
        )}
        </>
      )}
      {unranked.length > 0 && (
        <details>
          <summary>Not ranked in</summary>
          {unranked.map((p) => (
            <div key={p.slug}>
              <b>{p.name}</b>: {p.unranked_modes.join(', ')}
            </div>
          ))}
        </details>
      )}
    </>
  )
}
