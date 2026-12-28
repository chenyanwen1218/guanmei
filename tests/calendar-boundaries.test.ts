import { describe, expect, it } from 'vitest'
import { beijingNowInput, equationOfTimeMinutes, getCastCalendar, parseCivilTime } from '../src/lib/calendar'
import { computeCast } from '../src/lib/meihua'
import { DEFAULT_RULES, type CastCalendar, type RuleSettings } from '../src/lib/types'

// 固定预期不调用被测实现或 lunar-javascript 来生成。
// 公历/农历日期独立核对香港天文台每日公农历对照：
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T1901c.txt
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2023c.txt
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2024c.txt
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2025c.txt
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2033c.txt
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2099c.txt
// 节气时刻锁定本版既有选定历表；验证交接两侧及规则交叉，不宣称秒级天文精度。

const rules = (patch: Partial<RuleSettings> = {}): RuleSettings => ({ ...DEFAULT_RULES, ...patch })
const calendar = (datetime: string, patch: Partial<RuleSettings> = {}): CastCalendar => getCastCalendar(datetime, rules(patch))
const assignedDate = (result: CastCalendar): string => result.dateAssigned.slice(0, 10)
const clockMilliseconds = (datetime: string): number => Date.parse(`${datetime}Z`)

const lunarFixtures = [
  { input: '1901-01-01T12:00', year: 1900, branch: '子', yearNumber: 1, month: 11, day: 11, monthBranch: '子', label: '庚子年 · 农历冬月十一' },
  { input: '2023-01-22T12:00', year: 2023, branch: '卯', yearNumber: 4, month: 1, day: 1, monthBranch: '寅', label: '癸卯年 · 农历正月初一' },
  { input: '2023-02-20T12:00', year: 2023, branch: '卯', yearNumber: 4, month: 2, day: 1, monthBranch: '卯', label: '癸卯年 · 农历二月初一' },
  { input: '2023-03-22T12:00', year: 2023, branch: '卯', yearNumber: 4, month: -2, day: 1, monthBranch: '卯', label: '癸卯年 · 农历闰二月初一' },
  { input: '2023-04-20T12:00', year: 2023, branch: '卯', yearNumber: 4, month: 3, day: 1, monthBranch: '辰', label: '癸卯年 · 农历三月初一' },
  { input: '2024-01-01T12:00', year: 2023, branch: '卯', yearNumber: 4, month: 11, day: 20, monthBranch: '子', label: '癸卯年 · 农历冬月二十' },
  { input: '2024-02-09T12:00', year: 2023, branch: '卯', yearNumber: 4, month: 12, day: 30, monthBranch: '丑', label: '癸卯年 · 农历腊月三十' },
  { input: '2024-02-10T12:00', year: 2024, branch: '辰', yearNumber: 5, month: 1, day: 1, monthBranch: '寅', label: '甲辰年 · 农历正月初一' },
  { input: '2024-02-29T12:00', year: 2024, branch: '辰', yearNumber: 5, month: 1, day: 20, monthBranch: '寅', label: '甲辰年 · 农历正月二十' },
  { input: '2025-01-28T12:00', year: 2024, branch: '辰', yearNumber: 5, month: 12, day: 29, monthBranch: '丑', label: '甲辰年 · 农历腊月廿九' },
  { input: '2025-01-29T12:00', year: 2025, branch: '巳', yearNumber: 6, month: 1, day: 1, monthBranch: '寅', label: '乙巳年 · 农历正月初一' },
  { input: '2025-07-25T12:00', year: 2025, branch: '巳', yearNumber: 6, month: -6, day: 1, monthBranch: '未', label: '乙巳年 · 农历闰六月初一' },
  { input: '2025-08-23T12:00', year: 2025, branch: '巳', yearNumber: 6, month: 7, day: 1, monthBranch: '申', label: '乙巳年 · 农历七月初一' },
  { input: '2033-12-22T12:00', year: 2033, branch: '丑', yearNumber: 2, month: -11, day: 1, monthBranch: '子', label: '癸丑年 · 农历闰冬月初一' },
  { input: '2099-12-31T12:00', year: 2099, branch: '未', yearNumber: 8, month: 11, day: 20, monthBranch: '子', label: '己未年 · 农历冬月二十' },
] as const

