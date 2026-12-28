import { describe, expect, it } from 'vitest'
import { createCast } from '../src/lib/meihua'
import { createDirectQuestionReading } from '../src/lib/question-reading'
import { resolveExamReading } from '../src/lib/exam-reading-context'
import { DEFAULT_RULES } from '../src/lib/types'

const make = (question: string) => createCast({ method: 'time', datetime: '2026-12-28T21:14', options: { ...DEFAULT_RULES } }, { id: 'direct-answer', question, category: '日常', createdAt: '2026-12-28T13:14:00.000Z' })

describe('针对问题的直接解析', () => {
  it('睡觉时间问题有直接结论，但不编造具体钟点', () => {
    const reading = createDirectQuestionReading(make('今天几点睡觉'))
    expect(reading.intent).toBe('sleep')
    expect(reading.answer).toContain('不能给出具体钟点')
    expect(reading.actions.join('')).toContain('起床时间')
    expect(reading.boundary).toContain('身体状态')
  })
  it('选择、结果与一般问题分别有实际回应', () => {
    expect(createDirectQuestionReading(make('我要不要换工作')).intent).toBe('choice')
    expect(createDirectQuestionReading(make('这件事能不能成功')).intent).toBe('outcome')
    const general = createDirectQuestionReading(make('今天需要完成哪一件事？'))
    expect(general.answer).toContain('今天需要完成哪一件事')
    expect(general.reasons.length).toBeGreaterThan(0)
  })
  it('学业问题使用已有学业传统象意，不给录取保证', () => {
    const record = createCast({ method: 'time', datetime: '2026-12-28T15:49', options: { ...DEFAULT_RULES } }, { id: 'academic-answer', question: '我想看看我外甥女的中考成绩', category: '学业', createdAt: '2026-12-28T07:49:00.000Z' })
    const academic = resolveExamReading(record)
    const reading = createDirectQuestionReading(record, academic)
    expect(academic).not.toBeNull()
    expect(reading.headline).toBeTruthy()
    expect(reading.boundary).not.toContain('一定录取')
  })
})
