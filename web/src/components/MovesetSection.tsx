import { useEffect, useMemo, useRef, useState } from 'react'
import { typeUrl } from '../lib/attackers'
import { capitalize } from '../lib/format'
import { inApp } from '../lib/links'
import { Sprite } from './Sprite'
import { TypeIcon } from './TypeIcon'
import { MAX_FIT_ERROR, defaultType, hasTierView, moveTypes, neutralView, rankWithoutLegacy, superEffectiveAgainst, tierView, type ListRow, type MovesetData, type Pick, type TierResult } from '../lib/movesets'

export interface TypeRank {
  type: string
  tier: string
  rank: number | null
}

export function Moves({ p }: { p: Pick }) {
  const star = (legacy: boolean) =>
    legacy ? (
      <abbr title="Legacy move: needs an Elite TM" style={{ textDecoration: 'none' }}>
        *
      </abbr>
    ) : null
  return (
    <>
      <span className="mv">
        <TypeIcon type={p.fastType} />
        <span>
          {p.fast}
          {star(p.fastLegacy)}
        </span>
      </span>
      <span className="mv-sep">/</span>
      <span className="mv">
        <TypeIcon type={p.chargedType} />
        <span>
          {p.charged}
          {star(p.chargedLegacy)}
        </span>
      </span>
    </>
  )
}

function Badge({ r }: { r: TypeRank | undefined }) {
  return r ? (
    <span className={`badge tier-${r.tier[0].toLowerCase()}`}>
      {r.tier}
      {r.rank != null && ` #${r.rank}`}
    </span>
  ) : null
}

function TierCard({ title, mult, tier, rank, type, rankLink }: { title: string; mult: string; tier: TierResult | undefined; rank?: TypeRank; type?: string; rankLink?: { href: string; go: () => void } }) {
  const [best, second] = tier?.picks ?? []
  const against = type ? superEffectiveAgainst(type) : undefined
  const close = second && best && second.edps >= best.edps * 0.97
  return (
    <div className="tier-card">
      <div className="tier-head">
        <b>{title}</b>
        <span className="tier-mult">
          {rankLink ? (
            <a href={rankLink.href} title="See it in this type's ranking" onClick={inApp(rankLink.go)}>
              <Badge r={rank} />
            </a>
          ) : (
            <Badge r={rank} />
          )}{' '}
          {mult}
        </span>
      </div>
      {best ? (
        <>
          <div className="tier-moves">
            <Moves p={best} />
          </div>
          <div className="tier-edps">{best.edps.toFixed(1)} eDPS</div>
          {close && (
            <div className="hint tier-close">
              Close call: <Moves p={second} /> ({second.edps.toFixed(1)})
            </div>
          )}
          {against && (
            <div className="se">
              <span>Super effective against</span>
              {against.length ? (
                against.map((t) => (
                  <span key={t} className="chip se-chip" title={capitalize(t)}>
                    <TypeIcon type={t} />
                    {capitalize(t)}
                  </span>
                ))
              ) : (
                <span className="chip se-chip">nothing</span>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="hint">No moveset without legacy moves.</div>
      )}
    </div>
  )
}

function Tiers({ data, slug, ranked, lists, preset, onType }: { data: MovesetData; slug: string; ranked: TypeRank[]; lists: Map<string, ListRow[]>; preset?: string; onType: (type: string, slug: string) => void }) {
  // only the types GO Hub ranks this Pokémon for (and that it has a move of)
  const types = useMemo(() => moveTypes(data, slug).filter((t) => ranked.some((r) => r.type === t)), [data, slug, ranked])
  const [picked, setPicked] = useState<string | null>(null) // the user's own choice, if any
  const type = picked ?? (preset && types.includes(preset) ? preset : defaultType(data, slug, types))
  const [hideLegacy, setHideLegacy] = useState(false)
  const neutral = useMemo(() => neutralView(data, slug, !hideLegacy), [data, slug, hideLegacy])
  // without its legacy moves the Pokémon drops down the type's list
  const rank = useMemo<TypeRank | undefined>(() => {
    const base = ranked.find((r) => r.type === type)
    const row = hideLegacy && type ? rankWithoutLegacy(data, slug, type, lists.get(type) ?? []) : null
    return row ? { type, tier: row.tier, rank: row.rank } : base
  }, [data, slug, type, ranked, lists, hideLegacy])
  const weak = useMemo(() => (type ? tierView(data, slug, type, !hideLegacy) : []), [data, slug, type, hideLegacy])

  return (
    <>
      <label className="legacy">
        <input type="checkbox" checked={hideLegacy} onChange={(e) => setHideLegacy(e.target.checked)} /> Hide legacy moves (no Elite TM)
      </label>

      <div className="tiers one">
        <TierCard title="Neutral damage" mult="1×" tier={neutral} />
      </div>

      {types.length === 0 ? (
        <p className="hint" style={{ margin: 0 }}>
          GO Hub doesn't rank this Pokémon in any type list, so there's no weakness view for it.
        </p>
      ) : (
        <>
          <div className="tabs" role="tablist" aria-label="Type the boss is weak to">
            {types.map((t) => (
              <button key={t} type="button" className="tab tab-type" role="tab" aria-selected={t === type} onClick={() => setPicked(t)}>
                <TypeIcon type={t} />
                {capitalize(t)}
              </button>
            ))}
          </div>
          <div className="tiers one">
            <TierCard title={`Super effective ${capitalize(type)}`} mult="1.6×" tier={weak[1]} rank={rank} type={type}
              // the rank without legacy moves is an estimate that isn't on the type's page
              rankLink={!hideLegacy && rank?.rank != null ? { href: typeUrl(type, slug), go: () => onType(type, slug) } : undefined}
            />
          </div>
        </>
      )}
    </>
  )
}

/** One collapsible per Pokémon. Nothing is calculated until it has been opened. */
export function MovesetSection({
  slug,
  name,
  data,
  ranked,
  lists,
  openNonce,
  preset,
  onType,
}: {
  slug: string
  name: string
  data: MovesetData
  ranked: TypeRank[] // the types this Pokémon has a ranking for
  lists: Map<string, ListRow[]> // every Pokémon's ranking in each type's list
  openNonce: number
  preset?: string
  onType: (type: string, slug: string) => void
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  const [opened, setOpened] = useState(false)

  useEffect(() => {
    if (!openNonce || !ref.current) return
    ref.current.open = true
    setOpened(true)
    ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [openNonce])

  const known = !!data.pokemon[slug]
  const fits = hasTierView(data, slug)
  return (
    <details className="ivsec" ref={ref} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      <summary>
        <Sprite dex={slug} />
        {name}
      </summary>
      <div className="ivbody">
        {opened &&
          (!known ? (
            <p className="hint">No raid moveset data for this form.</p>
          ) : !fits ? (
            <p className="hint">
              The calculator can't reproduce GO Hub's numbers for this Pokémon (error above {MAX_FIT_ERROR}%; usually one that faints
              before it can use a charged move), so there's no moveset view for it.
            </p>
          ) : (
            <Tiers key={preset ?? 'default'} data={data} slug={slug} ranked={ranked} lists={lists} preset={preset} onType={onType} />
          ))}
      </div>
    </details>
  )
}
