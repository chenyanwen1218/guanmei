import source from '../data/hexagrams.json' with { type: 'json' }
import { TRIGRAMS } from './trigram'
import type { Hexagram, HexagramText, Trigram, TrigramId, Yao } from './types'

const lookup = new Map<string, HexagramText>()
for (const text of source.hexagrams) {
  const upper = TRIGRAMS.find((trigram) => trigram.name === text.upperTrigram)
  const lower = TRIGRAMS.find((trigram) => trigram.name === text.lowerTrigram)
  if (!upper || !lower) throw new Error(`卦名数据不完整：${text.fullName}`)
  const key = `${upper.id}:${lower.id}`
  if (lookup.has(key)) throw new Error(`重复卦象：${key}`)
  lookup.set(key, text as HexagramText)
}

if (lookup.size !== 64) throw new Error(`需要六十四卦，当前只有 ${lookup.size} 卦。`)

export function getHexagram(upperId: TrigramId, lowerId: TrigramId): Hexagram {
  const upper = TRIGRAMS[upperId - 1]
  const lower = TRIGRAMS[lowerId - 1]
  if (!upper || !lower) throw new RangeError('先天卦数须为 1 至 8。')
  const key = `${upper.id}:${lower.id}`
  const text = lookup.get(key)
  if (!text) throw new Error(`找不到卦象：${key}`)
  const lines = [...lower.lines, ...upper.lines] as [Yao, Yao, Yao, Yao, Yao, Yao]
  if (lines.join('') !== text.binary) {
    throw new Error(`${text.fullName} 的爻序与经文数据不一致。`)
  }
  return { key, number: text.number, name: text.name, fullName: text.fullName, symbol: String.fromCodePoint(0x4dc0 + text.number - 1), upper, lower, lines, text }
}

export function hexagramFromLines(lines: readonly Yao[]): Hexagram {
  if (lines.length !== 6 || lines.some((line) => line !== 0 && line !== 1)) {
    throw new RangeError('六爻须为六位 0 或 1。')
  }
  return getHexagram(trigramFromLines(lines.slice(3, 6)).id, trigramFromLines(lines.slice(0, 3)).id)
}

export function trigramFromLines(lines: readonly Yao[]): Trigram {
  const trigram = TRIGRAMS.find((item) => item.lines.join('') === lines.join(''))
  if (!trigram) throw new RangeError('三爻无法组成八卦。')
  return trigram
}

export function nuclearHexagram(hexagram: Hexagram): Hexagram {
  // 二三四爻为下互，三四五爻为上互。数组从初爻开始。
  return hexagramFromLines([...hexagram.lines.slice(1, 4), ...hexagram.lines.slice(2, 5)])
}

export function changedHexagram(hexagram: Hexagram, movingLines: readonly number[]): Hexagram {
  const lines = hexagram.lines.map((line, index) => movingLines.includes(index + 1) ? (1 - line) as Yao : line)
  return hexagramFromLines(lines)
}

export const HEXAGRAMS: readonly Hexagram[] = Array.from({ length: 64 }, (_, index) => source.hexagrams[index])
  .map((text) => {
    const upper = TRIGRAMS.find((trigram) => trigram.name === text.upperTrigram)!
    const lower = TRIGRAMS.find((trigram) => trigram.name === text.lowerTrigram)!
    return getHexagram(upper.id, lower.id)
  })