describe('独立公历农历固定样例', () => {
  it.each(lunarFixtures)('$input 对应独立年历的年、月、日与地支', (fixture) => {
    const result = calendar(fixture.input, { dayBoundary: 'midnight' })
    expect(result).toMatchObject({
      inputTime: fixture.input,
      effectiveTime: `${fixture.input}:00`,
      dateAssigned: `${fixture.input}:00`,
      lunarYear: fixture.year,
      lunarMonth: fixture.month,
      lunarDay: fixture.day,
      yearBranch: fixture.branch,
      yearNumber: fixture.yearNumber,
      monthNumber: Math.abs(fixture.month),
      dayNumber: fixture.day,
      monthBranch: fixture.monthBranch,
      lunarLabel: fixture.label,
      isLeapMonth: fixture.month < 0,
      timeNumber: 7,
      timeBranch: '午',
      solarCorrectionMinutes: 0,
    })
  })

  it('立春换节气月，却不能因此提前更换农历年支与月日', () => {
    const springMonth = { dayBoundary: 'midnight', monthBasis: 'solar' } as const
    expect(calendar('2024-02-04T16:30', springMonth)).toMatchObject({
      lunarYear: 2023, lunarMonth: 12, lunarDay: 25,
      yearBranch: '卯', yearNumber: 4, monthBranch: '寅', monthElement: '木',
    })
    expect(calendar('2024-02-09T16:30', springMonth)).toMatchObject({
      lunarYear: 2023, lunarMonth: 12, lunarDay: 30, yearBranch: '卯',
    })
    expect(calendar('2024-02-10T16:30', springMonth)).toMatchObject({
      lunarYear: 2024, lunarMonth: 1, lunarDay: 1, yearBranch: '辰', yearNumber: 5, monthBranch: '寅',
    })
  })
})

