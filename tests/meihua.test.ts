import { describe, expect, it } from 'vitest'
import { Solar } from 'lunar-javascript'
import { beijingNowInput, equationOfTimeMinutes, getCastCalendar, parseCivilTime } from '../src/lib/calendar'
import { CLASSICAL_EXAMPLES, computeCast, createCast, exampleCast } from '../src/lib/meihua'
import { relationName } from '../src/lib/interpret'
import { DEFAULT_RULES } from '../src/lib/types'
import type { CastInput, RuleSettings } from '../src/lib/types'

const rules = (patch: Partial<RuleSettings> = {}) => ({ ...DEFAULT_RULES, ...patch })
const time = (datetime: string, patch: Partial<RuleSettings> = {}): CastInput => ({ method: 'time', datetime, options: rules(patch) })
const context = { id: 'test-cast', question: '我需要留意什么？', category: '日常' as const, createdAt: '2025-01-16T08:00:00.000Z' }

describe('《梅花易数》古籍算例', () => {
  for (const example of CLASSICAL_EXAMPLES) {
    it(`${example.name} 的年月日时、本卦、互卦、变卦、动爻与体用均一致`, () => {
      const result = computeCast(example.input)
      expect(result.calendar.yearNumber).toBe(example.expected.year)
      expect(result.calendar.monthNumber).toBe(example.expected.month)
      expect(result.calendar.dayNumber).toBe(example.expected.day)
      expect(result.calendar.timeNumber).toBe(example.expected.time)
      expect(result.hexagram.fullName).toBe(example.expected.hexagram)
      expect(result.nuclear.fullName).toBe(example.expected.nuclear)
      expect(result.changed.fullName).toBe(example.expected.changed)
      expect(result.movingLine).toBe(example.expected.movingLine)
      expect(result.body?.name).toBe(example.expected.body)
      expect(result.use?.name).toBe(example.expected.use)
    })
  }
  it('观梅占的算式是 34 余 2 为上卦、43 余 3 为下卦、43 余 1 为动爻', () => {
    const result = computeCast(CLASSICAL_EXAMPLES[0].input)
    expect(result.arithmetic.upper).toMatchObject({ total: 34, remainder: 2, result: '兑' })
    expect(result.arithmetic.lower).toMatchObject({ total: 43, remainder: 3, result: '离' })
    expect(result.arithmetic.moving).toMatchObject({ total: 43, remainder: 1, value: 1 })
    expect(result.calendar.effectiveTime).toBe('2025-01-16T16:00:00')
    expect(relationName(result)).toBe('用克体')
  })
  it('牡丹占的五爻动在上卦，故巽木为体、乾金为用', () => {
    const result = computeCast(CLASSICAL_EXAMPLES[1].input)
    expect(result.movingSide).toBe('upper')
    expect(result.body?.element).toBe('木')
    expect(result.use?.element).toBe('金')
    expect(relationName(result)).toBe('用克体')
  })
})

