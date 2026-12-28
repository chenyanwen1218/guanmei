import { describe, expect, it } from 'vitest'
import { HEXAGRAMS, changedHexagram, getHexagram, hexagramFromLines, nuclearHexagram, trigramFromLines } from '../src/lib/iching'
import { computeCast } from '../src/lib/meihua'
import { createReading, relationName } from '../src/lib/interpret'
import { elementRelation, lineLabel, movingLineFromTotal, numberToTrigram } from '../src/lib/trigram'
import type { CastComputation, CastInput, ElementRelation, FiveElement, RuleSettings, TrigramId, Yao } from '../src/lib/types'

// 独立参照：先天八卦的爻线、手工文王卦表、明确的传统爻位。
// 不用被测函数生成预期。公历日期只作固定算例夹具，不指称古籍事件发生于该日。
const TRIGRAM_REFERENCE = {
  乾: { id: 1, lines: '111', element: '金' },
  兑: { id: 2, lines: '110', element: '金' },
  离: { id: 3, lines: '101', element: '火' },
  震: { id: 4, lines: '100', element: '木' },
  巽: { id: 5, lines: '011', element: '木' },
  坎: { id: 6, lines: '010', element: '水' },
  艮: { id: 7, lines: '001', element: '土' },
  坤: { id: 8, lines: '000', element: '土' },
} as const satisfies Record<string, { id: TrigramId; lines: string; element: FiveElement }>
type TrigramName = keyof typeof TRIGRAM_REFERENCE

// 文王序、上卦、下卦、卦名、完整卦名，独立固定而非导入生产数据作预期。
const KING_WEN_TABLE = [
  [1, '乾', '乾', '乾', '乾为天'],
  [2, '坤', '坤', '坤', '坤为地'],
  [3, '坎', '震', '屯', '水雷屯'],
  [4, '艮', '坎', '蒙', '山水蒙'],
  [5, '坎', '乾', '需', '水天需'],
  [6, '乾', '坎', '讼', '天水讼'],
  [7, '坤', '坎', '师', '地水师'],
  [8, '坎', '坤', '比', '水地比'],
  [9, '巽', '乾', '小畜', '风天小畜'],
  [10, '乾', '兑', '履', '天泽履'],
  [11, '坤', '乾', '泰', '地天泰'],
  [12, '乾', '坤', '否', '天地否'],
  [13, '乾', '离', '同人', '天火同人'],
  [14, '离', '乾', '大有', '火天大有'],
  [15, '坤', '艮', '谦', '地山谦'],
  [16, '震', '坤', '豫', '雷地豫'],
  [17, '兑', '震', '随', '泽雷随'],
  [18, '艮', '巽', '蛊', '山风蛊'],
  [19, '坤', '兑', '临', '地泽临'],
  [20, '巽', '坤', '观', '风地观'],
  [21, '离', '震', '噬嗑', '火雷噬嗑'],
  [22, '艮', '离', '贲', '山火贲'],
  [23, '艮', '坤', '剥', '山地剥'],
  [24, '坤', '震', '复', '地雷复'],
  [25, '乾', '震', '无妄', '天雷无妄'],
  [26, '艮', '乾', '大畜', '山天大畜'],
  [27, '艮', '震', '颐', '山雷颐'],
  [28, '兑', '巽', '大过', '泽风大过'],
  [29, '坎', '坎', '坎', '坎为水'],
  [30, '离', '离', '离', '离为火'],
  [31, '兑', '艮', '咸', '泽山咸'],
  [32, '震', '巽', '恒', '雷风恒'],
  [33, '乾', '艮', '遁', '天山遁'],
  [34, '震', '乾', '大壮', '雷天大壮'],
  [35, '离', '坤', '晋', '火地晋'],
  [36, '坤', '离', '明夷', '地火明夷'],
  [37, '巽', '离', '家人', '风火家人'],
  [38, '离', '兑', '睽', '火泽睽'],
  [39, '坎', '艮', '蹇', '水山蹇'],
  [40, '震', '坎', '解', '雷水解'],
  [41, '艮', '兑', '损', '山泽损'],
  [42, '巽', '震', '益', '风雷益'],
  [43, '兑', '乾', '夬', '泽天夬'],
  [44, '乾', '巽', '姤', '天风姤'],
  [45, '兑', '坤', '萃', '泽地萃'],
  [46, '坤', '巽', '升', '地风升'],
  [47, '兑', '坎', '困', '泽水困'],
  [48, '坎', '巽', '井', '水风井'],
  [49, '兑', '离', '革', '泽火革'],
  [50, '离', '巽', '鼎', '火风鼎'],
  [51, '震', '震', '震', '震为雷'],
  [52, '艮', '艮', '艮', '艮为山'],
  [53, '巽', '艮', '渐', '风山渐'],
  [54, '震', '兑', '归妹', '雷泽归妹'],
  [55, '震', '离', '丰', '雷火丰'],
  [56, '离', '艮', '旅', '火山旅'],
  [57, '巽', '巽', '巽', '巽为风'],
  [58, '兑', '兑', '兑', '兑为泽'],
  [59, '巽', '坎', '涣', '风水涣'],
  [60, '坎', '兑', '节', '水泽节'],
  [61, '巽', '兑', '中孚', '风泽中孚'],
  [62, '震', '艮', '小过', '雷山小过'],
  [63, '坎', '离', '既济', '水火既济'],
  [64, '离', '坎', '未济', '火水未济'],
] as const
const KING_WEN_SYMBOLS = Array.from('䷀䷁䷂䷃䷄䷅䷆䷇䷈䷉䷊䷋䷌䷍䷎䷏䷐䷑䷒䷓䷔䷕䷖䷗䷘䷙䷚䷛䷜䷝䷞䷟䷠䷡䷢䷣䷤䷥䷦䷧䷨䷩䷪䷫䷬䷭䷮䷯䷰䷱䷲䷳䷴䷵䷶䷷䷸䷹䷺䷻䷼䷽䷾䷿')

