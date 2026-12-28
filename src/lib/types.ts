export type TrigramId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export type Yao = 0 | 1
export type FiveElement = '木' | '火' | '土' | '金' | '水'
export type Category = '日常' | '工作' | '关系' | '选择' | '学业'
export type CastingMethod = 'time' | 'number' | 'object'
export type View = 'cast' | 'history' | 'guide'
export type InquirySubject = '本人' | '家人或亲友' | '其他人' | '未说明'
export type AcademicStage = '中考' | '高考' | '其他考试' | '日常学习' | '未指定'
export type BasisKind = '古籍原文' | '本版规则' | '本地提示'

export interface InquiryContext {
  subject: InquirySubject
  academicStage: AcademicStage
}

export const DEFAULT_INQUIRY: InquiryContext = {
  subject: '未说明',
  academicStage: '未指定',
}

export const READING_VERSION = 'guanmei-reading-2.0' as const

export interface Trigram {
  id: TrigramId
  name: string
  nature: string
  element: FiveElement
  symbol: string
  lines: [Yao, Yao, Yao]
  family: string
  theme: string
  reflection: string
}

export interface HexagramText {
  number: number
  name: string
  fullName: string
  binary: string
  upperTrigram: string
  upperNature: string
  lowerTrigram: string
  lowerNature: string
  judgment: string
  lines: { label: string; text: string }[]
  yong?: { label: string; text: string }
}

export interface Hexagram {
  key: string
  number: number
  name: string
  fullName: string
  symbol: string
  upper: Trigram
  lower: Trigram
  lines: [Yao, Yao, Yao, Yao, Yao, Yao]
  text: HexagramText
}

export interface ClassicalLineText {
  text: string
  image: string
  sourceUrl: string
}

export interface ReadingBasis {
  kind: BasisKind
  title: string
  text: string
  sourceUrl?: string
}

export interface ReadingSafety {
  level: 'crisis' | 'urgentHealth' | 'health' | 'legalFinancial'
  heading: string
  text: string
  urgent: string
  readingBoundary: string
  priority: boolean
}

export interface RuleSettings {
  dayBoundary: 'zi' | 'midnight'
  leapMonth: 'same' | 'next'
  monthBasis: 'lunar' | 'solar'
  solarTime: 'beijing' | 'trueSolar'
  longitude: number
}

export const DEFAULT_RULES: RuleSettings = {
  dayBoundary: 'zi',
  leapMonth: 'same',
  monthBasis: 'lunar',
  solarTime: 'beijing',
  longitude: 120,
}

export interface CastCalendar {
  inputTime: string
  effectiveTime: string
  dateAssigned: string
  yearNumber: number
  monthNumber: number
  dayNumber: number
  timeNumber: number
  yearBranch: string
  timeBranch: string
  lunarYear: number
  lunarMonth: number
  lunarDay: number
  lunarLabel: string
  isLeapMonth: boolean
  monthBranch: string
  monthElement: FiveElement
  solarCorrectionMinutes: number
  dayGanZhi: string
  rules: RuleSettings
  warnings: string[]
}

export type CastInput =
  | { method: 'time'; datetime: string; options: RuleSettings }
  | { method: 'number'; datetime: string; upperNumber: number; lowerNumber: number; options: RuleSettings }
  | { method: 'object'; datetime: string; objectNumber: number; options: RuleSettings }

export interface ArithmeticStep {
  label: string
  expression: string
  total: number
  remainder: number
  value: number
  result: string
}

export interface CastComputation {
  algorithmVersion: 'meihua-1.0'
  input: CastInput
  calendar: CastCalendar
  hexagram: Hexagram
  nuclear: Hexagram
  changed: Hexagram
  movingLine: number
  changingLines: number[]
  body: Trigram | null
  use: Trigram | null
  movingSide: 'upper' | 'lower' | null
  bodyUseMode: 'normal' | 'all-changing'
  arithmetic: {
    upper: ArithmeticStep
    lower: ArithmeticStep
    moving: ArithmeticStep
  }
  conventions: string[]
  ruleBasis?: ReadingBasis[]
}

export type ElementRelation = '比和' | '体生用' | '用生体' | '体克用' | '用克体'
export type SeasonalState = '旺' | '相' | '休' | '囚' | '死'

export interface AcademicReading {
  title: string
  summary: string
  subjectNote: string
  stageLabel: string
  sections: { title: string; text: string; basis: BasisKind }[]
  actions: string[]
  notices: string[]
}

export interface Reading {
  title: string
  overview: string
  bodyUse: string
  process: string
  change: string
  reflection: string
  actions: string[]
  relation: ElementRelation | null
  bodySeason: SeasonalState | null
  movingText: { label: string; text: string; original?: string; image?: string; sourceUrl?: string }
  notices: string[]
  basis: ReadingBasis[]
  safety?: ReadingSafety | null
  academic?: AcademicReading
}

export interface CastRecord extends CastComputation {
  id: string
  question: string
  category: Category
  createdAt: string
  readingVersion?: string
  inquiry?: InquiryContext
  reading: Reading
  note?: string
  reflection?: '有帮助' | '待观察' | '不适用'
  bookmarked?: boolean
  migration?: { notice: string }
}

export interface CastDraft {
  question: string
  category: Category
  method: CastingMethod
  datetime: string
  upperNumber: string
  lowerNumber: string
  objectNumber: string
  options: RuleSettings
  inquiry?: InquiryContext
}
