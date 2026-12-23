// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { recordSlideSeen, slidesProgressKey, slidesViewed } from './slideProgress.ts'

afterEach(() => window.localStorage.clear())

describe('slide progress', () => {
  const key = slidesProgressKey('progress-1', 'slides-1')

  it('starts at nothing viewed', () => {
    expect(slidesViewed(key)).toEqual({ seen: 0, total: 0, percent: 0 })
  })

  it('counts each slide once and keeps it for the next visit', () => {
    recordSlideSeen(key, 1, 4)
    recordSlideSeen(key, 2, 4)
    expect(recordSlideSeen(key, 2, 4)).toEqual({ seen: 2, total: 4, percent: 50 })
    expect(slidesViewed(key)).toEqual({ seen: 2, total: 4, percent: 50 })
  })

  it('reaches 100% only when every slide has been opened', () => {
    recordSlideSeen(key, 1, 2)
    expect(recordSlideSeen(key, 2, 2).percent).toBe(100)
  })

  it('keeps each mentee module and material apart', () => {
    recordSlideSeen(key, 1, 2)
    expect(slidesViewed(slidesProgressKey('progress-2', 'slides-1')).seen).toBe(0)
  })
})