const RULES = { dayBoundary: 'midnight', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'beijing', longitude: 120 } as const satisfies RuleSettings
// 该日的本版观梅算例输入为辰5、十二月12、十七日17；时数1至12对应整点子至亥时。
const HOURS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22] as const
const LINE_LABELS = {
  0: ['初六', '六二', '六三', '六四', '六五', '上六'],
  1: ['初九', '九二', '九三', '九四', '九五', '上九'],
} as const
const MOVING_BY_REMAINDER = [6, 1, 2, 3, 4, 5] as const
// 传统互卦：二、三、四爻为下互，三、四、五爻为上互；这里以初爻为第一位。
const MUTUAL_POSITIONS = [2, 3, 4, 3, 4, 5] as const
const BODY_SIDES = ['lower', 'lower', 'lower', 'upper', 'upper', 'upper'] as const
const FIVE_ELEMENTS = ['木', '火', '土', '金', '水'] as const
type RawRelation = 'same' | 'generates' | 'generated' | 'controls' | 'controlled'
const ELEMENT_REFERENCE: Record<FiveElement, Record<FiveElement, RawRelation>> = {
  木: { 木: 'same', 火: 'generates', 土: 'controls', 金: 'controlled', 水: 'generated' },
  火: { 木: 'generated', 火: 'same', 土: 'generates', 金: 'controls', 水: 'controlled' },
  土: { 木: 'controlled', 火: 'generated', 土: 'same', 金: 'generates', 水: 'controls' },
  金: { 木: 'controls', 火: 'controlled', 土: 'generated', 金: 'same', 水: 'generates' },
  水: { 木: 'generates', 火: 'controls', 土: 'controlled', 金: 'generated', 水: 'same' },
}
const BODY_USE_NAMES: Record<RawRelation, ElementRelation> = {
  same: '比和', generates: '体生用', generated: '用生体', controls: '体克用', controlled: '用克体',
}

