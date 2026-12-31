import { useCallback, useEffect, useMemo, useState } from 'react'
import { EvolutionTree } from './components/EvolutionTree'
import { IvCard } from './components/IvSection'
import { MovesetSection, type TypeRank } from './components/MovesetSection'
import { NameInput } from './components/NameInput'
import { RegionGroups } from './components/RegionGroups'
import { Sprite } from './components/Sprite'
import { LeagueNav, LeagueRankings } from './components/LeagueRankings'
import { TierTable } from './components/TierTable'
import { MaxAttackers } from './components/MaxAttackers'
import { BattleTabs, TypeAttackers, TypeNav } from './components/TypeAttackers'
import { boostedForm, typeOfMode, typeUrl, type Boosted } from './lib/attackers'
import { capitalize } from './lib/format'
import { DEFAULT_CAP, IvRanker, LEVEL_CAPS, type IvData } from './lib/ivrank'
import { inApp } from './lib/links'
import { LEAGUE_KEYS, LEAGUE_PAGES, leagueUrl, type League, type PvpData } from './lib/leagues'
import { maxUrl } from './lib/maxattackers'
import { TYPES, type MovesetData } from './lib/movesets'
import { parseIvs, runSearch, type SearchResult } from './lib/search'
import { trackSearch } from './lib/track'
import { ORIGINAL, lineRegions, rankingsByRegion, regionOf, regionOfForm } from './lib/regions'
import { FORM_GROUPS, type EvoNode, type Snapshot } from './lib/tiers'
import type { ListRow } from './lib/movesets'

const LABELS: Record<string, string> = {
  normal: 'Normal',
  shadow: 'Shadow',
  regional: 'Regional',
  'regional-shadow': 'Regional Shadow',
  mega: 'Mega',
  primal: 'Primal',
  dynamax: 'Dynamax',
  gigantamax: 'Gigantamax',
  other: 'Other forms',
}
const label = (g: string) => LABELS[g] ?? g

/** Which rankings of a Pokémon are showing; kept in its history entry so Back returns to them. */
interface View {
  region: string | null
  group: string
  mode: string
}

/** A ranking page: a raid or Max Battle type or a PvP league, and the slug of the Pokémon to point out on it. */
interface Page {
  type?: string
  max?: boolean // the type's Max Battle page instead of the raid one
  league?: League
  at?: string
}

interface Loaded {
  snap: Snapshot
  ranker: IvRanker
  movesets: MovesetData | null // optional: the rest of the site works without it
  pvp: PvpData | null // optional too
}

function treeNames(nodes: EvoNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    if (!out.includes(n.name)) out.push(n.name)
    treeNames(n.evolves_to, out)
  }
  return out
}

async function loadJson<T>(path: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!res.ok) throw new Error(`Couldn't load ${path} (${res.status}).`)
  return res.json()
}

