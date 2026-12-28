import type { CastComputation } from './types'

/**
 * 考试与学业的本地传统象意解读。故意不提供分数、录取保证、准确率或伪精确概率。
 * 古法原句与本版明确扩展的约定须分开呈现。
 */
export interface ExamReadingFactor {
  label: string
  value: string
  explanation: string
  basis: 'classical' | 'convention'
}

export interface ExamReadingResult {
  headline: string
  summary: string
  scripture: {
    label: string
    text: string
    interpretation: string
  }
  factors: ExamReadingFactor[]
  process: string
  outcome: string
  reflectionQuestions: string[]
  actions: string[]
  cautions: string[]
  conventions: string[]
  sources: { label: string; url: string }[]
}

export interface ExamReadingProps {
  reading: ExamReadingResult
  onShowRules?: () => void
}

export type ExamReadingFactory = (computation: CastComputation, question: string) => ExamReadingResult | null
