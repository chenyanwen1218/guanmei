import { afterEach, describe, expect, it, vi } from 'vitest'
import { summarizeRecords } from '../src/lib/insights'
import { createCast } from '../src/lib/meihua'
import { DEFAULT_RULES, type CastRecord } from '../src/lib/types'

const privateQuestion = '私密问题：这是不应出现在摘要中的个人文字'
const privateNote = '私密笔记：这是不应出现在提醒中的个人文字'
const baseRecord = createCast(
  { method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES } },
  { id: 'private-record-id', question: privateQuestion, category: '日常', createdAt: '2025-01-16T08:00:00.000Z' },
)

function record(overrides: Partial<CastRecord> = {}): CastRecord {
  return { ...baseRecord, ...overrides }
}

function categoryCounts(counts: Partial<Record<CastRecord['category'], number>> = {}) {
  return ['日常', '工作', '关系', '选择', '学业'].map((category) => ({
    category,
    count: counts[category as CastRecord['category']] || 0,
  }))
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('实际卦记摘要', () => {
  it('空卦记返回零值和明确的空状态提醒，不伪造统计', () => {
    expect(summarizeRecords([])).toEqual({
      totalRecords: 0,
      bookmarkedCount: 0,
      reviewedCount: 0,
      noteCount: 0,
      unreviewedCount: 0,
      bookmarkedUnreviewedCount: 0,
      validDateCount: 0,
      invalidDateCount: 0,
      earliestCreatedAt: null,
      latestCreatedAt: null,
      categories: categoryCounts(),
      reflectionCounts: { helpful: 0, observing: 0, notApplicable: 0, noReflection: 0 },
      reminders: [{ kind: 'empty-history', count: 0, text: '还没有卦记。起卦后，可以在事后补记观察。' }],
      notice: '仅统计本地卦记与用户填写的复盘，不评价卦象预测是否准确。',
    })
  })

  it('按真实记录计算收藏、去重复盘、分类和反馈分布', () => {
    const records = [
      record({ id: 'private-a', category: '日常', createdAt: '2025-01-02T08:00:00Z', note: `  ${privateNote}  `, bookmarked: true }),
      record({ id: 'private-b', category: '工作', createdAt: '2025-01-03T08:00:00Z', reflection: '有帮助' }),
      record({ id: 'private-c', category: '关系', createdAt: '2025-01-04T08:00:00Z', reflection: '有帮助', note: '   ' }),
      record({ id: 'private-d', category: '选择', createdAt: '2025-01-05T08:00:00Z', reflection: '待观察', bookmarked: true }),
      record({ id: 'private-e', category: '学业', createdAt: '2025-01-06T08:00:00Z', reflection: '不适用' }),
      record({ id: 'private-f', category: '日常', createdAt: '2025-01-07T08:00:00Z', bookmarked: true }),
    ]
    const summary = summarizeRecords(records)
    expect(summary.totalRecords).toBe(6)
    expect(summary.bookmarkedCount).toBe(3)
    expect(summary.reviewedCount).toBe(5)
    expect(summary.noteCount).toBe(1)
    expect(summary.unreviewedCount).toBe(1)
    expect(summary.bookmarkedUnreviewedCount).toBe(1)
    expect(summary.validDateCount).toBe(6)
    expect(summary.invalidDateCount).toBe(0)
    expect(summary.earliestCreatedAt).toBe('2025-01-02T08:00:00.000Z')
    expect(summary.latestCreatedAt).toBe('2025-01-07T08:00:00.000Z')
    expect(summary.categories).toEqual(categoryCounts({ 日常: 2, 工作: 1, 关系: 1, 选择: 1, 学业: 1 }))
    expect(summary.categories.reduce((sum, item) => sum + item.count, 0)).toBe(summary.totalRecords)
    expect(summary.reflectionCounts).toEqual({ helpful: 2, observing: 1, notApplicable: 1, noReflection: 2 })
    expect(summary.reminders.map(({ kind, count }) => ({ kind, count }))).toEqual([
      { kind: 'unreviewed', count: 1 },
      { kind: 'pending-reflection', count: 1 },
      { kind: 'bookmarked-unreviewed', count: 1 },
    ])
    expect(summary.reminders.find((item) => item.kind === 'unreviewed')?.text).toContain('1 条')
    expect(summary.reminders.find((item) => item.kind === 'pending-reflection')?.text).toContain('待观察')
    expect(summary.notice).toContain('不评价卦象预测是否准确')
  })

  it('笔记和复盘反馈都算复盘，不把“有帮助”或“不适用”当作预测准确或错误', () => {
    const records = [
      record({ note: '先核实已知事实，再记录自己的观察。', reflection: '有帮助' }),
      record({ reflection: '不适用' }),
    ]
    const summary = summarizeRecords(records)
    expect(summary.reviewedCount).toBe(2)
    expect(summary.noteCount).toBe(1)
    expect(summary.unreviewedCount).toBe(0)
    expect(summary.reflectionCounts).toEqual({ helpful: 1, observing: 0, notApplicable: 1, noReflection: 0 })
    expect(summary.reminders.map((item) => item.kind)).toEqual(['all-reviewed'])
    expect(JSON.stringify(summary)).not.toMatch(/准确率|命中率|百分比/)
  })

  it('笔记也算已完成复盘，但不凭空增加反馈计数', () => {
    const summary = summarizeRecords([record({ note: privateNote })])
    expect(summary.reviewedCount).toBe(1)
    expect(summary.noteCount).toBe(1)
    expect(summary.reflectionCounts.noReflection).toBe(1)
    expect(summary.unreviewedCount).toBe(0)
  })
})

describe('日期和异常字段', () => {
  it('日期无效时仍统计实际记录，但排除无效日期并明确提醒', () => {
    const records = [
      record({ createdAt: '2025-02-01T00:00:00Z', note: privateNote }),
      record({ createdAt: '2025-02-30T00:00:00Z', bookmarked: true }),
      record({ createdAt: '', reflection: '有帮助' }),
      record({ createdAt: 'not-a-date' }),
      record({ createdAt: '2025-01-02T00:00:00+08:00' }),
    ]
    const summary = summarizeRecords(records)
    expect(summary.totalRecords).toBe(5)
    expect(summary.reviewedCount).toBe(2)
    expect(summary.bookmarkedCount).toBe(1)
    expect(summary.validDateCount).toBe(2)
    expect(summary.invalidDateCount).toBe(3)
    expect(summary.earliestCreatedAt).toBe('2025-01-01T16:00:00.000Z')
    expect(summary.latestCreatedAt).toBe('2025-02-01T00:00:00.000Z')
    expect(summary.reminders).toContainEqual({
      kind: 'invalid-dates',
      count: 3,
      text: '有 3 条卦记的日期无法识别，日期范围未计入这些记录；原卦记未改动。',
    })
    expect(JSON.stringify(summary)).not.toContain('not-a-date')
    expect(JSON.stringify(summary)).not.toContain('2025-02-30')
  })

  it.each([
    '',
    'not-a-date',
    '2025-02-29T00:00:00Z',
    '2025-04-31',
    '2025-01-01T25:00:00Z',
    '2025-01-01T24:00:01Z',
    '2025-01-01T24:00:00.0001Z',
    '2025-01-01T00:00:00+24:00',
    '123',
    'February 30, 2025',
    'Infinity',
    undefined,
    null,
  ])('忽略无效 createdAt：%s', (createdAt) => {
    const malformed = record({ createdAt: createdAt as unknown as string, note: privateNote, bookmarked: true })
    const summary = summarizeRecords([malformed])
    expect(summary.totalRecords).toBe(1)
    expect(summary.reviewedCount).toBe(1)
    expect(summary.bookmarkedCount).toBe(1)
    expect(summary.validDateCount).toBe(0)
    expect(summary.invalidDateCount).toBe(1)
    expect(summary.earliestCreatedAt).toBeNull()
    expect(summary.latestCreatedAt).toBeNull()
    expect(summary.reminders.map((item) => item.kind)).toEqual(['invalid-dates', 'all-reviewed'])
  })

  it('接受合法闰日及带时区的 ISO 日期，以实际时间而非字符串顺序比较', () => {
    const summary = summarizeRecords([
      record({ createdAt: '2025-01-02T00:00:00+08:00' }),
      record({ createdAt: '2025-01-01T20:00:00Z' }),
      record({ createdAt: '2024-02-29' }),
    ])
    expect(summary.validDateCount).toBe(3)
    expect(summary.invalidDateCount).toBe(0)
    expect(summary.earliestCreatedAt).toBe('2024-02-29T00:00:00.000Z')
    expect(summary.latestCreatedAt).toBe('2025-01-01T20:00:00.000Z')
  })

  it('ISO 的 24:00:00 是次日零点，不能误当作无效日期', () => {
    const summary = summarizeRecords([record({ createdAt: '2024-02-29T24:00:00Z' })])
    expect(summary.validDateCount).toBe(1)
    expect(summary.invalidDateCount).toBe(0)
    expect(summary.earliestCreatedAt).toBe('2024-03-01T00:00:00.000Z')
    expect(summary.latestCreatedAt).toBe('2024-03-01T00:00:00.000Z')
  })

  it('无时区的 ISO 日期也按 UTC 统一，不受本地时区影响', () => {
    const summary = summarizeRecords([
      record({ createdAt: '2025-01-16' }),
      record({ createdAt: '2025-01-16T08:30' }),
    ])
    expect(summary.validDateCount).toBe(2)
    expect(summary.invalidDateCount).toBe(0)
    expect(summary.earliestCreatedAt).toBe('2025-01-16T00:00:00.000Z')
    expect(summary.latestCreatedAt).toBe('2025-01-16T08:30:00.000Z')
  })

  it('异常分类、收藏、笔记与反馈值不会崩溃，也不回显未知的用户文字', () => {
    const malformed = record({
      category: '私密分类文本' as unknown as CastRecord['category'],
      bookmarked: 'true' as unknown as boolean,
      note: 42 as unknown as string,
      reflection: '预测命中' as unknown as CastRecord['reflection'],
      createdAt: 'bad-date',
    })
    const summary = summarizeRecords([malformed])
    expect(summary.totalRecords).toBe(1)
    expect(summary.bookmarkedCount).toBe(0)
    expect(summary.reviewedCount).toBe(0)
    expect(summary.noteCount).toBe(0)
    expect(summary.unreviewedCount).toBe(1)
    expect(summary.bookmarkedUnreviewedCount).toBe(0)
    expect(summary.categories).toEqual([...categoryCounts(), { category: '未分类', count: 1 }])
    expect(summary.reflectionCounts).toEqual({ helpful: 0, observing: 0, notApplicable: 0, noReflection: 1 })
    expect(summary.reminders.map((item) => item.kind)).toEqual(['invalid-dates', 'unreviewed'])
    expect(JSON.stringify(summary)).not.toContain('私密分类文本')
    expect(JSON.stringify(summary)).not.toContain('预测命中')
  })
})

describe('纯函数、隐私与集成契约', () => {
  it('结果与输入顺序、当前时间无关，重复调用不修改输入', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'))
    const first = Object.freeze(record({ createdAt: '2024-02-29T00:00:00Z', bookmarked: true }))
    const second = Object.freeze(record({ createdAt: '2025-03-01T00:00:00Z', reflection: '待观察' }))
    const records = Object.freeze([first, second])
    const before = JSON.stringify(records)
    const summary = summarizeRecords(records)
    vi.setSystemTime(new Date('2099-12-31T23:59:59Z'))
    expect(summarizeRecords(records)).toEqual(summary)
    expect(summarizeRecords([second, first])).toEqual(summary)
    expect(JSON.stringify(records)).toBe(before)
    expect(summary.reminders.map((item) => item.kind)).toEqual(['unreviewed', 'pending-reflection', 'bookmarked-unreviewed'])
  })

  it('不访问网络或浏览器存储，输出不泄露问题、笔记、编号或原始卦象', () => {
    const fetchSpy = vi.fn(() => { throw new Error('禁止网络请求') })
    const storageGetter = vi.fn(() => { throw new Error('禁止访问浏览器存储') })
    vi.stubGlobal('fetch', fetchSpy)
    vi.stubGlobal('window', { get localStorage() { return storageGetter() } })
    const summary = summarizeRecords([record({ note: privateNote, reflection: '待观察', bookmarked: true })])
    const output = JSON.stringify(summary)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(storageGetter).not.toHaveBeenCalled()
    for (const privateText of [privateQuestion, privateNote, baseRecord.id, baseRecord.hexagram.fullName]) {
      expect(output).not.toContain(privateText)
    }
    expect(Object.keys(summary).sort()).toEqual([
      'totalRecords', 'bookmarkedCount', 'reviewedCount', 'noteCount', 'unreviewedCount',
      'bookmarkedUnreviewedCount', 'validDateCount', 'invalidDateCount', 'earliestCreatedAt',
      'latestCreatedAt', 'categories', 'reflectionCounts', 'reminders', 'notice',
    ].sort())
  })

  it('每次返回独立数组，界面调整摘要不会影响原始卦记或下次调用', () => {
    const records = Object.freeze([Object.freeze(record({ note: privateNote }))])
    const first = summarizeRecords(records)
    first.categories[0].count = 999
    first.reminders.length = 0
    const second = summarizeRecords(records)
    expect(second.categories[0].count).toBe(1)
    expect(second.reminders.map((item) => item.kind)).toEqual(['all-reviewed'])
    expect(records[0].note).toBe(privateNote)
  })
})