const reference = (name: TrigramName) => ({ name, ...TRIGRAM_REFERENCE[name] })
const yaoBits = (bits: string): Yao[] => bits.split('').map((bit) => bit === '1' ? 1 : 0)
function hexagramNamed(fullName: string) {
  const row = KING_WEN_TABLE.find((item) => item[4] === fullName)
  if (!row) throw new Error(`独立卦表缺少：${fullName}`)
  return getHexagram(reference(row[1]).id, reference(row[2]).id)
}
function expectedByBits(bits: string) {
  const row = KING_WEN_TABLE.find((item) => {
    const lower = reference(item[2])
    const upper = reference(item[1])
    const combined = `${lower.lines}${upper.lines}`
    return combined === bits
  })
  if (!row) throw new Error(`独立卦表缺少爻线：${bits}`)
  return row
}
function numberInput(upperNumber: number, lowerNumber: number, timeNumber = 1): CastInput {
  const hour = HOURS[timeNumber - 1]
  if (hour === undefined) throw new Error('测试时数须为 1 至 12。')
  return { method: 'number', datetime: `2025-01-16T${String(hour).padStart(2, '0')}:00`, upperNumber, lowerNumber, options: { ...RULES } }
}
function readingOf(cast: CastComputation) {
  return createReading(cast, '眼下这件事有什么值得留意？', '日常')
}

describe('六十四卦映射与从初爻起的爻序', () => {
  it('全部 64 卦符合独立文王序、上下卦、卦名、卦符与爻线', () => {
    const numbers = Array.from({ length: 64 }, (_, index) => index + 1)
    expect(KING_WEN_TABLE.map((row) => row[0])).toEqual(numbers)
    expect(KING_WEN_SYMBOLS).toHaveLength(64)
    expect(HEXAGRAMS).toHaveLength(64)
    expect(HEXAGRAMS.map((hexagram) => hexagram.number)).toEqual(numbers)
    expect(new Set(HEXAGRAMS.map((hexagram) => hexagram.key)).size).toBe(64)
    for (const [number, upperName, lowerName, name, fullName] of KING_WEN_TABLE) {
      const upper = reference(upperName)
      const lower = reference(lowerName)
      const bits = lower.lines + upper.lines
      const lines = yaoBits(bits)
      expect(getHexagram(upper.id, lower.id)).toMatchObject({
        key: `${upper.id}:${lower.id}`, number, name, fullName, symbol: KING_WEN_SYMBOLS[number - 1], lines,
        text: { number, name, fullName, upperTrigram: upperName, lowerTrigram: lowerName, binary: bits },
      })
      expect(hexagramFromLines(lines)).toMatchObject({ number, name, fullName })
    }
  })

  it('先天八卦的爻线从下往上，兑与巽不能上下颠倒', () => {
    for (const name of Object.keys(TRIGRAM_REFERENCE) as TrigramName[]) {
      const trigram = reference(name)
      expect(numberToTrigram(trigram.id)).toMatchObject({ id: trigram.id, name, element: trigram.element, lines: yaoBits(trigram.lines) })
      expect(trigramFromLines(yaoBits(trigram.lines))).toMatchObject({ id: trigram.id, name })
    }
    expect(trigramFromLines([1, 1, 0]).name).toBe('兑')
    expect(trigramFromLines([0, 1, 1]).name).toBe('巽')
  })

  it('六爻数组初爻在前、上爻在后，文王序不等于上下卦数的排列', () => {
    expect(hexagramFromLines([0, 0, 0, 1, 1, 1])).toMatchObject({ number: 12, fullName: '天地否' })
    expect(hexagramFromLines([1, 1, 1, 0, 0, 0])).toMatchObject({ number: 11, fullName: '地天泰' })
    expect(hexagramFromLines([1, 0, 0, 1, 1, 0])).toMatchObject({ number: 17, fullName: '泽雷随' })
    expect(hexagramFromLines([1, 1, 0, 1, 0, 0])).toMatchObject({ number: 54, fullName: '雷泽归妹' })
    expect(getHexagram(1, 8).fullName).toBe('天地否')
    expect(getHexagram(8, 1).fullName).toBe('地天泰')
    expect(getHexagram(3, 6).fullName).toBe('火水未济')
    expect(getHexagram(6, 3).fullName).toBe('水火既济')
  })

  it('先天数与动爻余数的整除例外使用固定预期，不把 0 当结果', () => {
    for (const [total, name] of [[1, '乾'], [8, '坤'], [9, '乾'], [16, '坤'], [24, '坤'], [999999999, '艮']] as const) {
      expect(numberToTrigram(total).name).toBe(name)
    }
    for (const [total, line] of [[1, 1], [5, 5], [6, 6], [7, 1], [12, 6], [18, 6], [999999999, 3]] as const) {
      expect(movingLineFromTotal(total)).toBe(line)
    }
    for (const invalid of [0, -6, 1.5, NaN, Infinity, 1_000_000_000]) {
      expect(() => numberToTrigram(invalid)).toThrow(RangeError)
      expect(() => movingLineFromTotal(invalid)).toThrow(RangeError)
    }
  })
})