describe('子时、自然日与农历月首边界', () => {
  const transitions = [
    {
      before: { input: '2024-02-09T23:59', date: '2024-02-09', year: 2023, month: 12, day: 30, branch: '卯' },
      after: { input: '2024-02-10T00:00', date: '2024-02-10', year: 2024, month: 1, day: 1, branch: '辰' },
    },
    {
      before: { input: '2024-02-29T23:59', date: '2024-02-29', year: 2024, month: 1, day: 20, branch: '辰' },
      after: { input: '2024-03-01T00:00', date: '2024-03-01', year: 2024, month: 1, day: 21, branch: '辰' },
    },
    {
      before: { input: '2023-03-21T23:59', date: '2023-03-21', year: 2023, month: 2, day: 30, branch: '卯' },
      after: { input: '2023-03-22T00:00', date: '2023-03-22', year: 2023, month: -2, day: 1, branch: '卯' },
    },
    {
      before: { input: '2023-04-19T23:59', date: '2023-04-19', year: 2023, month: -2, day: 29, branch: '卯' },
      after: { input: '2023-04-20T00:00', date: '2023-04-20', year: 2023, month: 3, day: 1, branch: '卯' },
    },
    {
      before: { input: '2025-08-22T23:59', date: '2025-08-22', year: 2025, month: -6, day: 29, branch: '巳' },
      after: { input: '2025-08-23T00:00', date: '2025-08-23', year: 2025, month: 7, day: 1, branch: '巳' },
    },
  ] as const

  it.each(transitions)('$before.input → $after.input：自然日 00:00 换日，子时 23:00 已取下一农历日', ({ before, after }) => {
    const naturalBefore = calendar(before.input, { dayBoundary: 'midnight' })
    const naturalAfter = calendar(after.input, { dayBoundary: 'midnight' })
    expect(naturalBefore).toMatchObject({
      effectiveTime: `${before.input}:00`, dateAssigned: `${before.input}:00`,
      lunarYear: before.year, lunarMonth: before.month, lunarDay: before.day,
      yearBranch: before.branch, timeNumber: 1, timeBranch: '子',
    })
    expect(naturalAfter).toMatchObject({
      effectiveTime: `${after.input}:00`, dateAssigned: `${after.input}:00`,
      lunarYear: after.year, lunarMonth: after.month, lunarDay: after.day,
      yearBranch: after.branch, timeNumber: 1, timeBranch: '子',
    })
    expect(naturalBefore.warnings.join('')).not.toContain('次日')
    if (before.month < 0) expect(naturalBefore.warnings.join('')).toContain('闰月')
    else expect(naturalBefore.warnings).toEqual([])
    if (after.month < 0) expect(naturalAfter.warnings.join('')).toContain('闰月')
    else expect(naturalAfter.warnings).toEqual([])
    const inputAtZi = `${before.date}T23:00`
    const zi = calendar(inputAtZi, { dayBoundary: 'zi' })
    expect(zi).toMatchObject({
      inputTime: inputAtZi, effectiveTime: `${inputAtZi}:00`, dateAssigned: `${after.date}T23:00:00`,
      lunarYear: after.year, lunarMonth: after.month, lunarDay: after.day,
      yearBranch: after.branch, timeNumber: 1, timeBranch: '子',
    })
    expect(zi.warnings.join('')).toContain('次日')
    const beforeZi = calendar(`${before.date}T22:59`, { dayBoundary: 'zi' })
    expect(assignedDate(beforeZi)).toBe(before.date)
    expect(beforeZi).toMatchObject({ lunarYear: before.year, lunarMonth: before.month, lunarDay: before.day, timeNumber: 12, timeBranch: '亥' })
    expect(beforeZi.warnings.join('')).not.toContain('次日')
    if (before.month < 0) expect(beforeZi.warnings.join('')).toContain('闰月')
    else expect(beforeZi.warnings).toEqual([])
  })

  const timeBoundaries = [
    { before: '00:59', after: '01:00', beforeNumber: 1, afterNumber: 2, beforeBranch: '子', afterBranch: '丑' },
    { before: '02:59', after: '03:00', beforeNumber: 2, afterNumber: 3, beforeBranch: '丑', afterBranch: '寅' },
    { before: '04:59', after: '05:00', beforeNumber: 3, afterNumber: 4, beforeBranch: '寅', afterBranch: '卯' },
    { before: '06:59', after: '07:00', beforeNumber: 4, afterNumber: 5, beforeBranch: '卯', afterBranch: '辰' },
    { before: '08:59', after: '09:00', beforeNumber: 5, afterNumber: 6, beforeBranch: '辰', afterBranch: '巳' },
    { before: '10:59', after: '11:00', beforeNumber: 6, afterNumber: 7, beforeBranch: '巳', afterBranch: '午' },
    { before: '12:59', after: '13:00', beforeNumber: 7, afterNumber: 8, beforeBranch: '午', afterBranch: '未' },
    { before: '14:59', after: '15:00', beforeNumber: 8, afterNumber: 9, beforeBranch: '未', afterBranch: '申' },
    { before: '16:59', after: '17:00', beforeNumber: 9, afterNumber: 10, beforeBranch: '申', afterBranch: '酉' },
    { before: '18:59', after: '19:00', beforeNumber: 10, afterNumber: 11, beforeBranch: '酉', afterBranch: '戌' },
    { before: '20:59', after: '21:00', beforeNumber: 11, afterNumber: 12, beforeBranch: '戌', afterBranch: '亥' },
    { before: '22:59', after: '23:00', beforeNumber: 12, afterNumber: 1, beforeBranch: '亥', afterBranch: '子' },
  ] as const

  it.each(timeBoundaries)('$before → $after 在偶数整点换时支，午夜模式不换日', (fixture) => {
    const before = calendar(`2025-01-16T${fixture.before}`, { dayBoundary: 'midnight' })
    const after = calendar(`2025-01-16T${fixture.after}`, { dayBoundary: 'midnight' })
    expect(before).toMatchObject({ timeNumber: fixture.beforeNumber, timeBranch: fixture.beforeBranch, lunarDay: 17, dateAssigned: `2025-01-16T${fixture.before}:00` })
    expect(after).toMatchObject({ timeNumber: fixture.afterNumber, timeBranch: fixture.afterBranch, lunarDay: 17, dateAssigned: `2025-01-16T${fixture.after}:00` })
  })

  it('子时跨农历年首的约定进入实际起卦算式', () => {
    const zi = computeCast({ method: 'time', datetime: '2024-02-09T23:00', options: rules() })
    const natural = computeCast({ method: 'time', datetime: '2024-02-09T23:00', options: rules({ dayBoundary: 'midnight' }) })
    expect(zi.arithmetic.upper).toMatchObject({ expression: '5 + 1 + 1', total: 7 })
    expect(zi.arithmetic.lower.total).toBe(8)
    expect(zi.arithmetic.moving.total).toBe(8)
    expect(natural.arithmetic.upper).toMatchObject({ expression: '4 + 12 + 30', total: 46 })
    expect(natural.arithmetic.lower.total).toBe(47)
    expect(natural.arithmetic.moving.total).toBe(47)
  })
})

