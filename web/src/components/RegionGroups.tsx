import { Fragment, type ReactNode } from 'react'
import { byRegion } from '../lib/regions'

/** A list with a heading per region ("Original", "Alolan"). A list with only one region gets no headings. */
export function RegionGroups<T>({
  items,
  region,
  children,
}: {
  items: T[]
  region: (item: T) => string | null | undefined
  children: (items: T[]) => ReactNode
}) {
  const groups = byRegion(items, region)
  return groups.map(([name, list]) => (
    <Fragment key={name}>
      {groups.length > 1 && <h3 className={`region region-${name.toLowerCase()}`}>{name}</h3>}
      {children(list)}
    </Fragment>
  ))
}
