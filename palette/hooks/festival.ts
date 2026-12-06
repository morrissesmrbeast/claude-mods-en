// Holiday themes: colors and background switch automatically when the time comes (task-progress has the same date check to dress up its pixel pet)

import type { Colors } from '../types'
import type { SceneId } from './scenes'

export type FestivalId = 'christmas' | 'lunar'
export type Festival = { id: FestivalId; label: string; colors: Colors; scene: SceneId }

export const FESTIVALS: Record<FestivalId, Festival> = {
  christmas: {
    id: 'christmas',
    label: '🎄 Christmas',
    colors: { bg: '#14201A', text: '#F2EFE9', accent: '#E06B6B' },
    scene: 'snow',
  },
  lunar: {
    id: 'lunar',
    label: '🧧 Lunar New Year',
    colors: { bg: '#1E0E0E', text: '#F5E9D6', accent: '#E8B931' },
    scene: 'lantern',
  },
}

/** Lunar New Year's Day (Gregorian dates) */
const LUNAR_NEW_YEAR = ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23']
const DAY = 86_400_000

/** Whether today is in a holiday period, by the date in UTC+8 */
export function festivalOn(now: number): Festival | undefined {
  const tw = new Date(now + 8 * 3600_000)
  const m = tw.getUTCMonth() + 1
  const d = tw.getUTCDate()
  if (m === 12 && d >= 15 && d <= 26) return FESTIVALS.christmas
  const today = Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), d)
  for (const s of LUNAR_NEW_YEAR) {
    const diff = (today - Date.parse(`${s}T00:00:00Z`)) / DAY
    if (diff >= -7 && diff <= 15) return FESTIVALS.lunar // a week before New Year's Eve to the Lantern Festival
  }
  return undefined
}
