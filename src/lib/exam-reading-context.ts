import { createExamReading } from './exam-reading'
import type { ExamReadingResult } from './exam-reading-types'
import type { CastRecord } from './types'

/** 将用户明确选择的代问背景置于文字启发式之前。 */
export function resolveExamReading(record: CastRecord): ExamReadingResult | null {
  const reading = createExamReading(record, record.question)
  const inquiry = record.inquiry
  if (!reading || !inquiry || (inquiry.subject === '未说明' && inquiry.academicStage === '未指定')) return reading
  const subjectLabel = inquiry.subject === '未说明' ? '按问题文字取象' : inquiry.subject
  const stageLabel = inquiry.academicStage === '未指定' ? '按问题文字取象' : inquiry.academicStage
  return {
    ...reading,
    factors: reading.factors.map((factor) => factor.label === '问事对象与学业阶段' ? {
      ...factor,
      value: `${subjectLabel} · ${stageLabel}`,
      explanation: `本次背景选择为“${inquiry.subject} / ${inquiry.academicStage}”。代问他人的古代依据与现代考试的取象安排须分开说明，本版按用户选择标注关注对象，不冒充古籍统一代问考试模板。`,
      basis: 'convention' as const,
    } : factor),
  }
}
