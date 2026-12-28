import { describe, expect, it } from 'vitest'
import { getCastCalendar, parseCivilTime } from '../src/lib/calendar'
import { DEFAULT_RULES } from '../src/lib/types'

describe('历法集成缺陷回归', () => {
  it('子时跨农历日不能把节气月支一并提前到次日', () => {
    const calendar = getCastCalendar('2024-02-03T23:00', { ...DEFAULT_RULES, monthBasis: 'solar' })
    expect(calendar.dateAssigned.slice(0, 10)).toBe('2024-02-04')
    expect(calendar.monthBranch).toBe('丑')
  })
  it('完整拒绝时区后缀、尾部字符和换行', () => {
    for (const value of ['2025-01-16T16:00oops', '2025-01-16T16:00+00:00', '2025-01-16T16:00\n', '2025-01-16T16:00 ']) expect(() => parseCivilTime(value)).toThrow('完整')
  })
})
