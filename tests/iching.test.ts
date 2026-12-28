import { describe, expect, it } from 'vitest'
import { HEXAGRAMS, changedHexagram, getHexagram, hexagramFromLines, nuclearHexagram } from '../src/lib/iching'
import { TRIGRAMS, movingLineFromTotal, numberToTrigram, seasonalState } from '../src/lib/trigram'

describe('六十四卦与先天八卦', () => {
  it('生成 64 个互不重复、爻序一致的卦象', () => {
    expect(HEXAGRAMS).toHaveLength(64)
    expect(new Set(HEXAGRAMS.map((item) => item.number)).size).toBe(64)
    expect(new Set(HEXAGRAMS.map((item) => item.key)).size).toBe(64)
    for (const hexagram of HEXAGRAMS) {
      expect(hexagram.lines).toHaveLength(6)
      expect(hexagram.lines.join('')).toBe(hexagram.text.binary)
      expect(hexagram.text.lines).toHaveLength(6)
      expect(hexagram.number).toBeGreaterThanOrEqual(1)
      expect(hexagram.number).toBeLessThanOrEqual(64)
    }
    expect(getHexagram(2, 3)).toMatchObject({ number: 49, fullName: '泽火革', symbol: '䷰' })
    expect(getHexagram(8, 8)).toMatchObject({ number: 2, fullName: '坤为地', symbol: '䷁' })
  })

  it('先天数依次对应乾、兑、离、震、巽、坎、艮、坤', () => {
    expect(TRIGRAMS.map((item) => numberToTrigram(item.id).name)).toEqual(['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'])
    for (let n = 1; n <= 200; n++) expect(numberToTrigram(n).id).toBe(n % 8 || 8)
    expect(numberToTrigram(16).name).toBe('坤')
    expect(numberToTrigram(24).name).toBe('坤')
    for (const invalid of [0, -1, 1.5, NaN, Infinity, 1_000_000_000]) expect(() => numberToTrigram(invalid)).toThrow('整数')
  })

  it('整除六取上爻，其他数取实际余数', () => {
    for (let n = 1; n <= 200; n++) expect(movingLineFromTotal(n)).toBe(n % 6 || 6)
    expect(movingLineFromTotal(6)).toBe(6)
    expect(movingLineFromTotal(12)).toBe(6)
    expect(() => movingLineFromTotal(0)).toThrow('整数')
  })

  it('每卦的互卦严格取二三四爻与三四五爻', () => {
    for (const hexagram of HEXAGRAMS) {
      const lines = hexagram.lines
      const expected = hexagramFromLines([lines[1], lines[2], lines[3], lines[2], lines[3], lines[4]])
      expect(nuclearHexagram(hexagram).key).toBe(expected.key)
    }
    expect(nuclearHexagram(getHexagram(2, 3)).fullName).toBe('天风姤')
    expect(nuclearHexagram(getHexagram(1, 5)).fullName).toBe('乾为天')
  })

  it('全部 64 卦的 384 种单爻变化只改变指定爻', () => {
    let count = 0
    for (const hexagram of HEXAGRAMS) {
      expect(changedHexagram(hexagram, []).key).toBe(hexagram.key)
      for (let position = 1; position <= 6; position++) {
        const expected = hexagram.lines.map((line, index) => index + 1 === position ? 1 - line : line)
        expect(changedHexagram(hexagram, [position]).lines).toEqual(expected)
        count++
      }
    }
    expect(count).toBe(384)
    expect(changedHexagram(getHexagram(2, 3), [1]).fullName).toBe('泽山咸')
    expect(changedHexagram(getHexagram(1, 5), [5]).fullName).toBe('火风鼎')
    expect(changedHexagram(getHexagram(1, 1), [1, 2, 3, 4, 5, 6]).fullName).toBe('坤为地')
  })

  it('传统爻题与阴阳、爻位一致', () => {
    for (const hexagram of HEXAGRAMS) hexagram.lines.forEach((line, index) => {
      const stem = line ? '九' : '六'
      const position = ['初', '二', '三', '四', '五', '上'][index]
      const expected = index === 0 ? `初${stem}` : index === 5 ? `上${stem}` : `${stem}${position}`
      expect(hexagram.text.lines[index].label).toBe(expected)
    })
  })

  it('完整实现五行月令的旺相休囚死', () => {
    const cases = [
      ['木', '木火水金土'], ['火', '火土木水金'], ['金', '金水土火木'], ['水', '水木金土火'], ['土', '土金火木水'],
    ] as const
    for (const [month, elements] of cases) {
      expect(elements.split('').map((element) => seasonalState(element as never, month))).toEqual(['旺', '相', '休', '囚', '死'])
    }
  })
})