describe('公历、农历与起卦边界', () => {
  it('北京时间不会被额外偏移 8 小时', () => {
    const calendar = getCastCalendar('2025-01-16T16:00', rules())
    expect(calendar.effectiveTime).toBe('2025-01-16T16:00:00')
    expect(calendar.lunarYear).toBe(2024)
    expect(calendar.lunarMonth).toBe(12)
    expect(calendar.lunarDay).toBe(17)
    expect(calendar.timeBranch).toBe('申')
  })

  it('2024 甲辰年正月初一为公历 2 月 10 日', () => {
    const lunar = Solar.fromYmdHms(2024, 2, 10, 0, 0, 0).getLunar()
    expect(lunar.getYearInGanZhi()).toBe('甲辰')
    expect(lunar.getMonth()).toBe(1)
    expect(lunar.getDay()).toBe(1)
  })

  it('默认子时换日跨过农历新年，而自然日模式保留除夕日数', () => {
    const zi = getCastCalendar('2024-02-09T23:30', rules())
    const midnight = getCastCalendar('2024-02-09T23:30', rules({ dayBoundary: 'midnight' }))
    expect(zi).toMatchObject({ yearNumber: 5, monthNumber: 1, dayNumber: 1, timeNumber: 1, yearBranch: '辰' })
    expect(midnight).toMatchObject({ yearNumber: 4, monthNumber: 12, dayNumber: 30, timeNumber: 1, yearBranch: '卯' })
    expect(zi.dateAssigned.slice(0, 10)).toBe('2024-02-10')
    expect(zi.warnings.join('')).toContain('次日')
  })

  it('23:00 是明确的日界，22:59 不换日', () => {
    const before = getCastCalendar('2025-01-16T22:59', rules())
    const after = getCastCalendar('2025-01-16T23:00', rules())
    expect(before.dateAssigned.slice(0, 10)).toBe('2025-01-16')
    expect(after.dateAssigned.slice(0, 10)).toBe('2025-01-17')
    expect(before.timeBranch).toBe('亥')
    expect(after.timeBranch).toBe('子')
  })

  it('完整覆盖 24 小时的地支边界', () => {
    const expected = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 1]
    for (let hour = 0; hour < 24; hour++) {
      expect(getCastCalendar(`2025-01-16T${String(hour).padStart(2, '0')}:00`, rules({ dayBoundary: 'midnight' })).timeNumber).toBe(expected[hour])
    }
  })

  it('年支按农历新年，不按立春换年', () => {
    expect(getCastCalendar('2024-02-04T10:00', rules()).yearBranch).toBe('卯')
    expect(getCastCalendar('2024-02-10T00:00', rules()).yearBranch).toBe('辰')
  })

  it('闰月可明确选择同月数或自定义加一', () => {
    const same = getCastCalendar('2023-03-22T10:00', rules())
    const next = getCastCalendar('2023-03-22T10:00', rules({ leapMonth: 'next' }))
    expect(same).toMatchObject({ isLeapMonth: true, lunarMonth: -2, monthNumber: 2, dayNumber: 1, monthBranch: '卯' })
    expect(next).toMatchObject({ isLeapMonth: true, monthNumber: 3, monthBranch: '辰', monthElement: '土' })
    expect(next.warnings.join('')).toContain('自定义')
  })

  it('旺衰月令可以分别按农历月与节气月', () => {
    expect(getCastCalendar('2025-01-29T12:00', rules())).toMatchObject({ monthNumber: 1, monthBranch: '寅', monthElement: '木' })
    expect(getCastCalendar('2025-01-29T12:00', rules({ monthBasis: 'solar' }))).toMatchObject({ monthBranch: '丑', monthElement: '土' })
  })

  it('真太阳时先校正，再判断日界与时辰', () => {
    const calendar = getCastCalendar('2025-01-16T23:00', rules({ solarTime: 'trueSolar', longitude: 0 }))
    expect(calendar.solarCorrectionMinutes).toBeLessThan(-480)
    expect(calendar.dateAssigned.slice(0, 10)).toBe('2025-01-16')
    expect(calendar.timeNumber).toBe(8)
    expect(calendar.warnings.join('')).toContain('近似')
  })

  it('均时差近似公式的量级合理，120°E 不额外平移日界', () => {
    expect(equationOfTimeMinutes(2025, 2, 12)).toBeLessThan(-10)
    expect(equationOfTimeMinutes(2025, 2, 12)).toBeGreaterThan(-18)
    expect(equationOfTimeMinutes(2025, 11, 3)).toBeGreaterThan(13)
    expect(equationOfTimeMinutes(2025, 11, 3)).toBeLessThan(18)
    const calendar = getCastCalendar('2025-01-16T16:00', rules({ solarTime: 'trueSolar', longitude: 120 }))
    expect(calendar.effectiveTime.slice(0, 16)).toBe('2025-01-16T15:50')
  })

  it('节气月支以实际交接时刻为准，而不只看日期', () => {
    expect(getCastCalendar('2024-02-04T16:26:59', rules({ monthBasis: 'solar' })).monthBranch).toBe('丑')
    expect(getCastCalendar('2024-02-04T16:27:07', rules({ monthBasis: 'solar' })).monthBranch).toBe('寅')
    expect(getCastCalendar('2024-03-05T10:22:44', rules({ monthBasis: 'solar' })).monthBranch).toBe('寅')
    expect(getCastCalendar('2024-03-05T10:22:45', rules({ monthBasis: 'solar' })).monthBranch).toBe('卯')
  })

  it('拒绝不存在、越界或格式错误的时间和经度', () => {
    for (const invalid of ['', '2025-02-29T12:00', '2025-01-16', '1899-01-01T00:00', '2100-01-01T00:00', '2025-01-16T24:00']) expect(() => parseCivilTime(invalid)).toThrow()
    for (const longitude of [NaN, 181, -181]) expect(() => getCastCalendar('2025-01-16T16:00', rules({ solarTime: 'trueSolar', longitude }))).toThrow('经度')
    expect(beijingNowInput(new Date('2026-12-28T16:00:00.000Z'))).toBe('2026-12-29T00:00')
  })
})

