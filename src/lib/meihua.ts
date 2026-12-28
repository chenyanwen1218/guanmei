import { getCastCalendar } from './calendar'
import { changedHexagram, getHexagram, nuclearHexagram } from './iching'
import { createReading } from './interpret'
import { branchNumber, movingLineFromTotal, numberToTrigram } from './trigram'
import { DEFAULT_INQUIRY, READING_VERSION } from './types'
import type { ArithmeticStep, CastComputation, CastInput, CastRecord, Category, InquiryContext, Trigram } from './types'

function step(label: string, numbers: number[], divisor: 8 | 6): ArithmeticStep {
  const total = numbers.reduce((sum, value) => sum + value, 0)
  const remainder = total % divisor
  const value = remainder || divisor
  const result = divisor === 8 ? numberToTrigram(total).name : `第 ${value} 爻`
  return { label, expression: numbers.join(' + '), total, remainder, value, result }
}

export function computeCast(input: CastInput): CastComputation {
  const calendar = getCastCalendar(input.datetime, input.options)
  const { yearNumber, monthNumber, dayNumber, timeNumber } = calendar
  let upper: ArithmeticStep
  let lower: ArithmeticStep
  let moving: ArithmeticStep
  if (input.method === 'time') {
    upper = step('上卦', [yearNumber, monthNumber, dayNumber], 8)
    lower = step('下卦', [yearNumber, monthNumber, dayNumber, timeNumber], 8)
    moving = step('动爻', [yearNumber, monthNumber, dayNumber, timeNumber], 6)
  } else if (input.method === 'number') {
    upper = step('上卦', [input.upperNumber], 8)
    lower = step('下卦', [input.lowerNumber], 8)
    moving = step('动爻', [input.upperNumber, input.lowerNumber, timeNumber], 6)
  } else {
    upper = step('上卦', [input.objectNumber], 8)
    lower = step('下卦', [timeNumber], 8)
    moving = step('动爻', [input.objectNumber, timeNumber], 6)
  }
  const upperTrigram = numberToTrigram(upper.total)
  const lowerTrigram = numberToTrigram(lower.total)
  const movingLine = movingLineFromTotal(moving.total)
  const changingLines = [movingLine]
  const hexagram = getHexagram(upperTrigram.id, lowerTrigram.id)
  const changed = changedHexagram(hexagram, changingLines)
  const nuclear = nuclearHexagram(hexagram)
  const movingSide = movingLine <= 3 ? 'lower' as const : 'upper' as const
  const body: Trigram = movingSide === 'lower' ? upperTrigram : lowerTrigram
  const use: Trigram = movingSide === 'lower' ? lowerTrigram : upperTrigram
  const conventions = [
    '先天卦数：乾一、兑二、离三、震四、巽五、坎六、艮七、坤八。',
    '整除八时取坤；整除六时取上爻。动爻从初爻向上数。',
    '年取农历年支，月、日取农历，时取地支数。年支以农历正月初一换年。',
    input.options.dayBoundary === 'zi' ? '本版以 23:00 为日界，子时按次日农历日数起卦；原文未展开日界约定。' : '本版按 00:00 自然日更换农历日数。',
    input.options.leapMonth === 'same' ? '闰月按同月数计算，这是本版明示的约定，原文未展开。' : '闰月加一是自定义规则，不作为唯一古法。',
    input.options.monthBasis === 'lunar' ? '月令旺衰按农历月配月支，正月寅、二月卯，依次类推。' : '月令旺衰按历法库的节气时刻换月支。',
    input.options.solarTime === 'beijing' ? '输入与起卦时间均按北京时间 UTC+8，未自动读取位置。' : '先将北京时间换算为近似真太阳时，再进行历法转换与日界判断。',
  ]
  if (input.method === 'number') conventions.push('本版两数约定：前数为上卦，后数为下卦，两数与时数之和取动爻。这是公开采用的报数约定，非唯一古法。')
  if (input.method === 'object') conventions.push('物数约定：可数之物的数量为上卦，起卦时数为下卦，物数与时数之和取动爻。')
  conventions.push('体用：动爻所在的三爻卦为用，静卦为体。')
  // 先天起卦只取一个动爻；余六表示上爻动，并非六爻皆变。
  return {
    algorithmVersion: 'meihua-1.0', input: { ...input, options: { ...input.options } }, calendar,
    hexagram, nuclear, changed, movingLine, changingLines, body, use, movingSide,
    bodyUseMode: 'normal', arithmetic: { upper, lower, moving }, conventions,
  }
}

export function createCast(input: CastInput, context: { id: string; question: string; category: Category; createdAt: string; inquiry?: InquiryContext }): CastRecord {
  const question = context.question.trim()
  if (question.length > 200) throw new RangeError('问题最多填写 200 字，请精简后起卦。')
  if (!['日常', '工作', '关系', '选择', '学业'].includes(context.category)) throw new RangeError('请选择问题类别。')
  const inquiry = context.inquiry || DEFAULT_INQUIRY
  if (!['本人', '家人或亲友', '其他人', '未说明'].includes(inquiry.subject)
    || !['中考', '高考', '其他考试', '日常学习', '未指定'].includes(inquiry.academicStage)) throw new RangeError('请检查所问对象与学业阶段。')
  const computation = computeCast(input)
  return {
    ...computation, id: context.id, question: question || '此刻，有什么值得我留意？', category: context.category,
    createdAt: context.createdAt, readingVersion: READING_VERSION, inquiry: { ...inquiry },
    reading: createReading(computation, question || '此刻，有什么值得我留意？', context.category),
  }
}

export function exampleCast(id = 'guanmei-reference'): CastRecord {
  return createCast(
    { method: 'time', datetime: '2025-01-16T16:00', options: { dayBoundary: 'midnight', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'beijing', longitude: 120 } },
    { id, question: '面对眼前的变化，有什么值得留意？', category: '选择', createdAt: '2025-01-16T08:00:00.000Z' },
  )
}

export const CLASSICAL_EXAMPLES = [
  { name: '观梅占', input: { method: 'time' as const, datetime: '2025-01-16T16:00', options: { dayBoundary: 'midnight' as const, leapMonth: 'same' as const, monthBasis: 'lunar' as const, solarTime: 'beijing' as const, longitude: 120 } }, expected: { year: 5, month: 12, day: 17, time: 9, hexagram: '泽火革', nuclear: '天风姤', changed: '泽山咸', movingLine: 1, body: '兑', use: '离' } },
  { name: '牡丹占', input: { method: 'time' as const, datetime: '2025-04-13T06:00', options: { dayBoundary: 'midnight' as const, leapMonth: 'same' as const, monthBasis: 'lunar' as const, solarTime: 'beijing' as const, longitude: 120 } }, expected: { year: 6, month: 3, day: 16, time: 4, hexagram: '天风姤', nuclear: '乾为天', changed: '火风鼎', movingLine: 5, body: '巽', use: '乾' } },
]

export { branchNumber }
