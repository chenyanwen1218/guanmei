import { describe, expect, it } from 'vitest'
import { createCast } from '../src/lib/meihua'
import { createDirectQuestionReading } from '../src/lib/question-reading'
import { resolveExamReading } from '../src/lib/exam-reading-context'
import { DEFAULT_RULES } from '../src/lib/types'

const make = (question: string) => createCast({ method: 'time', datetime: '2026-12-28T21:14', options: { ...DEFAULT_RULES } }, { id: 'direct-answer', question, category: '日常', createdAt: '2026-12-28T13:14:00.000Z' })

describe('针对问题的直接解析', () => {
  it('睡觉时间问题有直接结论，并按今天、明天、后天区分', () => {
    const today = createDirectQuestionReading(make('今天几点睡觉'))
    const tomorrow = createDirectQuestionReading(make('明天几点睡觉'))
    const dayAfter = createDirectQuestionReading(make('后天几点睡觉'))
    expect(today.intent).toBe('sleep')
    expect(today.answer).toContain('今晚的作息')
    expect(tomorrow.answer).toContain('明晚的作息')
    expect(dayAfter.answer).toContain('后天的作息')
    expect(tomorrow.headline).not.toBe(today.headline)
    expect(dayAfter.headline).not.toBe(tomorrow.headline)
    expect(tomorrow.actions.join('')).toContain('明天必须完成')
    expect(today.boundary).toContain('当前的现实作息')
  })
  it('睡醒问题按醒来时间解释，不混为入睡问题', () => {
    const reading = createDirectQuestionReading(make('明天几点睡醒'))
    expect(reading.headline).toContain('醒来时间')
    expect(reading.answer).toContain('醒来时间，不是入睡时间')
    expect(reading.actions.join('')).toContain('闹钟')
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
