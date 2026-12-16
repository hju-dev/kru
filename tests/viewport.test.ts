import { describe, expect, it } from 'vitest'
import { forcedHeight } from '../src/lib/viewport'

const mini = { standalone: true, screenWidth: 375, screenHeight: 812 }

describe('the short window on an iPhone home-screen app', () => {
  it('gives a sideways phone its full height back', () => {
    expect(forcedHeight({ ...mini, innerWidth: 812, innerHeight: 325 })).toBe(375)
  })
  it('does the same upright', () => {
    expect(forcedHeight({ ...mini, innerWidth: 375, innerHeight: 762 })).toBe(812)
  })
  it('leaves a full-size window alone', () => {
    expect(forcedHeight({ ...mini, innerWidth: 812, innerHeight: 375 })).toBe(0)
  })
  it('leaves Safari and a keyboard alone', () => {
    expect(forcedHeight({ ...mini, standalone: false, innerWidth: 812, innerHeight: 325 })).toBe(0)
    expect(forcedHeight({ ...mini, innerWidth: 375, innerHeight: 450 })).toBe(0)
  })
})