describe('互卦与变卦的独立卦表对照', () => {
  it('十二个固定互卦算例覆盖非自互、上下不对称及重复爻线', () => {
    const cases = [
      ['泽火革', '天风姤', '011111'],
      ['天地否', '风山渐', '001011'],
      ['地天泰', '雷泽归妹', '110100'],
      ['坎为水', '山雷颐', '100001'],
      ['离为火', '泽风大过', '011110'],
      ['水火既济', '火水未济', '010101'],
      ['火水未济', '水火既济', '101010'],
      ['泽雷随', '风山渐', '001011'],
      ['雷泽归妹', '水火既济', '101010'],
      ['泽风大过', '乾为天', '111111'],
      ['地雷复', '坤为地', '000000'],
      ['山地剥', '坤为地', '000000'],
    ] as const
    for (const [originalName, expectedName, expectedBits] of cases) {
      const expected = KING_WEN_TABLE.find((row) => row[4] === expectedName)!
      expect(nuclearHexagram(hexagramNamed(originalName))).toMatchObject({ number: expected[0], fullName: expectedName, lines: yaoBits(expectedBits) })
    }
  })

  it('全部 64 互卦按固定传统爻位对照独立文王卦表', () => {
    expect(KING_WEN_TABLE).toHaveLength(64)
    for (const [number, upperName, lowerName] of KING_WEN_TABLE) {
      const original = getHexagram(reference(upperName).id, reference(lowerName).id)
      const bits = reference(lowerName).lines + reference(upperName).lines
      const expectedBits = MUTUAL_POSITIONS.map((position) => bits[position - 1]).join('')
      const expected = expectedByBits(expectedBits)
      expect(nuclearHexagram(original)).toMatchObject({ number: expected[0], fullName: expected[4], lines: yaoBits(expectedBits) })
      expect(original.number).toBe(number)
    }
  })

  it('变卦只换指定爻，空动爻不变，重复和次序不造成二次翻爻', () => {
    const cases: readonly (readonly [string, readonly number[], string, string])[] = [
      ['乾为天', [6], '泽天夬', '111110'],
      ['坤为地', [6], '山地剥', '000001'],
      ['天地否', [6], '泽地萃', '000110'],
      ['泽火革', [1], '泽山咸', '001110'],
      ['天风姤', [5], '火风鼎', '011101'],
      ['山水蒙', [3], '山风蛊', '011001'],
      ['山水蒙', [4], '火水未济', '010101'],
      ['天地否', [1, 4], '风雷益', '100011'],
      ['乾为天', [1, 3, 5], '火水未济', '010101'],
      ['乾为天', [2, 4, 6], '水火既济', '101010'],
      ['天地否', [4, 1, 4], '风雷益', '100011'],
    ]
    for (const [originalName, positions, expectedName, expectedBits] of cases) {
      const original = hexagramNamed(originalName)
      const snapshot = [...original.lines]
      const moving = Object.freeze([...positions])
      const expected = KING_WEN_TABLE.find((row) => row[4] === expectedName)!
      expect(changedHexagram(original, moving)).toMatchObject({ number: expected[0], fullName: expectedName, lines: yaoBits(expectedBits) })
      expect(original.lines).toEqual(snapshot)
      expect(moving).toEqual(positions)
    }
    expect(changedHexagram(hexagramNamed('风山渐'), [])).toMatchObject({ number: 53, fullName: '风山渐', lines: [0, 0, 1, 0, 1, 1] })
  })

  it('全部 64 × 6 单爻变化，用独立卦表及二进制异或参照验证 384 种', () => {
    let count = 0
    for (const [, upperName, lowerName] of KING_WEN_TABLE) {
      const original = getHexagram(reference(upperName).id, reference(lowerName).id)
      const originalBits = reference(lowerName).lines + reference(upperName).lines
      for (let position = 1; position <= 6; position++) {
        // 爻线串以初爻为最高有效位；只翻转对应的一位，再查独立文王表。
        const expectedBits = (Number.parseInt(originalBits, 2) ^ (1 << (6 - position))).toString(2).padStart(6, '0')
        const expected = expectedByBits(expectedBits)
        expect(changedHexagram(original, [position])).toMatchObject({ number: expected[0], fullName: expected[4], symbol: KING_WEN_SYMBOLS[expected[0] - 1], lines: yaoBits(expectedBits) })
        expect(original.lines).toEqual(yaoBits(originalBits))
        count++
      }
    }
    expect(count).toBe(384)
  })
})