export default function App() {
  const [data, setData] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState('')
  const [q, setQ] = useState('')
  const [ivText, setIvText] = useState('')
  const [cap, setCap] = useState(DEFAULT_CAP)
  const [forms, setForms] = useState<Set<string>>(() => new Set(FORM_GROUPS))
  const [status, setStatus] = useState<{ text: string; error: boolean }>({ text: '', error: false })
  const [result, setResult] = useState<SearchResult | null>(null)
  const [page, setPage] = useState<Page | null>(null) // the ranking page that is open
  const attackType = page?.type
  const isMax = !!page?.max
  const league = page?.league
  const [hiddenForms, setHiddenForms] = useState<ReadonlySet<Boosted>>(new Set()) // left out of the ranking pages
  const [region, setRegion] = useState<string | null>(null)
  const [group, setGroup] = useState('normal') // the form within the region
  const [mode, setMode] = useState('')
  // "IV spreads" links: which section to open, plus extra sections for Pokémon outside the tree
  const [ivReq, setIvReq] = useState<{ name: string; nonce: number }>({ name: '', nonce: 0 })
  const [extras, setExtras] = useState<string[]>([])
  // "Movesets" links: same idea, keyed by the Pokémon's page slug
  const [moveReq, setMoveReq] = useState<{ slug: string; nonce: number; type?: string }>({ slug: '', nonce: 0 })
  const [moveExtras, setMoveExtras] = useState<{ slug: string; name: string }[]>([])

  const search = useCallback(
    (d: Loaded, query: string, ivRaw: string, capValue: number, formSet: Set<string>, track = true): SearchResult | undefined => {
      const text = query.trim()
      if (!text) {
        setStatus({ text: 'Type a Pokémon name or number.', error: true })
        return
      }
      try {
        const ivs = parseIvs(ivRaw)
        const res = runSearch(d.snap, d.ranker, text, formSet.size ? [...formSet] : 'none', ivs, capValue)
        if (track) trackSearch(text)
        setResult(res)
        setPage(null)
        setRegion(null)
        setGroup('normal')
        setMode('')
        setExtras([])
        setIvReq({ name: '', nonce: 0 })
        setMoveExtras([])
        setMoveReq({ slug: '', nonce: 0 })
        setStatus({ text: '', error: false })
        const params = new URLSearchParams({ q: text })
        if (ivs) Object.entries({ iv: ivs.join('/'), cap: String(capValue) }).forEach(([k, v]) => params.set(k, v))
        // coming from a ranking page, keep that page in the history so Back returns to it
        const now = new URLSearchParams(location.search)
        history[['type', 'max', 'league'].some((k) => now.has(k)) ? 'pushState' : 'replaceState'](null, '', `?${params}`)
        return res
      } catch (e) {
        setStatus({ text: (e as Error).message, error: true })
      }
    },
    [],
  )

  /** Show what the address bar asks for: a search (?q=azumarill&iv=0/15/15&cap=50), a ranking (?type=fire, ?max=fire, ?league=great) or the start page. */
  const showUrl = useCallback(
    (d: Loaded) => {
      const p = new URLSearchParams(location.search)
      const max = p.has('max')
      const type = p.get(max ? 'max' : 'type')?.toLowerCase() ?? ''
      const q0 = p.get('q') ?? ''
      const view = history.state as View | null // read first: the search clears it
      setStatus({ text: '', error: false })
      setQ(q0)
      if (q0) {
        const cap0 = Number(p.get('cap')) || DEFAULT_CAP
        setIvText(p.get('iv') ?? '')
        setCap(cap0)
        search(d, q0, p.get('iv') ?? '', cap0, new Set(FORM_GROUPS), false)
        if (view) {
          setRegion(view.region)
          setGroup(view.group)
          setMode(view.mode)
          history.replaceState(view, '')
        }
      } else {
        setResult(null)
        const at = p.get('at') ?? undefined
        const lg = LEAGUE_KEYS.find((l) => l === p.get('league')?.toLowerCase())
        setPage(TYPES.includes(type) ? { type, max, at } : lg ? { league: lg, at } : null)
      }
    },
    [search],
  )

  useEffect(() => {
    if (!data) return
    const onPop = () => showUrl(data)
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [data, showUrl])

  useEffect(() => {
    const title = attackType ? `Top ${capitalize(attackType)}-type ${isMax ? 'Max Battle' : 'raid'} attackers` : league ? `Top ${LEAGUE_PAGES[league].label} Pokémon` : ''
    document.title = title ? `${title} · GO Tier Lookup` : 'GO Tier Lookup'
  }, [attackType, isMax, league])

  useEffect(() => {
    Promise.all([
      loadJson<Snapshot>('all_rankings.json'),
      loadJson<IvData>('iv_data.json'),
      loadJson<MovesetData>('movesets.json').catch(() => null),
      loadJson<PvpData>('pvp_movesets.json').catch(() => null),
    ])
      .then(([snap, iv, movesets, pvp]) => {
        const d = { snap, ranker: new IvRanker(iv), movesets, pvp }
        setData(d)
        showUrl(d)
      })
      .catch((e: Error) => setLoadError(e.message))
  }, [showUrl])

  const go = (url: string) => {
    if (result) history.replaceState({ region, group, mode } satisfies View, '') // for Back
    history.pushState(null, '', url)
    scrollTo(0, 0)
    if (data) showUrl(data)
  }
  /** Open a ranking page, at the Pokémon `slug` if there is one. */
  const openRanking = (url: string, slug?: string) => {
    // a link to a Pokémon's ranking has to show it
    const form = slug && boostedForm(slug)
    if (form) setHiddenForms((h) => new Set([...h].filter((x) => x !== form)))
    go(url)
  }
  const openType = (type: string, slug?: string) => openRanking(typeUrl(type, slug), slug)
  const openMax = (type: string) => openRanking(maxUrl(type))
  const openLeague = (l: League) => openRanking(leagueUrl(l))
  /** Open a Pokémon from a ranking page, on the region and form that was clicked. */
  const openPokemon = (slug: string, name: string) => {
    if (!data) return
    const all = new Set<string>(FORM_GROUPS)
    setQ(name)
    setForms(all)
    const res = search(data, name, ivText, cap, all, false)
    for (const r of res ? rankingsByRegion(res) : [])
      for (const [form, { rows }] of r.forms)
        if (rows.some((x) => x.slug === slug)) {
          setRegion(r.region)
          setGroup(form)
          history.replaceState({ region: r.region, group: form, mode: '' } satisfies View, '')
        }
    scrollTo(0, 0)
  }

  const byRegions = useMemo(() => (result ? rankingsByRegion(result) : []), [result])
  // until one is picked, show the region of the Pokémon that was searched for
  const searchedRegion = result ? regionOfForm(result.resolved_slug, lineRegions(result.evolution_tree)) : ORIGINAL
  const active = byRegions.find((r) => r.region === (region ?? searchedRegion)) ?? byRegions[0]
  const groups = ['normal', ...FORM_GROUPS].filter((g) => active?.forms.has(g))
  const activeGroup = groups.includes(group) ? group : (groups[0] ?? 'normal')
  const root = result?.evolution_tree[0]
  const sections = useMemo(() => {
    if (!result) return []
    const names = treeNames(result.evolution_tree)
    return [...names, ...extras.filter((n) => !names.includes(n))]
  }, [result, extras])

  const regions = useMemo(() => lineRegions(result?.evolution_tree ?? []), [result])
  const regionFor = useCallback((nameOrSlug: string) => regions.get(nameOrSlug) ?? regionOf(nameOrSlug), [regions])

  const openIv = useCallback(
    (name: string) => {
      const base = name.replace(/^Shadow /i, '')
      setExtras((x) => (x.includes(base) ? x : [...x, base]))
      setIvReq((r) => ({ name: base.toLowerCase(), nonce: r.nonce + 1 }))
    },
    [setExtras],
  )

  const moveSections = useMemo(() => {
    if (!result) return []
    const nodes: { slug: string; name: string }[] = []
    const walk = (ns: EvoNode[]) =>
      ns.forEach((n) => {
        if (!nodes.some((x) => x.slug === n.slug)) nodes.push({ slug: n.slug, name: n.name })
        walk(n.evolves_to)
      })
    walk(result.evolution_tree)
    return [...nodes, ...moveExtras.filter((e) => !nodes.some((n) => n.slug === e.slug))]
  }, [result, moveExtras])

  const openMoves = useCallback((slug: string, name: string, type?: string) => {
    setMoveExtras((x) => (x.some((e) => e.slug === slug) ? x : [...x, { slug, name }]))
    setMoveReq((r) => ({ slug, type, nonce: r.nonce + 1 }))
  }, [])
  // the type lists each Pokémon is ranked in ("Rock-type" -> rock) with its tier and rank: the only types the moveset card offers
  const rankedTypes = useMemo(() => {
    const m = new Map<string, TypeRank[]>()
    for (const p of data?.snap.per_pokemon ?? []) {
      const best = new Map<string, TypeRank>()
      for (const r of p.rankings) {
        const type = typeOfMode(r.mode)
        if (type && !best.has(type)) best.set(type, { type, tier: r.tier, rank: r.rank })
      }
      m.set(p.slug, [...best.values()])
    }
    return m
  }, [data])
  const typeLists = useMemo(() => {
    const m = new Map<string, ListRow[]>()
    for (const p of data?.snap.per_pokemon ?? [])
      for (const r of p.rankings) {
        const type = typeOfMode(r.mode)
        if (!type) continue
        const rows = m.get(type) ?? m.set(type, []).get(type)!
        if (!rows.some((x) => x.slug === p.slug)) rows.push({ slug: p.slug, tier: r.tier, rank: r.rank })
      }
    return m
  }, [data])
  const hasMoves = useCallback((slug: string) => !!data?.movesets?.pokemon[slug], [data])

  const names = useMemo(() => (data ? [...new Set(data.ranker.mons.map((m) => m.name))].sort() : []), [data])
  const asOf = data?.snap.scraped_at ? `· Rankings as of ${data.snap.scraped_at.slice(0, 10)}` : ''

  return (
    <>
      <header className="navbar">
        <div className="navbar-in">
          <h1>
            <a href="./" onClick={inApp(() => go('./'))}>
              GO Tier Lookup
            </a>
          </h1>
          <nav aria-label="Main">
            <a href="./" aria-current={page ? undefined : 'page'} onClick={inApp(() => go('./'))}>
              Pokémon
            </a>
            <a href={typeUrl(TYPES[0])} aria-current={attackType ? 'page' : undefined} onClick={inApp(() => openType(TYPES[0]))}>
              Raid rankings
            </a>
            <a href={leagueUrl(LEAGUE_KEYS[0])} aria-current={league ? 'page' : undefined} onClick={inApp(() => openLeague(LEAGUE_KEYS[0]))}>
              PvP rankings
            </a>
          </nav>
        </div>
      </header>
      <main>

        <div className="card">
          <form
            className="row"
            id="form"
            onSubmit={(e) => {
              e.preventDefault()
              if (data) search(data, q, ivText, cap, forms)
            }}
          >
            <NameInput
              value={q}
              onChange={setQ}
              names={names}
              onSubmit={() => data && search(data, q, ivText, cap, forms)}
            />
            <button className="primary" type="submit" disabled={!data}>
              Search
            </button>
          </form>
          <div className="row ivrow">
            <span className="hint" style={{ margin: 0 }}>
              Your IVs (optional):
            </span>
            <input
              className="ivtext"
              type="text"
              form="form"
              placeholder="e.g. 11/2/3 or 11 2 3"
              aria-label="IVs: attack, defense, HP"
              autoComplete="off"
              value={ivText}
              onChange={(e) => setIvText(e.target.value)}
            />
            <select form="form" aria-label="Level cap" title="Highest level you'd power it to" value={cap} onChange={(e) => setCap(Number(e.target.value))}>
              {LEVEL_CAPS.map((c) => (
                <option key={c} value={c}>
                  Lv {c}
                </option>
              ))}
            </select>
          </div>
          <div className="forms">
            <span>Include forms:</span>
            {FORM_GROUPS.map((g) => (
              <label key={g}>
                <input
                  type="checkbox"
                  checked={forms.has(g)}
                  onChange={(e) =>
                    setForms((s) => {
                      const next = new Set(s)
                      if (e.target.checked) next.add(g)
                      else next.delete(g)
                      return next
                    })
                  }
                />{' '}
                {label(g)}
              </label>
            ))}
          </div>
        </div>

        <p id="status" className={status.error || loadError ? 'error' : ''} role="status">
          {loadError || status.text || (!data ? 'Loading data…' : '')}
        </p>

        {data && !result && (
          <div className="card">
            {!league && (
              <>
                {attackType && <BattleTabs type={attackType} max={isMax} onGo={(t, max) => (max ? openMax(t) : openType(t))} />}
                <h2>Top {isMax ? 'Max Battle' : 'raid'} attackers by type</h2>
                <TypeNav active={attackType} max={isMax} onType={(t) => (isMax ? openMax(t) : openType(t))} />
              </>
            )}
            {!page && (
              <>
                <h2>Top Max Battle attackers by type</h2>
                <TypeNav max onType={openMax} />
              </>
            )}
            {!attackType && (
              <>
                <h2>Top PvP Pokémon by league</h2>
                <LeagueNav active={league} onLeague={openLeague} />
              </>
            )}
          </div>
        )}
        {data && attackType && isMax && (
          <MaxAttackers
            type={attackType}
            focus={page.at}
            hidden={hiddenForms}
            onHidden={setHiddenForms}
            snap={data.snap}
            movesets={data.movesets}
            onPokemon={openPokemon}
          />
        )}
        {data && attackType && !isMax && (
          <TypeAttackers
            type={attackType}
            focus={page.at}
            hidden={hiddenForms}
            onHidden={setHiddenForms}
            snap={data.snap}
            movesets={data.movesets}
            onPokemon={openPokemon}
          />
        )}
        {data && league && (
          <LeagueRankings
            league={league}
            focus={page.at}
            hidden={hiddenForms}
            onHidden={setHiddenForms}
            snap={data.snap}
            pvp={data.pvp}
            onPokemon={openPokemon}
          />
        )}

        {result && (
          <div>
            <div className="card">
              <div className="toolbar">
                <h2 style={{ margin: 0 }}>{root ? `${root.name} line` : result.query}</h2>
              </div>
              {byRegions.length > 1 && (
                <div className="regions" role="group" aria-label="Region">
                  {byRegions.map((r) => (
                    <button
                      key={r.region}
                      type="button"
                      className={`region-pick region-${r.region.toLowerCase()}`}
                      aria-pressed={r === active}
                      onClick={() => {
                        setRegion(r.region)
                        setMode('')
                      }}
                    >
                      <Sprite dex={r.slug} big />
                      {r.region}
                    </button>
                  ))}
                </div>
              )}
              <div className="tabs" role="tablist" aria-label="Form">
                {(groups.length ? groups : ['normal']).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="tab"
                    role="tab"
                    aria-selected={g === activeGroup}
                    onClick={() => {
                      setGroup(g)
                      setMode('')
                    }}
                  >
                    {label(g)}
                    <small>{active?.forms.get(g)?.rows.length ?? 0}</small>
                  </button>
                ))}
              </div>
              <TierTable
                rankings={active?.forms.get(activeGroup)}
                scope={`${result.query}|${active?.region}|${activeGroup}`}
                hasIvs={!!result.ivs}
                mode={mode}
                onMode={setMode}
                onIv={openIv}
                onMoves={openMoves}
                hasMoves={hasMoves}
                onRanking={openRanking}
              />
            </div>

            {data && (
              <IvCard
                names={sections}
                ranker={data.ranker}
                ivs={result.ivs?.values ?? null}
                cap={result.ivs?.cap ?? DEFAULT_CAP}
                searched={result.iv?.find((m) => m.selected)?.name}
                keyPrefix={`${result.query}|${result.ivs?.values.join('/')}|${result.ivs?.cap}`}
                open={ivReq}
                region={regionFor}
              />
            )}

            <div className="card">
              <h2>Evolution tree</h2>
              <EvolutionTree roots={result.evolution_tree} labelOf={label} onIv={openIv} onMoves={openMoves} hasMoves={hasMoves} />
            </div>

            {data?.movesets && (
              <div className="card" id="movesets-card">
                <h2>Best movesets (PvE)</h2>
                <p className="hint" style={{ margin: '0 0 6px' }}>
                  The best moveset for each Pokémon in PvE.
                </p>
                <div>
                  <RegionGroups items={moveSections} region={(m) => regionFor(m.slug)}>
                    {(list) =>
                      list.map((m) => (
                        <MovesetSection
                          key={`${result.query}|${m.slug}`}
                          slug={m.slug}
                          name={m.name}
                          data={data.movesets!}
                          ranked={rankedTypes.get(m.slug) ?? []}
                          lists={typeLists}
                          onType={openType}
                          openNonce={moveReq.slug === m.slug ? moveReq.nonce : 0}
                          preset={moveReq.slug === m.slug ? moveReq.type : undefined}
                        />
                      ))
                    }
                  </RegionGroups>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <footer className="foot">
        Data: <a href="https://db.pokemongohub.net" target="_blank" rel="noopener">Pokémon GO Hub</a> · League tiers &amp; base stats:{' '}
        <a href="https://pvpoke.com" target="_blank" rel="noopener">PvPoke</a> · Sprites:{' '}
        <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noopener">PokeAPI</a> <span>{asOf}</span>
      </footer>
    </>
  )
}
