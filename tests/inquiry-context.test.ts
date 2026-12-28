import { describe, expect, it } from 'vitest'
import { defaultDraft, inferInquiry } from '../src/components/CastingForm'
import { createCast } from '../src/lib/meihua'
import { DEFAULT_INQUIRY, DEFAULT_RULES } from '../src/lib/types'
import { loadHistory, saveHistory } from '../src/lib/storage'
import { resolveExamReading } from '../src/lib/exam-reading-context'

describe('代问与学业背景', () => {
  it('从明确的问题文字识别代问家人与中考阶段', () => {
    expect(inferInquiry('我想看看我外甥女的中考成绩')).toEqual({ subject: '家人或亲友', academicStage: '中考' })
  })
  it('不覆盖用户已明确选择的对象与阶段', () => {
    expect(inferInquiry('外甥女高考成绩', { subject: '本人', academicStage: '日常学习' })).toEqual({ subject: '本人', academicStage: '日常学习' })
  })
  it('日常问题不会强行添加代问或考试背景', () => {
    expect(inferInquiry('今天出门散步需要带什么？')).toEqual(DEFAULT_INQUIRY)
    expect(defaultDraft().inquiry).toEqual(DEFAULT_INQUIRY)
  })
  it('学业记录保留明确背景并可通过本地存储校验', () => {
    const record = createCast({ method: 'time', datetime: '2026-12-28T15:49', options: { ...DEFAULT_RULES } }, {
      id: 'academic-context', question: '我想看看我外甥女的中考成绩', category: '学业', createdAt: '2026-12-28T07:49:00.000Z',
      inquiry: { subject: '家人或亲友', academicStage: '中考' },
    })
    expect(record.inquiry).toEqual({ subject: '家人或亲友', academicStage: '中考' })
    expect(record.reading.basis.map((item) => item.kind)).toContain('本版规则')
    const values = new Map<string, string>()
    const storage = { getItem: (key: string) => values.get(key) || null, setItem: (key: string, value: string) => { values.set(key, value) } }
    saveHistory(storage, [record])
    expect(loadHistory(storage)).toEqual({ records: [record], warning: null })
  })
  it('用户明确选择的代问背景覆盖文字启发式', () => {
    const record = createCast({ method: 'time', datetime: '2026-12-28T15:49', options: { ...DEFAULT_RULES } }, {
      id: 'explicit-context', question: '我想看看我外甥女的中考成绩', category: '学业', createdAt: '2026-12-28T07:49:00.000Z',
      inquiry: { subject: '本人', academicStage: '高考' },
    })
    const reading = resolveExamReading(record)
    expect(reading?.factors.find((factor) => factor.label === '问事对象与学业阶段')?.value).toBe('本人 · 高考')
    expect(reading?.factors.find((factor) => factor.label === '问事对象与学业阶段')?.basis).toBe('convention')
  })
  it('日常散步问题不会生成考试解读', () => {
    const record = createCast({ method: 'time', datetime: '2026-12-28T15:49', options: { ...DEFAULT_RULES } }, { id: 'daily-context', question: '今天出门散步需要带什么？', category: '日常', createdAt: '2026-12-28T07:49:00.000Z' })
    expect(resolveExamReading(record)).toBeNull()
  })
})