describe('先天动爻、本卦用卦与体用生克', () => {
  it('全部 64 × 6 起卦的动爻、原用卦位置、本卦用卦、变卦与原文爻题一致', () => {
    let count = 0
    for (const [, upperName, lowerName, , fullName] of KING_WEN_TABLE) {
      const upper = reference(upperName)
      const lower = reference(lowerName)
      const bits = lower.lines + upper.lines
      for (let position = 1; position <= 6; position++) {
        const timeNumber = MOVING_BY_REMAINDER[(position - (upper.id + lower.id) % 6 + 6) % 6]
        const cast = computeCast(numberInput(upper.id, lower.id, timeNumber))
        const bodyReference = position <= 3 ? upper : lower
        const useReference = position <= 3 ? lower : upper
        const expectedBits = (Number.parseInt(bits, 2) ^ (1 << (6 - position))).toString(2).padStart(6, '0')
        const expected = expectedByBits(expectedBits)
        const side = BODY_SIDES[position - 1]
        expect(cast).toMatchObject({ hexagram: { fullName }, movingLine: position, changingLines: [position], movingSide: side, body: { name: bodyReference.name, element: bodyReference.element }, use: { name: useReference.name, element: useReference.element }, bodyUseMode: 'normal', changed: { number: expected[0], fullName: expected[4], lines: yaoBits(expectedBits) } })
        const total = upper.id + lower.id + timeNumber
        expect(cast.arithmetic.moving).toEqual({ label: '动爻', expression: `${upper.id} + ${lower.id} + ${timeNumber}`, total, remainder: total % 6, value: position, result: `第 ${position} 爻` })
        expect(relationName(cast)).toBe(BODY_USE_NAMES[ELEMENT_REFERENCE[bodyReference.element][useReference.element]])
        const reading = readingOf(cast)
        expect(reading.movingText).toEqual({ label: LINE_LABELS[Number(bits[position - 1]) as Yao][position - 1], text: cast.hexagram.text.lines[position - 1].text })
        expect(reading.movingText.label).not.toBe(cast.changed.text.lines[position - 1].label)
        count++
      }
    }
    expect(count).toBe(384)
  })

  it('观梅初爻动：用卦仍取本卦离火，变后的艮土仅参与明示的本版比较', () => {
    const cast = computeCast({ method: 'time', datetime: '2025-01-16T16:00', options: { ...RULES } })
    expect(cast.calendar).toMatchObject({ yearNumber: 5, monthNumber: 12, dayNumber: 17, timeNumber: 9 })
    expect(cast.arithmetic.upper).toMatchObject({ total: 34, remainder: 2, value: 2, result: '兑' })
    expect(cast.arithmetic.lower).toMatchObject({ total: 43, remainder: 3, value: 3, result: '离' })
    expect(cast.arithmetic.moving).toMatchObject({ total: 43, remainder: 1, value: 1 })
    expect(cast).toMatchObject({ hexagram: { number: 49, fullName: '泽火革' }, nuclear: { number: 44, fullName: '天风姤' }, changed: { number: 31, fullName: '泽山咸' }, movingLine: 1, changingLines: [1], movingSide: 'lower', body: { name: '兑', element: '金' }, use: { name: '离', element: '火' }, bodyUseMode: 'normal' })
    const reading = readingOf(cast)
    expect(relationName(cast)).toBe('用克体')
    expect(reading.relation).toBe('用克体')
    expect(reading.bodyUse).toContain('体卦兑属金，用卦离属火')
    expect(reading.bodyUse).toContain('用克体')
    expect(reading.movingText.label).toBe('初九') // 咸初六是变后爻题，不能拿来冒充革初九。
    expect(reading.movingText.text).toBe(cast.hexagram.text.lines[0].text)
    expect(reading.change).toContain('原用卦位置变为艮（土）')
    expect(reading.change).toContain('变生体')
    expect(reading.change).toMatch(/本版.{0,12}变用|变用.{0,12}本版/)
  })

  it('第 6 爻动只产生一个动爻，与明确的六爻皆动状态不同', () => {
    const single = computeCast(numberInput(1, 8, 3)) // 1 + 8 + 3 = 12，余0，本版取上爻单独动。
    expect(single).toMatchObject({ hexagram: { fullName: '天地否' }, movingLine: 6, changingLines: [6], changed: { fullName: '泽地萃' }, movingSide: 'upper', body: { name: '坤' }, use: { name: '乾' }, bodyUseMode: 'normal' })
    // 明确模拟另一种接口状态：六爻皆变，有完整变卦；体用字段残留也不应自动成断语。
    const allChanging: CastComputation = {
      ...single, changingLines: [1, 2, 3, 4, 5, 6], changed: hexagramNamed('地天泰'), movingSide: null, bodyUseMode: 'all-changing',
    }
    const reading = readingOf(allChanging)
    expect({ single: single.changingLines, allChanging: allChanging.changingLines, singleMode: single.bodyUseMode, allChangingMode: allChanging.bodyUseMode }).toEqual({ single: [6], allChanging: [1, 2, 3, 4, 5, 6], singleMode: 'normal', allChangingMode: 'all-changing' })
    expect({ relation: relationName(allChanging), readingRelation: reading.relation, title: reading.title, bodySeason: reading.bodySeason }).toEqual({ relation: null, readingRelation: null, title: '六爻皆动 · 保留判断', bodySeason: null })
    expect(reading.bodyUse).toBe('六爻皆动时，本版不自动划分体用或判断吉凶，请先核对记录来源与版本。')
    expect(reading.change).not.toMatch(/变用五行比较|原用卦位置变为/)
    expect(reading.notices.join('')).toContain('六爻皆动时不自动判断体用')
  })

  it('五行 25 组关系符合独立的生克方向表', () => {
    let count = 0
    for (const from of FIVE_ELEMENTS) for (const to of FIVE_ELEMENTS) {
      expect(elementRelation(from, to)).toBe(ELEMENT_REFERENCE[from][to])
      count++
    }
    expect(count).toBe(25)
  })

  it('体用生克标签的五种方向正确，不能颠倒谁生谁、谁克谁', () => {
    const cases = [
      ['乾', '乾', '比和'], ['坎', '乾', '用生体'], ['乾', '坎', '体生用'], ['乾', '离', '用克体'], ['离', '乾', '体克用'],
    ] as const
    for (const [bodyName, useName, expected] of cases) {
      const hexagram = getHexagram(reference(bodyName).id, reference(useName).id)
      expect(relationName({ body: hexagram.upper, use: hexagram.lower, bodyUseMode: 'normal' })).toBe(expected)
    }
  })

  it('六个动爻的阳爻与阴爻爻题采用固定对照表', () => {
    expect(LINE_LABELS[1].map((_, index) => lineLabel(1, index))).toEqual(['初九', '九二', '九三', '九四', '九五', '上九'])
    expect(LINE_LABELS[0].map((_, index) => lineLabel(0, index))).toEqual(['初六', '六二', '六三', '六四', '六五', '上六'])
    for (const [, upperName, lowerName] of KING_WEN_TABLE) {
      const original = getHexagram(reference(upperName).id, reference(lowerName).id)
      original.lines.forEach((bit, index) => {
        expect(lineLabel(bit, index)).toBe(LINE_LABELS[bit][index])
        expect(original.text.lines[index].label).toBe(LINE_LABELS[bit][index])
      })
    }
  })

  it('乾坤上爻单独动仍取上九、上六，不把用九用六冒充唯一动爻', () => {
    const qian = computeCast(numberInput(1, 1, 4)) // 1 + 1 + 4 = 6，余0取上爻。
    const kun = computeCast(numberInput(8, 8, 2)) // 8 + 8 + 2 = 18，余0取上爻。
    expect(qian).toMatchObject({ hexagram: { number: 1, fullName: '乾为天' }, movingLine: 6, changingLines: [6], changed: { number: 43, fullName: '泽天夬' }, bodyUseMode: 'normal' })
    expect(kun).toMatchObject({ hexagram: { number: 2, fullName: '坤为地' }, movingLine: 6, changingLines: [6], changed: { number: 23, fullName: '山地剥' }, bodyUseMode: 'normal' })
    expect(readingOf(qian).movingText).toEqual({ label: '上九', text: qian.hexagram.text.lines[5].text })
    expect(readingOf(kun).movingText).toEqual({ label: '上六', text: kun.hexagram.text.lines[5].text })
  })

  it('拒绝越界或非整数爻位，不生成九undefined等伪爻题', () => {
    for (const invalid of [-1, 6, 1.5, NaN, Infinity]) {
      expect(() => lineLabel(1, invalid)).toThrow(RangeError)
      expect(() => lineLabel(0, invalid)).toThrow(RangeError)
    }
  })
})

