import type { CatalogEvent } from '@/features/catalog/catalog-data'

/**
 * Made-up side events, with names of real companies, until the official lists are out. Mirror of api/_catalog.js
 * SAMPLE_SIDES. Only the test build shows them. When a real one goes into the catalogue, take it out of here.
 */
export const SAMPLE_SIDES: ReadonlySet<string> = new Set([
  ...['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((s) => `ethdenver27:${s}`),
  ...['t1', 't2', 't3', 't4'].map((s) => `token27:${s}`),
])

/** Catalogue without the sample side events, and without the events that only had those. */
export function withoutSamples(events: Record<string, CatalogEvent>): Record<string, CatalogEvent> {
  const real = Object.entries(events).map(([id, e]) => {
    const keep = <T>(o: Record<string, T>) =>
      Object.fromEntries(Object.entries(o).filter(([s]) => !SAMPLE_SIDES.has(`${id}:${s}`)))
    return [id, { ...e, sides: keep(e.sides), sideDays: keep(e.sideDays) }] as const
  })
  return Object.fromEntries(real.filter(([, e]) => !e.sideOnly || Object.keys(e.sides).length > 0))
}