describe('闰月首尾与自定义计数', () => {
  const leapRanges = [
    { first: '2023-03-22T12:00', last: '2023-04-19T12:00', month: -2, number: 2, branch: '卯', nextBranch: '辰', nextElement: '土' },
    { first: '2025-07-25T12:00', last: '2025-08-22T12:00', month: -6, number: 6, branch: '未', nextBranch: '申', nextElement: '金' },
    { first: '2033-12-22T12:00', last: '2034-01-19T12:00', month: -11, number: 11, branch: '子', nextBranch: '丑', nextElement: '土' },
  ] as const

  it.each(leapRanges)('闰月首尾都识别为负月号，same 与 next 有独立固定预期', (fixture) => {
    for (const input of [fixture.first, fixture.last]) {
      const same = calendar(input, { dayBoundary: 'midnight', leapMonth: 'same' })
      const next = calendar(input, { dayBoundary: 'midnight', leapMonth: 'next' })
      expect(same).toMatchObject({ lunarMonth: fixture.month, monthNumber: fixture.number, monthBranch: fixture.branch, isLeapMonth: true })
      expect(next).toMatchObject({ lunarMonth: fixture.month, monthNumber: fixture.number + 1, monthBranch: fixture.nextBranch, monthElement: fixture.nextElement, isLeapMonth: true })
      expect(same.warnings.join('')).toContain('同月数')
      expect(next.warnings.join('')).toContain('自定义')
    }
  })

  it('闰月最后一日进入下一普通月时，next 不得继续加一', () => {
    expect(calendar('2023-04-19T23:00', { leapMonth: 'next' })).toMatchObject({
      lunarYear: 2023, lunarMonth: 3, lunarDay: 1, monthNumber: 3, monthBranch: '辰', isLeapMonth: false,
    })
    expect(calendar('2025-08-22T23:00', { leapMonth: 'next' })).toMatchObject({
      lunarYear: 2025, lunarMonth: 7, lunarDay: 1, monthNumber: 7, monthBranch: '申', isLeapMonth: false,
    })
  })

  it('非闰月不受 next 影响，约定选择不被修改', () => {
    const options = rules({ leapMonth: 'next' })
    const before = { ...options }
    const result = getCastCalendar('2024-02-10T12:00', options)
    expect(result).toMatchObject({ lunarMonth: 1, monthNumber: 1, monthBranch: '寅', isLeapMonth: false })
    expect(result.rules).toEqual(options)
    expect(result.rules).not.toBe(options)
    expect(options).toEqual(before)
    expect(result.warnings).toEqual([])
  })

  it('闰月计数约定只改变公开的月数与月支，不改变农历原始月日', () => {
    const input = { method: 'time' as const, datetime: '2023-03-22T10:00', options: rules({ dayBoundary: 'midnight' }) }
    const same = computeCast(input)
    const next = computeCast({ ...input, options: { ...input.options, leapMonth: 'next' } })
    expect(same.calendar).toMatchObject({ lunarMonth: -2, lunarDay: 1, monthNumber: 2 })
    expect(next.calendar).toMatchObject({ lunarMonth: -2, lunarDay: 1, monthNumber: 3 })
    expect(same.arithmetic.upper.total).toBe(7)
    expect(same.arithmetic.lower.total).toBe(13)
    expect(next.arithmetic.upper.total).toBe(8)
    expect(next.arithmetic.lower.total).toBe(14)
  })
})