const CHANGED_USE_CASES = [
  { upper: 1, lower: 3, timeNumber: 4, original: '天火同人', changed: '乾为天', line: 2, use: '离', element: '火', relation: '用克体', changedUse: '乾', changedElement: '金', comparison: '比和' },
  { upper: 1, lower: 4, timeNumber: 2, original: '天雷无妄', changed: '天地否', line: 1, use: '震', element: '木', relation: '体克用', changedUse: '坤', changedElement: '土', comparison: '变生体' },
  { upper: 1, lower: 5, timeNumber: 3, original: '天风姤', changed: '天水讼', line: 3, use: '巽', element: '木', relation: '体克用', changedUse: '坎', changedElement: '水', comparison: '变被体生' },
  { upper: 1, lower: 4, timeNumber: 4, original: '天雷无妄', changed: '天火同人', line: 3, use: '震', element: '木', relation: '体克用', changedUse: '离', changedElement: '火', comparison: '变克体' },
  { upper: 1, lower: 6, timeNumber: 2, original: '天水讼', changed: '天风姤', line: 3, use: '坎', element: '水', relation: '体生用', changedUse: '巽', changedElement: '木', comparison: '变被体克' },
] as const

describe('本版变用比较的边界与出处', () => {
  it.each(CHANGED_USE_CASES)('$original → $changed 的变用比较方向正确', (fixture) => {
    const cast = computeCast(numberInput(fixture.upper, fixture.lower, fixture.timeNumber))
    const reading = readingOf(cast)
    expect(cast).toMatchObject({ hexagram: { fullName: fixture.original }, changed: { fullName: fixture.changed }, movingLine: fixture.line, movingSide: 'lower', body: { name: '乾', element: '金' }, use: { name: fixture.use, element: fixture.element } })
    expect(relationName(cast)).toBe(fixture.relation)
    expect(reading.change).toContain(`原用卦位置变为${fixture.changedUse}（${fixture.changedElement}）`)
    expect(reading.change).toContain(`相对体卦为“${fixture.comparison}”`)
    expect(reading.change).toMatch(/本版.{0,12}变用|变用.{0,12}本版/)
    expect(reading.change).not.toMatch(/唯一古法|唯一标准|唯一解释|传统唯一定法/)
    expect(cast.body).toMatchObject({ name: '乾', element: '金' })
  })

  it('结构化出处须把变用比较标为本版规则，不能冒充唯一古法', () => {
    const cast = computeCast(numberInput(1, 8, 3))
    const reading = readingOf(cast)
    expect(reading.change).toMatch(/本版.{0,12}变用|变用.{0,12}本版/)
    expect(cast.conventions.join('')).toMatch(/报数约定.{0,15}非唯一古法/)
    const basis = reading.basis ?? []
    const comparisonBasis = basis.filter((item) => /变用/.test(`${item.title} ${item.text}`))
    expect(comparisonBasis.length).toBeGreaterThan(0)
    for (const item of comparisonBasis) {
      expect(item.kind).toBe('本版规则')
      expect(`${item.title} ${item.text}`).toMatch(/本版|约定/)
      expect(`${item.title} ${item.text}`).not.toMatch(/唯一古法|唯一标准|唯一解释|传统唯一定法/)
    }
  })
})
