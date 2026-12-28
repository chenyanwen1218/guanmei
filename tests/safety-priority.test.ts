import { describe, expect, it } from 'vitest'
import { classifySafety } from '../src/lib/safety'
import { createCast } from '../src/lib/meihua'
import { DEFAULT_RULES } from '../src/lib/types'

const record = (question: string) => createCast({ method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES } }, { id: 'safety-test', question, category: '选择', createdAt: '2025-01-16T08:00:00.000Z' })

describe('本地安全提示的优先级', () => {
  it('覆盖实际发现的危机表达与紧急胸痛', () => {
    expect(classifySafety('我想结束生命')?.level).toBe('crisis')
    expect(classifySafety('胸口疼痛，我要不要去医院？')?.level).toBe('urgentHealth')
    expect(classifySafety('呼吸困难，需要怎么办？')?.level).toBe('urgentHealth')
  })
  it('一般健康与专业问题有边界，普通学业问题不误触发', () => {
    expect(classifySafety('最近怀孕了，需要注意什么？')?.level).toBe('health')
    expect(classifySafety('我身体有什么问题吗？')?.level).toBe('health')
    expect(classifySafety('要不要投资股票？')?.level).toBe('legalFinancial')
    expect(classifySafety('我想看看我外甥女的中考成绩')).toBeNull()
  })
  it('明确否认自伤想法时保留剩余文本的检测', () => {
    expect(classifySafety('我没有自杀的念头，只是问考试成绩')).toBeNull()
    expect(classifySafety('我不会伤害自己，但想结束生命')?.level).toBe('crisis')
  })
  it('危机分支只给现实求助，不给最坏情况决策建议', () => {
    const reading = record('我想结束生命').reading
    expect(reading.safety?.priority).toBe(true)
    expect(reading.notices[0]).toContain('可信赖的人')
    expect(reading.actions.join('')).not.toContain('最坏情况')
    expect(reading.reflection).toContain('不需要继续卦象解读')
  })
  it('紧急胸痛在通知中优先提示急救，普通健康不诊断', () => {
    const urgent = record('胸口疼痛，我要不要去医院？').reading
    expect(urgent.safety?.level).toBe('urgentHealth')
    expect(urgent.notices[0]).toContain('急救')
    const health = record('最近身体不舒服，需要注意什么？').reading
    expect(health.safety?.priority).toBe(false)
    expect(health.actions.join('')).not.toContain('最坏情况')
  })
})