describe('节气时刻与子时换日相互独立', () => {
  const solarTransitions = [
    { name: '立春', before: '2024-02-04T16:26:59', after: '2024-02-04T16:27:07', beforeBranch: '丑', afterBranch: '寅', beforeElement: '土', afterElement: '木', lunarDay: 25 },
    { name: '惊蛰', before: '2024-03-05T10:22:44', after: '2024-03-05T10:22:45', beforeBranch: '寅', afterBranch: '卯', beforeElement: '木', afterElement: '木', lunarDay: 25 },
  ] as const

  it.each(solarTransitions)('$name 在固定历表交接点两侧换月支，不等待公历午夜', (fixture) => {
    const before = calendar(fixture.before, { dayBoundary: 'midnight', monthBasis: 'solar' })
    const after = calendar(fixture.after, { dayBoundary: 'midnight', monthBasis: 'solar' })
    expect(before).toMatchObject({ monthBranch: fixture.beforeBranch, monthElement: fixture.beforeElement, lunarDay: fixture.lunarDay })
    expect(after).toMatchObject({ monthBranch: fixture.afterBranch, monthElement: fixture.afterElement, lunarDay: fixture.lunarDay })
    expect(assignedDate(before)).toBe(fixture.before.slice(0, 10))
    expect(assignedDate(after)).toBe(fixture.after.slice(0, 10))
  })

  it('23:00 子时换取次日农历日，不能把实际时刻移到次日判定立春', () => {
    const result = calendar('2024-02-03T23:00', { dayBoundary: 'zi', monthBasis: 'solar' })
    expect(result).toMatchObject({
      effectiveTime: '2024-02-03T23:00:00', dateAssigned: '2024-02-04T23:00:00',
      lunarYear: 2023, lunarMonth: 12, lunarDay: 25,
      yearBranch: '卯', timeNumber: 1, timeBranch: '子', monthBranch: '丑', monthElement: '土',
    })
  })

  it('立春之后的子时已换农历日，但年支仍在正月初一才换', () => {
    const result = calendar('2024-02-04T23:00', { dayBoundary: 'zi', monthBasis: 'solar' })
    expect(result).toMatchObject({
      lunarYear: 2023, lunarMonth: 12, lunarDay: 26, yearBranch: '卯', yearNumber: 4,
      monthBranch: '寅', monthElement: '木', timeNumber: 1,
    })
  })
})

describe('北京时间 UTC+8 的独立时间预期', () => {
  it('当地钟面 00:00 的前一 UTC 时刻是前一日 16:00，保留输入秒数', () => {
    expect(parseCivilTime('2024-02-10T00:00:37')).toEqual({
      year: 2024, month: 2, day: 10, hour: 0, minute: 0, second: 37,
      utc: Date.UTC(2024, 1, 9, 16, 0, 37),
    })
    expect(calendar('2024-02-10T00:00:37', { dayBoundary: 'midnight' })).toMatchObject({
      inputTime: '2024-02-10T00:00:37', effectiveTime: '2024-02-10T00:00:37',
      dateAssigned: '2024-02-10T00:00:37', lunarLabel: '甲辰年 · 农历正月初一', timeNumber: 1,
    })
  })

  it.each([
    { utc: '2024-02-09T15:59:59.000Z', expected: '2024-02-09T23:59' },
    { utc: '2024-02-09T16:00:00.000Z', expected: '2024-02-10T00:00' },
    { utc: '2024-12-31T16:00:00.000Z', expected: '2025-01-01T00:00' },
  ])('UTC $utc 的北京时间钟面是 $expected', ({ utc, expected }) => {
    expect(beijingNowInput(new Date(utc))).toBe(expected)
  })
})

