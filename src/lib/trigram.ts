import type { FiveElement, Trigram, TrigramId, Yao } from './types'

// 先天八卦数。爻位从下往上排列，1 为阳、0 为阴。
export const TRIGRAMS: readonly Trigram[] = [
  { id: 1, name: '乾', nature: '天', element: '金', symbol: '☰', lines: [1, 1, 1], family: '父', theme: '主动与担当', reflection: '哪些事情可以由自己主动推进？' },
  { id: 2, name: '兑', nature: '泽', element: '金', symbol: '☱', lines: [1, 1, 0], family: '少女', theme: '沟通与表达', reflection: '是否有需要说清楚的话？' },
  { id: 3, name: '离', nature: '火', element: '火', symbol: '☲', lines: [1, 0, 1], family: '中女', theme: '看清与辨别', reflection: '哪些信息仍需要核实？' },
  { id: 4, name: '震', nature: '雷', element: '木', symbol: '☳', lines: [1, 0, 0], family: '长男', theme: '行动与变化', reflection: '准备如何应对突然的变化？' },
  { id: 5, name: '巽', nature: '风', element: '木', symbol: '☴', lines: [0, 1, 1], family: '长女', theme: '循序与沟通', reflection: '可以怎样逐步推进，听取反馈？' },
  { id: 6, name: '坎', nature: '水', element: '水', symbol: '☵', lines: [0, 1, 0], family: '中男', theme: '谨慎与面对困难', reflection: '真正需要面对的风险是什么？' },
  { id: 7, name: '艮', nature: '山', element: '土', symbol: '☶', lines: [0, 0, 1], family: '少男', theme: '停止与界限', reflection: '什么时候需要停一停，明确边界？' },
  { id: 8, name: '坤', nature: '地', element: '土', symbol: '☷', lines: [0, 0, 0], family: '母', theme: '支持与承载', reflection: '可以借助哪些已有的支持？' },
]

export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const
export const POSITIONS = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'] as const
export const GENERATES: Record<FiveElement, FiveElement> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }
export const CONTROLS: Record<FiveElement, FiveElement> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }

export function branchNumber(branch: string): number {
  const index = BRANCHES.findIndex((value) => value === branch)
  if (index < 0) throw new RangeError(`未知地支：${branch}`)
  return index + 1
}

export function monthElement(branch: string): FiveElement {
  if (['寅', '卯'].includes(branch)) return '木'
  if (['巳', '午'].includes(branch)) return '火'
  if (['申', '酉'].includes(branch)) return '金'
  if (['亥', '子'].includes(branch)) return '水'
  if (['辰', '戌', '丑', '未'].includes(branch)) return '土'
  throw new RangeError(`未知月支：${branch}`)
}

export function seasonalState(body: FiveElement, month: FiveElement): '旺' | '相' | '休' | '囚' | '死' {
  if (body === month) return '旺'
  if (GENERATES[month] === body) return '相'
  if (GENERATES[body] === month) return '休'
  if (CONTROLS[body] === month) return '囚'
  return '死'
}

export function elementRelation(from: FiveElement, to: FiveElement): 'same' | 'generates' | 'generated' | 'controls' | 'controlled' {
  if (from === to) return 'same'
  if (GENERATES[from] === to) return 'generates'
  if (GENERATES[to] === from) return 'generated'
  if (CONTROLS[from] === to) return 'controls'
  return 'controlled'
}

export function lineLabel(bit: Yao, index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > 5) throw new RangeError('爻位索引须为 0 至 5 的整数。')
  if (bit !== 0 && bit !== 1) throw new RangeError('阴阳爻须为 0 或 1。')
  const stem = bit === 1 ? '九' : '六'
  if (index === 0) return `初${stem}`
  if (index === 5) return `上${stem}`
  return `${stem}${['', '二', '三', '四', '五'][index]}`
}

export function numberToTrigram(value: number): Trigram {
  assertPositiveInteger(value)
  const id = (value % 8 || 8) as TrigramId
  return TRIGRAMS[id - 1]
}

export function movingLineFromTotal(value: number): number {
  assertPositiveInteger(value)
  return value % 6 || 6
}

export function assertPositiveInteger(value: number): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > 999_999_999) {
    throw new RangeError('请输入 1 至 999999999 之间的整数。')
  }
}