describe('物数、报数、体用与本地解读', () => {
  it('两数起卦遵循页面公开的约定', () => {
    const input: CastInput = { method: 'number', datetime: '2025-01-16T16:00', upperNumber: 6, lowerNumber: 8, options: rules() }
    const result = createCast(input, context)
    expect(result.arithmetic.upper).toMatchObject({ value: 6, result: '坎' })
    expect(result.arithmetic.lower).toMatchObject({ value: 8, result: '坤' })
    expect(result.arithmetic.moving).toMatchObject({ total: 23, value: 5 })
    expect(result.hexagram.fullName).toBe('水地比')
    expect(result.changed.fullName).toBe('坤为地')
    expect(result.conventions.join('')).toContain('非唯一古法')
    expect(createCast(input, context)).toEqual(result)
  })

  it('物数起卦以物数为上卦、时数为下卦', () => {
    const result = computeCast({ method: 'object', datetime: '2025-01-16T16:00', objectNumber: 3, options: rules() })
    expect(result.hexagram.fullName).toBe('火天大有')
    expect(result.movingLine).toBe(6)
    expect(result.body?.name).toBe('乾')
    expect(result.use?.name).toBe('离')
    expect(result.changed.fullName).toBe('雷天大壮')
  })

  it('覆盖 64 卦与各时辰的体用划分', () => {
    let count = 0
    for (let upper = 1; upper <= 8; upper++) for (let lower = 1; lower <= 8; lower++) {
      const input: CastInput = { method: 'number', datetime: '2025-01-16T04:00', upperNumber: upper, lowerNumber: lower, options: rules({ dayBoundary: 'midnight' }) }
      for (let hour = 0; hour < 24; hour += 2) {
        const current = computeCast({ ...input, datetime: `2025-01-16T${String(hour).padStart(2, '0')}:00` })
        expect(current.movingSide).toBe(current.movingLine <= 3 ? 'lower' : 'upper')
        expect(current.body?.id).toBe(current.movingLine <= 3 ? upper : lower)
        expect(current.use?.id).toBe(current.movingLine <= 3 ? lower : upper)
        count++
      }
    }
    expect(count).toBe(64 * 12)
  })

  it('余六是上爻单独变化，不是六爻皆动', () => {
    const result = createCast({ method: 'number', datetime: '2025-01-16T04:00', upperNumber: 1, lowerNumber: 8, options: rules() }, context)
    expect(result.hexagram.fullName).toBe('天地否')
    expect(result.movingLine).toBe(6)
    expect(result.changed.fullName).toBe('泽地萃')
    expect(result.changingLines).toEqual([6])
    expect(result.movingSide).toBe('upper')
    expect(result.body?.name).toBe('坤')
    expect(result.use?.name).toBe('乾') // 用卦取自本卦，不能直接替换成变后的兑卦
    expect(result.bodyUseMode).toBe('normal')
    expect(relationName(result)).toBe('体生用')
  })

  it('结果本地解读完整，医疗和投资问题有明确边界', () => {
    const medical = createCast(time('2025-01-16T16:00'), { ...context, question: '这次治疗我应该注意什么？' })
    const finance = createCast(time('2025-01-16T16:00'), { ...context, question: '要不要投资股票？' })
    expect(medical.reading.notices.join('')).toContain('医疗')
    expect(finance.reading.notices.join('')).toContain('专业意见')
    expect(medical.reading.actions.length).toBeGreaterThanOrEqual(2)
    expect(medical.reading.actions.length).toBeLessThanOrEqual(3)
    expect(medical.reading.movingText.text.length).toBeGreaterThan(0)
    expect(() => createCast(time('2025-01-16T16:00'), { ...context, question: '字'.repeat(201) })).toThrow('200')
  })

  it('示例始终被明确标为算例，输入不改变共享默认配置', () => {
    const record = exampleCast('example-test')
    expect(record.id).toBe('example-test')
    expect(record.hexagram.fullName).toBe('泽火革')
    expect(record.changed.fullName).toBe('泽山咸')
    expect(DEFAULT_RULES.dayBoundary).toBe('zi')
  })
})