describe('真太阳时先校正再定日界、农历年与时辰', () => {
  it.each(['2025-04-15', '2025-06-13'])('%s 在均时差零点附近，东经120°E 仅做不足一分钟的近似校正', (date) => {
    const input = `${date}T12:00`
    const correction = equationOfTimeMinutes(2025, Number(date.slice(5, 7)), Number(date.slice(8, 10)))
    expect(Math.abs(correction)).toBeLessThan(1)
    const result = calendar(input, { solarTime: 'trueSolar', longitude: 120 })
    expect(Math.abs(result.solarCorrectionMinutes)).toBeLessThan(1)
    expect(Math.abs((clockMilliseconds(result.effectiveTime) - clockMilliseconds(input)) / 1000)).toBeLessThan(60)
    expect(assignedDate(result)).toBe(date)
    expect(result).toMatchObject({ timeNumber: 7, timeBranch: '午' })
  })

  it('同一日期经度相差两度，校正后的钟面相差八分钟', () => {
    const input = '2025-04-15T12:00'
    const west = calendar(input, { solarTime: 'trueSolar', longitude: 119 })
    const east = calendar(input, { solarTime: 'trueSolar', longitude: 121 })
    expect(Math.abs((clockMilliseconds(west.effectiveTime) - clockMilliseconds(input)) / 1000 + 240)).toBeLessThan(60)
    expect(Math.abs((clockMilliseconds(east.effectiveTime) - clockMilliseconds(input)) / 1000 - 240)).toBeLessThan(60)
    expect((clockMilliseconds(east.effectiveTime) - clockMilliseconds(west.effectiveTime)) / 60_000).toBe(8)
  })

  it('北京时间 23:00 校正回亥时，不得先换到农历新年', () => {
    const input = '2024-02-09T23:00'
    for (const dayBoundary of ['zi', 'midnight'] as const) {
      const result = calendar(input, { solarTime: 'trueSolar', longitude: 120, dayBoundary })
      expect(result.effectiveTime.startsWith('2024-02-09T22:45:')).toBe(true)
      expect(assignedDate(result)).toBe('2024-02-09')
      expect(result).toMatchObject({
        lunarYear: 2023, lunarMonth: 12, lunarDay: 30,
        yearBranch: '卯', yearNumber: 4, timeNumber: 12, timeBranch: '亥',
      })
      expect(result.solarCorrectionMinutes).toBeGreaterThan(-15)
      expect(result.solarCorrectionMinutes).toBeLessThan(-13)
      expect(result.warnings.join('')).not.toContain('次日')
      expect(result.warnings.join('')).toContain('并非精密天文历法')
    }
  })

  it('北京时间 22:59 校正到 23:12，才按子时约定进入正月初一', () => {
    const result = calendar('2024-02-09T22:59', { solarTime: 'trueSolar', longitude: 127 })
    expect(result.effectiveTime.startsWith('2024-02-09T23:12:')).toBe(true)
    expect(assignedDate(result)).toBe('2024-02-10')
    expect(result).toMatchObject({
      lunarYear: 2024, lunarMonth: 1, lunarDay: 1,
      yearBranch: '辰', yearNumber: 5, timeNumber: 1, timeBranch: '子',
    })
    expect(result.solarCorrectionMinutes).toBeGreaterThan(13)
    expect(result.solarCorrectionMinutes).toBeLessThan(14)
    expect(result.warnings.join('')).toContain('次日')
    expect(result.warnings.join('')).toContain('近似真太阳时')
  })

  it('输入已是正月初一子时，负经度校正须先回到除夕申时', () => {
    const result = calendar('2024-02-10T00:05', { solarTime: 'trueSolar', longitude: 0 })
    expect(result.effectiveTime.startsWith('2024-02-09T15:50:')).toBe(true)
    expect(assignedDate(result)).toBe('2024-02-09')
    expect(result).toMatchObject({
      lunarYear: 2023, lunarMonth: 12, lunarDay: 30,
      yearBranch: '卯', yearNumber: 4, timeNumber: 9, timeBranch: '申',
    })
  })

  it('真太阳时回跨公历年首，农历年、月日也按校正后的公历日期重算', () => {
    const result = calendar('2024-01-01T00:01', { solarTime: 'trueSolar', longitude: 0 })
    expect(result.effectiveTime.startsWith('2023-12-31T15:57:')).toBe(true)
    expect(assignedDate(result)).toBe('2023-12-31')
    expect(result).toMatchObject({ lunarYear: 2023, lunarMonth: 11, lunarDay: 19, yearBranch: '卯', timeNumber: 9, timeBranch: '申' })
  })

  it('真太阳时回跨闰年二月二十九日，不错误保留三月一日的农历日', () => {
    const result = calendar('2024-03-01T00:05', { solarTime: 'trueSolar', longitude: 0 })
    expect(result.effectiveTime.startsWith('2024-02-29T15:52:')).toBe(true)
    expect(assignedDate(result)).toBe('2024-02-29')
    expect(result).toMatchObject({ lunarYear: 2024, lunarMonth: 1, lunarDay: 20, yearBranch: '辰', timeNumber: 9, timeBranch: '申' })
  })

  it('真太阳时先校正到实际钟面，再判断是否越过节气交接点', () => {
    // 2024-02-04 均时差约 -14.08 分钟，121°E 的经度校正约 +4 分钟。
    // 独立钟面计算：总校正约 -10.08 分钟，反推 16:37:11 / 16:37:12
    // 分别在固定立春点 16:27:07 之前 / 之后；不从被测函数生成预期。
    const before = calendar('2024-02-04T16:37:11', { dayBoundary: 'midnight', monthBasis: 'solar', solarTime: 'trueSolar', longitude: 121 })
    const after = calendar('2024-02-04T16:37:12', { dayBoundary: 'midnight', monthBasis: 'solar', solarTime: 'trueSolar', longitude: 121 })
    expect(before.effectiveTime).toBe('2024-02-04T16:27:06')
    expect(after.effectiveTime).toBe('2024-02-04T16:27:07')
    expect(before.monthBranch).toBe('丑')
    expect(after.monthBranch).toBe('寅')
    expect(before.lunarYear).toBe(2023)
    expect(after.lunarYear).toBe(2023)
  })

  it('经度正负端点均合法，可跨自然日而不额外加减 UTC+8', () => {
    const input = '2025-04-15T22:00:30'
    const west = calendar(input, { solarTime: 'trueSolar', longitude: -180 })
    const east = calendar(input, { solarTime: 'trueSolar', longitude: 180 })
    expect(west.effectiveTime).toMatch(/^2025-04-15T02:00:/)
    expect(east.effectiveTime).toMatch(/^2025-04-16T02:00:/)
    expect(west).toMatchObject({ timeNumber: 2, timeBranch: '丑' })
    expect(east).toMatchObject({ timeNumber: 2, timeBranch: '丑' })
    expect((clockMilliseconds(east.effectiveTime) - clockMilliseconds(west.effectiveTime)) / 3_600_000).toBe(24)
    expect(assignedDate(west)).toBe('2025-04-15')
    expect(assignedDate(east)).toBe('2025-04-16')
  })
})

describe('历法范围与非法输入', () => {
  it.each([
    { input: '1901-01-01T00:00', utc: Date.UTC(1900, 11, 31, 16, 0, 0), year: 1900 },
    { input: '2099-12-31T23:59:59', utc: Date.UTC(2099, 11, 31, 15, 59, 59), year: 2099 },
  ])('支持公开输入范围的首尾 $input，而不是仅限农历同年', (fixture) => {
    expect(parseCivilTime(fixture.input).utc).toBe(fixture.utc)
    const result = calendar(fixture.input, { dayBoundary: 'midnight' })
    expect(result.lunarYear).toBe(fixture.year)
    expect(result.inputTime).toBe(fixture.input)
    expect(result.solarCorrectionMinutes).toBe(0)
  })

  it('2099 年最后一日子时可按约定赋给下一公历日期，不因输入合法而误拒', () => {
    const result = calendar('2099-12-31T23:59:59')
    expect(result.effectiveTime).toBe('2099-12-31T23:59:59')
    expect(result.dateAssigned).toBe('2100-01-01T23:59:59')
    expect(result).toMatchObject({ lunarYear: 2099, lunarMonth: 11, lunarDay: 21, timeNumber: 1 })
  })

  it.each(['1904-02-29T12:00', '2000-02-29T12:00', '2024-02-29T12:00'])('接受范围内的公历闰日 %s', (input) => {
    expect(parseCivilTime(input)).toMatchObject({ month: 2, day: 29, hour: 12, second: 0 })
  })

  it.each(['', '2025-01-16', '2025/01/16T16:00', '2025-1-16T16:00', '2025-01-16T9:00',
    '2025-01-16T24:00', '2025-01-16T12:60', '2025-01-16T12:00:60',
    '2025-00-16T12:00', '2025-13-16T12:00', '2025-01-00T12:00', '2025-04-31T12:00',
    '2023-02-29T12:00', '2025-02-29T12:00', '2025-01-32T12:00',
    '1900-12-31T23:59', '2100-01-01T00:00'])('拒绝非法日期、钟面或超范围输入 %j', (input) => {
    expect(() => parseCivilTime(input)).toThrow(RangeError)
  })

  it.each(['2025-01-16T16:00oops', '2025-01-16T16:00+00:00', '2025-01-16T16:00Z', '2025-01-16T16:00\n'])('拒绝完整日期时间之外的后缀、时区声明或换行 %j', (input) => {
    expect(() => parseCivilTime(input)).toThrow(RangeError)
    expect(() => calendar(input)).toThrow(RangeError)
  })

  it.each([
    { patch: { dayBoundary: 'noon' as RuleSettings['dayBoundary'] }, error: /日界规则/ },
    { patch: { leapMonth: 'addTwo' as RuleSettings['leapMonth'] }, error: /闰月规则/ },
    { patch: { monthBasis: 'civil' as RuleSettings['monthBasis'] }, error: /月令规则/ },
    { patch: { solarTime: 'utc' as RuleSettings['solarTime'] }, error: /时间换算方式/ },
  ])('拒绝未知规则 $patch，不静默采用默认约定', ({ patch, error }) => {
    expect(() => getCastCalendar('2025-01-16T12:00', rules(patch))).toThrow(RangeError)
    expect(() => getCastCalendar('2025-01-16T12:00', rules(patch))).toThrow(error)
  })

  it.each([NaN, Infinity, -Infinity, 180.001, -180.001])('拒绝非法经度 %s', (longitude) => {
    expect(() => calendar('2025-04-15T12:00', { solarTime: 'trueSolar', longitude })).toThrow(RangeError)
    expect(() => calendar('2025-04-15T12:00', { solarTime: 'beijing', longitude })).toThrow('经度')
  })

  it.each(['1901-01-01T00:00', '2099-12-31T23:30'])('校正后的公历年也须在范围内：%s', (input) => {
    const longitude = input.startsWith('1901') ? -180 : 180
    expect(() => calendar(input, { solarTime: 'trueSolar', longitude })).toThrow(RangeError)
    expect(() => calendar(input, { solarTime: 'trueSolar', longitude })).toThrow('换算后的日期')
  })
})
