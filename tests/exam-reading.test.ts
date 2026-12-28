import { describe, expect, it } from 'vitest'
import { createExamReading, isAcademicQuestion } from '../src/lib/exam-reading'
import type { ExamReadingFactory } from '../src/lib/exam-reading-types'
import { HEXAGRAMS, changedHexagram, getHexagram, nuclearHexagram } from '../src/lib/iching'
import { computeCast } from '../src/lib/meihua'
import { DEFAULT_RULES } from '../src/lib/types'
import type { CastComputation } from '../src/lib/types'

const examFactory: ExamReadingFactory = createExamReading

function createComputation(upperId: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, lowerId: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, movingLine: 1 | 2 | 3 | 4 | 5 | 6, monthBranch: CastComputation['calendar']['monthBranch'] = '午', monthElement: CastComputation['calendar']['monthElement'] = '火'): CastComputation {
  const hexagram = getHexagram(upperId, lowerId)
  const nuclear = nuclearHexagram(hexagram)
  const changed = changedHexagram(hexagram, [movingLine])
  const movingSide = movingLine <= 3 ? 'lower' : 'upper'
  const body = movingSide === 'lower' ? hexagram.upper : hexagram.lower
  const use = movingSide === 'lower' ? hexagram.lower : hexagram.upper
  return {
    algorithmVersion: 'meihua-1.0',
    input: { method: 'number', datetime: '2025-06-15T06:00', upperNumber: upperId, lowerNumber: lowerId, options: DEFAULT_RULES },
    calendar: {
      inputTime: '2025-06-15T06:00',
      effectiveTime: '2025-06-15T06:00:00',
      dateAssigned: '2025-06-15T06:00:00',
      yearNumber: 7,
      monthNumber: 5,
      dayNumber: 20,
      timeNumber: 4,
      yearBranch: '巳',
      timeBranch: '卯',
      lunarYear: 2025,
      lunarMonth: 5,
      lunarDay: 20,
      lunarLabel: '乙巳年 · 农历五月二十',
      isLeapMonth: false,
      monthBranch,
      monthElement,
      solarCorrectionMinutes: 0,
      dayGanZhi: '乙卯',
      rules: DEFAULT_RULES,
      warnings: [],
    },
    hexagram,
    nuclear,
    changed,
    movingLine,
    changingLines: [movingLine],
    body,
    use,
    movingSide,
    bodyUseMode: 'normal',
    arithmetic: {
      upper: { label: '上卦', expression: String(upperId), total: upperId, remainder: upperId % 8, value: upperId, result: hexagram.upper.name },
      lower: { label: '下卦', expression: String(lowerId), total: lowerId, remainder: lowerId % 8, value: lowerId, result: hexagram.lower.name },
      moving: { label: '动爻', expression: String(movingLine), total: movingLine, remainder: movingLine % 6, value: movingLine, result: `第 ${movingLine} 爻` },
    },
    conventions: ['先天卦数：乾一、兑二、离三、震四、巽五、坎六、艮七、坤八。'],
  }
}

function flattenReadingText(reading: NonNullable<ReturnType<typeof createExamReading>>): string {
  return [
    reading.headline,
    reading.summary,
    reading.scripture.label,
    reading.scripture.text,
    reading.scripture.interpretation,
    ...reading.factors.flatMap((factor) => [factor.label, factor.value, factor.explanation]),
    reading.process,
    reading.outcome,
    ...reading.reflectionQuestions,
    ...reading.actions,
    ...reading.cautions,
    ...reading.conventions,
  ].join('\n')
}

describe('学业问题识别与上下文提取', () => {
  it('准确识别考试、升学与学习类问题', () => {
    const academicQuestions = [
      '替外甥女问中考成绩如何？',
      '替外甥女问中考成绩',
      '这次高考我需要注意什么？',
      '帮我儿子看看这次高考志愿填报',
      '我最近学习状态怎么样？',
      '考研能上岸吗？',
      '公务员考试和事业编考编顺利吗',
      '期末数学能考好吗',
      '毕业论文答辩进展如何',
      '四六级备考要注意什么',
      '雅思能过吗',
      '孩子偏科严重，学习压力大怎么办',
      '小升初择校怎么选',
      '录取通知书什么时候来',
      '替朋友问研究生复试',
      '今年读书运如何',
      '替闺女问这次中考怎么样？',
      '帮甥女看看期末考试',
      '替姨甥问这次考试要注意什么',
    ]
    for (const question of academicQuestions) {
      expect(isAcademicQuestion(question), question).toBe(true)
    }
  })

  it('拒绝非学业问题、空输入及易误判的日常/工作/情感语境', () => {
    const nonAcademicQuestions = [
      '',
      '   ',
      '今天晚饭去哪里吃？',
      '最近工作升职顺利吗？',
      '我考虑要不要跳槽换工作',
      '请帮我参考一下这份合同',
      '这个方案值得认真思考一下',
      '今年年终考核成绩怎么样',
      '我这个月销售成绩如何？',
      '投资股票的成绩怎么样？',
      '法庭答辩会不会顺利？',
      '去做志愿者活动顺利吗？',
      '暗恋老师，我们有缘分吗？',
      '喜欢同学，能在一起吗？',
      '感情什么时候能上岸？',
      '投资学校旁边的商铺能赚钱吗？',
      '这个问题有待考证吗？',
      '不问考试，今天吃什么？',
      '此刻，有什么值得我留意？',
      '面对眼前的变化，有什么值得留意？',
    ]
    for (const question of nonAcademicQuestions) {
      expect(isAcademicQuestion(question), question).toBe(false)
    }
  })

  it('非学业输入调用 createExamReading 一律返回 null', () => {
    const computation = computeCast({ method: 'time', datetime: '2025-01-16T16:00', options: DEFAULT_RULES })
    for (const question of ['', '今天出门旅行顺利吗？', '我考虑要不要换工作', '伴侣关系如何？', '今年年终考核成绩怎么样']) {
      expect(examFactory(computation, question)).toBeNull()
    }
  })
})

describe('水山蹇五爻动互未济变谦样例', () => {
  it('准确排盘并引用“大蹇，朋来”“大蹇朋来，以中节也”与离线白话爻辞', () => {
    const computation = computeCast({
      method: 'number',
      datetime: '2025-06-15T06:00',
      upperNumber: 6,
      lowerNumber: 7,
      options: DEFAULT_RULES,
    })
    expect(computation.hexagram.fullName).toBe('水山蹇')
    expect(computation.movingLine).toBe(5)
    expect(computation.nuclear.fullName).toBe('火水未济')
    expect(computation.changed.fullName).toBe('地山谦')
    expect(computation.body?.name).toBe('艮')
    expect(computation.use?.name).toBe('坎')

    const reading = createExamReading(computation, '替外甥女问中考成绩如何？')
    expect(reading).not.toBeNull()
    expect(reading!.headline).toContain('水山蹇')
    expect(reading!.summary).toContain('火水未济')
    expect(reading!.summary).toContain('地山谦')
    expect(reading!.summary).toContain('体克用')
    expect(reading!.summary).toContain('外甥女')
    expect(reading!.summary).toContain('起卦代问者')
    expect(reading!.summary).toContain('所问考生')
    expect(reading!.summary).toContain('所问事项')
    expect(reading!.summary.length).toBeLessThan(100)
    expect(reading!.summary).not.toContain('不提供具体成绩')

    // 经文原句与《小象》分标，同时在 text 与 interpretation 均完整引用现有离线白话爻辞
    expect(reading!.scripture.label).toContain('九五爻辞')
    expect(reading!.scripture.label).toContain('小象')
    expect(reading!.scripture.text).toContain('大蹇，朋来')
    expect(reading!.scripture.text).toContain('大蹇朋来，以中节也')
    expect(reading!.scripture.text).toContain('面临巨大的艰难，志同道合的朋友前来相助。')
    expect(reading!.scripture.interpretation).toContain('面临巨大的艰难，志同道合的朋友前来相助。')
    expect(reading!.scripture.interpretation).toContain('山上有水，蹇；君子以反身修德')
    expect(reading!.scripture.interpretation).toContain('见险而能止')
    expect(reading!.scripture.interpretation).toContain('不可附会为“中考”双关')
    expect(reading!.scripture.interpretation).toContain('无现场外应')
    expect(reading!.scripture.interpretation).toContain('不补造具体人物或具体事件')

    // 过程与变卦比较明确标为本版约定，不称唯一古法
    expect(reading!.process).toContain('火水未济')
    expect(reading!.process).toContain('本版约定')
    expect(reading!.process).toContain('并非唯一古法')
    expect(reading!.outcome).toContain('地山谦')
    expect(reading!.outcome).toContain('先难后助')
    expect(reading!.outcome).toContain('既非《周易·蹇》原句，亦非《梅花易数》原句')
    expect(reading!.outcome).toContain('用吉变凶者，先吉后凶')
    expect(reading!.outcome).toContain('不可将“以中节也”附会为中考双关')
    expect(reading!.outcome).toContain('适用条件')
    expect(reading!.outcome).toContain('不直断分数或录取结果')

    // 上互离火生扶体卦艮土、下互坎水体克可制；五态查表标为本版约定而非古籍原文
    const nuclearCompareFactor = reading!.factors.find((factor) => factor.label.includes('互卦上下五行比较'))
    expect(nuclearCompareFactor).toBeDefined()
    expect(nuclearCompareFactor!.basis).toBe('convention')
    expect(nuclearCompareFactor!.value).toContain('生扶体卦')
    expect(nuclearCompareFactor!.value).toContain('体克（可制）')
    expect(nuclearCompareFactor!.explanation).toContain('不称为唯一古法算法')

    const seasonalFactor = reading!.factors.find((factor) => factor.label.includes('月令衰旺'))
    expect(seasonalFactor).toBeDefined()
    expect(seasonalFactor!.basis).toBe('convention')
    expect(seasonalFactor!.explanation).toContain('卷二“衰旺论”')
    expect(seasonalFactor!.explanation).toContain('既明生克，当看衰旺')
    expect(seasonalFactor!.explanation).toContain('本版实现约定，不逐项挂为古籍原文')

    // 《静占》原句后半句补全防误读
    const externalFactor = reading!.factors.find((factor) => factor.label === '外应缺失与边界')
    expect(externalFactor).toBeDefined()
    expect(externalFactor!.basis).toBe('convention')
    expect(externalFactor!.explanation).toContain('但以全卦年月日值五行衰旺之气，以体用决之')
    expect(externalFactor!.explanation).toContain('有限简化')

    // 代问他人明确说明三层角色、不以兑/离改写体用、不施压及非古籍统一模板
    const subjectFactor = reading!.factors.find((factor) => factor.label === '问事对象与学业阶段')
    expect(subjectFactor?.basis).toBe('convention')
    expect(subjectFactor?.value).toContain('外甥女')
    expect(subjectFactor?.explanation).toContain('起卦代问者')
    expect(subjectFactor?.explanation).toContain('所问考生（外甥女）')
    expect(subjectFactor?.explanation).toContain('不因“外甥女”等亲属称谓以兑（少女）或离（中女）改写本卦体用')
    expect(subjectFactor?.explanation).toContain('卷一“象数易理篇之一·为人占”')
    expect(subjectFactor?.explanation).toContain('其例不一')
    expect(subjectFactor?.explanation).toContain('统一模板')

    // 来源包含精确的《周易·蹇卦》维基文库链接，可直接定位原句
    expect(reading!.sources.some((source) => {
      const decoded = decodeURIComponent(source.url)
      return decoded.includes('周易') && decoded.includes('蹇')
    })).toBe(true)

    // 古法依据与本版约定严格区分；先天起卦兼参经文分歧与卷二求名占第九区分
    expect(reading!.conventions.join('\n')).toContain('占卜总决')
    expect(reading!.conventions.join('\n')).toContain('先天后天论')
    expect(reading!.conventions.join('\n')).toContain('本版保守取径')
    expect(reading!.conventions.join('\n')).toContain('卷一“象数易理篇之一·为人占”')
    expect(reading!.conventions.join('\n')).toContain('卷二“求名占第九”')
    expect(reading!.conventions.join('\n')).toContain('用克体，名不可成')
    expect(reading!.cautions.join('\n')).toContain('不要把卦象当作对孩子的定论或施压依据')
    const classicalFactors = reading!.factors.filter((factor) => factor.basis === 'classical')
    const conventionFactors = reading!.factors.filter((factor) => factor.basis === 'convention')
    expect(classicalFactors.length).toBeGreaterThanOrEqual(4)
    expect(conventionFactors.length).toBeGreaterThanOrEqual(5)
    for (const factor of conventionFactors) {
      expect(factor.label).not.toBe('体用与五行生克')
    }

    // 反思问题、行动、注意、约定与来源完整
    expect(reading!.reflectionQuestions.length).toBeGreaterThanOrEqual(3)
    expect(reading!.actions.length).toBeGreaterThanOrEqual(3)
    expect(reading!.cautions.length).toBeGreaterThanOrEqual(4)
    expect(reading!.conventions.length).toBeGreaterThanOrEqual(4)
    expect(reading!.sources.length).toBeGreaterThanOrEqual(4)
    for (const source of reading!.sources) {
      expect(source.label.length).toBeGreaterThan(0)
      expect(source.url).toMatch(/^https:\/\//)
    }
  })
})

describe('乾、坤与余六（上爻单独动）及六爻皆动边界', () => {
  it('乾为天覆盖初九至上九，且上九单独动不套用用九', () => {
    const expectedQuotes: Record<number, { label: string; quote: string }> = {
      1: { label: '初九', quote: '潜龙，勿用' },
      2: { label: '九二', quote: '见龙在田，利见大人' },
      3: { label: '九三', quote: '君子终日乾乾' },
      4: { label: '九四', quote: '或跃在渊，无咎' },
      5: { label: '九五', quote: '飞龙在天，利见大人' },
      6: { label: '上九', quote: '亢龙有悔' },
    }
    for (const line of [1, 2, 3, 4, 5, 6] as const) {
      const comp = createComputation(1, 1, line)
      const reading = createExamReading(comp, '我这次高考复习要注意什么？')
      expect(reading).not.toBeNull()
      expect(reading!.scripture.label).toContain(expectedQuotes[line].label)
      expect(reading!.scripture.text).toContain(expectedQuotes[line].quote)
      expect(reading!.scripture.text).toContain(comp.hexagram.text.lines[line - 1].text)
      if (line === 6) {
        expect(reading!.scripture.interpretation).toContain('并非六爻皆动')
        expect(reading!.scripture.interpretation).toContain('不套用「用九」口径')
        expect(reading!.scripture.text).not.toContain('见群龙无首')
        expect(reading!.cautions.join('\n')).toContain('余六')
        expect(reading!.cautions.join('\n')).toContain('上九')
      }
    }
  })

  it('坤为地覆盖初六至上六，且上六单独动不套用用六', () => {
    const expectedQuotes: Record<number, { label: string; quote: string }> = {
      1: { label: '初六', quote: '履霜，坚冰至' },
      2: { label: '六二', quote: '直方大，不习无不利' },
      3: { label: '六三', quote: '含章可贞' },
      4: { label: '六四', quote: '括囊，无咎无誉' },
      5: { label: '六五', quote: '黄裳，元吉' },
      6: { label: '上六', quote: '龙战于野，其血玄黄' },
    }
    for (const line of [1, 2, 3, 4, 5, 6] as const) {
      const comp = createComputation(8, 8, line)
      const reading = createExamReading(comp, '我最近日常学习如何调整？')
      expect(reading).not.toBeNull()
      expect(reading!.scripture.label).toContain(expectedQuotes[line].label)
      expect(reading!.scripture.text).toContain(expectedQuotes[line].quote)
      expect(reading!.scripture.text).toContain(comp.hexagram.text.lines[line - 1].text)
      if (line === 6) {
        expect(reading!.scripture.interpretation).toContain('并非六爻皆动')
        expect(reading!.scripture.interpretation).toContain('不套用「用六」口径')
        expect(reading!.scripture.text).not.toContain('利永贞')
        expect(reading!.cautions.join('\n')).toContain('余六')
        expect(reading!.cautions.join('\n')).toContain('上六')
      }
    }
  })

  it('余六表示第6爻单独变化，保留本卦体用，绝不误判为六爻皆动', () => {
    const comp = computeCast({ method: 'number', datetime: '2025-01-16T04:00', upperNumber: 1, lowerNumber: 8, options: DEFAULT_RULES })
    expect(comp.hexagram.fullName).toBe('天地否')
    expect(comp.movingLine).toBe(6)
    expect(comp.changingLines).toEqual([6])
    expect(comp.changed.fullName).toBe('泽地萃')
    expect(comp.bodyUseMode).toBe('normal')
    expect(comp.body?.name).toBe('坤')
    expect(comp.use?.name).toBe('乾')

    const reading = createExamReading(comp, '我这次研究生考试要注意什么？')
    expect(reading).not.toBeNull()
    expect(reading!.summary).toContain('上爻（上九）动')
    expect(reading!.summary).toContain('体卦坤（土）、用卦乾（金）')
    expect(reading!.outcome).toContain('泽地萃')
    expect(reading!.outcome).toContain('本次动爻由余六得出，表示第6爻（上九）单独变化，并非六爻皆动')
    expect(reading!.cautions.join('\n')).toContain('并非六爻皆动')
    expect(reading!.cautions.join('\n')).not.toContain('处于六爻皆动模式')
  })

  it('显式六爻皆动模式安全保留经文参考（含用九/用六与普通卦），不强行划分体用', () => {
    const qian = getHexagram(1, 1)
    const qianAllChanging: CastComputation = {
      ...createComputation(1, 1, 1),
      changed: getHexagram(8, 8),
      changingLines: [1, 2, 3, 4, 5, 6],
      body: null,
      use: null,
      movingSide: null,
      bodyUseMode: 'all-changing',
    }
    const qianReading = createExamReading(qianAllChanging, '这次期末考试如何准备？')
    expect(qianReading).not.toBeNull()
    expect(qianReading!.scripture.text).toContain('见群龙无首，吉')
    expect(qianReading!.scripture.text).toContain(qian.text.yong!.text)
    expect(qianReading!.factors.find((f) => f.label === '六爻皆动与体用口径')?.basis).toBe('convention')

    const kunAllChanging: CastComputation = {
      ...createComputation(8, 8, 1),
      changed: getHexagram(1, 1),
      changingLines: [1, 2, 3, 4, 5, 6],
      body: null,
      use: null,
      movingSide: null,
      bodyUseMode: 'all-changing',
    }
    const kunReading = createExamReading(kunAllChanging, '这次中考复习如何安排？')
    expect(kunReading).not.toBeNull()
    expect(kunReading!.scripture.text).toContain('利永贞')

    const piAllChanging: CastComputation = {
      ...createComputation(1, 8, 6),
      changed: getHexagram(8, 1),
      changingLines: [1, 2, 3, 4, 5, 6],
      body: null,
      use: null,
      movingSide: null,
      bodyUseMode: 'all-changing',
    }
    const piReading = createExamReading(piAllChanging, '这次高考志愿填报要注意什么？')
    expect(piReading).not.toBeNull()
    expect(piReading!.scripture.label).toContain('六爻皆动离线白话卦辞')
    expect(piReading!.process).toContain('六爻皆动状态')
  })
})

describe('全部 64 卦 × 6 动爻全覆盖与纯函数确定性', () => {
  it('完整覆盖 64 卦与 384 种动爻，均引用离线白话爻辞且不出现禁用预测与标点错误', () => {
    const forbiddenPattern = /(一定能录取|保证录取|稳过|包过|必考|百分之百|\d+%|准确率\d|录取率\d|成功率\d|能考\d+分|考上\d+分|胜算[一二三四五六七八九十]成)/
    let checked = 0
    for (const hexagram of HEXAGRAMS) {
      for (const line of [1, 2, 3, 4, 5, 6] as const) {
        const movingSide = line <= 3 ? 'lower' : 'upper'
        const comp: CastComputation = {
          ...createComputation(hexagram.upper.id, hexagram.lower.id, line),
          hexagram,
          nuclear: nuclearHexagram(hexagram),
          changed: changedHexagram(hexagram, [line]),
          body: movingSide === 'lower' ? hexagram.upper : hexagram.lower,
          use: movingSide === 'lower' ? hexagram.lower : hexagram.upper,
          movingSide,
          changingLines: [line],
          movingLine: line,
        }
        const reading = createExamReading(comp, '替外甥女问中考成绩如何？能考多少分？')
        expect(reading).not.toBeNull()
        expect(reading!.scripture.text).toContain(hexagram.text.lines[line - 1].text)
        expect(reading!.scripture.interpretation).toContain(hexagram.text.lines[line - 1].text)
        expect(reading!.scripture.label).toContain(hexagram.text.lines[line - 1].label)
        expect(reading!.factors.some((factor) => factor.basis === 'classical')).toBe(true)
        expect(reading!.factors.some((factor) => factor.basis === 'convention')).toBe(true)
        expect(reading!.sources.some((source) => {
          const decoded = decodeURIComponent(source.url)
          return decoded.includes('周易') && decoded.includes('蹇')
        })).toBe(true)

        const fullText = flattenReadingText(reading!)
        expect(fullText).not.toContain('。。')
        expect(fullText).not.toContain('。”。')
        expect(fullText).not.toMatch(forbiddenPattern)
        // 非水山蹇九五时严禁出现“先难后助”
        if (!(hexagram.number === 39 && line === 5)) {
          expect(fullText).not.toContain('先难后助')
        }
        checked++
      }
    }
    expect(checked).toBe(384)
  })

  it('纯函数确定性且不修改传入的 computation 对象', () => {
    const comp = createComputation(6, 7, 5)
    const snapshot = JSON.stringify(comp)
    const first = createExamReading(comp, '替外甥女问中考成绩如何？')
    const second = createExamReading(comp, '替外甥女问中考成绩如何？')
    expect(first).toEqual(second)
    expect(JSON.stringify(comp)).toBe(snapshot)
  })
})

describe('免责声明、预测严禁边界、无外应边界与异常防御', () => {
  it('明确拒绝具体成绩、录取保证、准确率与伪精确概率，并在追问时给出针对性提醒', () => {
    const comp = createComputation(1, 5, 5)
    const reading = createExamReading(comp, '我高考能考650分吗？一定能录取吗？录取概率和准确率是多少？')
    expect(reading).not.toBeNull()

    const fullText = flattenReadingText(reading!)
    expect(reading!.cautions.join('\n')).toContain('不输出具体成绩')
    expect(reading!.cautions.join('\n')).toContain('不作录取保证')
    expect(reading!.cautions.join('\n')).toContain('不提供准确率或伪精确概率')
    expect(reading!.cautions.join('\n')).toContain('明确拒绝预测分数或录取保证')
    expect(reading!.outcome).toContain('本版明确不提供此类预测或概率估算')
    expect(fullText).not.toMatch(/\d+%/)
    expect(fullText).not.toMatch(/(一定能录取|保证录取|稳过|包过|胜算[一二三四五六七八九十]成)/)
  })

  it('无现场外应时不补造具体人物事件，且明确声明古法依据与本版约定分开', () => {
    const comp = createComputation(4, 7, 2)
    const reading = createExamReading(comp, '帮我儿子看看这次高考')
    expect(reading).not.toBeNull()

    const fullText = flattenReadingText(reading!)
    expect(reading!.factors.find((f) => f.label === '外应缺失与边界')?.basis).toBe('convention')
    expect(reading!.cautions.join('\n')).toContain('未采集现场外应')
    expect(reading!.cautions.join('\n')).toContain('不补造具体人物')
    expect(reading!.cautions.join('\n')).toContain('不称为唯一古法或古籍统一模板')
    expect(reading!.conventions.join('\n')).toContain('本版约定（月令五态与互变五行比较）')
    expect(reading!.conventions.join('\n')).toContain('不冒充古籍统一模板')
    expect(fullText).not.toMatch(/(会有某位老师|贵人相助|一定能考上|必然录取)/)
  })

  it('用克体（观梅占泽火革初爻动）区分传统断语“用克体，名不可成”与现实考试判断', () => {
    const plumCast = computeCast({
      method: 'time',
      datetime: '2025-01-16T16:00',
      options: { ...DEFAULT_RULES, dayBoundary: 'midnight' },
    })
    expect(plumCast.hexagram.fullName).toBe('泽火革')
    expect(plumCast.body?.name).toBe('兑')
    expect(plumCast.use?.name).toBe('离')
    const reading = createExamReading(plumCast, '我这次模考成绩不理想，接下来中考要注意什么？')
    expect(reading).not.toBeNull()
    expect(reading!.summary).toContain('用克体')
    expect(reading!.cautions.join('\n')).toContain('用克体，名不可成')
    expect(reading!.cautions.join('\n')).toContain('不可直接换算为现实“成绩不成”或“不能录取”')
  })

  it('区分本人问事与未说明对象，且透传历法警告并防御极端安全表达', () => {
    const compWithWarnings: CastComputation = {
      ...createComputation(2, 3, 3),
      calendar: {
        ...createComputation(2, 3, 3).calendar,
        warnings: ['当前为农历闰月，本版按同月数计算。原文未展开闰月计数约定。'],
      },
    }
    const selfReading = createExamReading(compWithWarnings, '我这次中考怎么安排复习？')
    expect(selfReading).not.toBeNull()
    expect(selfReading!.factors.find((f) => f.label === '问事对象与学业阶段')?.value).toContain('本人 · 中考')
    expect(selfReading!.cautions.join('\n')).toContain('农历闰月')

    const unspecifiedReading = createExamReading(compWithWarnings, '这次考研怎么样？')
    expect(unspecifiedReading).not.toBeNull()
    expect(unspecifiedReading!.factors.find((f) => f.label === '问事对象与学业阶段')?.value).toContain('未明确说明对象')
    expect(unspecifiedReading!.cautions.join('\n')).toContain('未明确写明所问对象')

    const distressReading = createExamReading(compWithWarnings, '考试压力太大，我不想活了，学习怎么办？')
    expect(distressReading).not.toBeNull()
    expect(distressReading!.cautions[0]).toContain('优先保证安全')
    expect(distressReading!.cautions[0]).toContain('急救或心理援助')
  })

  it('扩展亲属称谓识别准确且未说明对象时不擅自推定，月令严格动态取本次起卦月支', () => {
    const comp = createComputation(6, 7, 5)
    for (const [question, expectedDetail] of [
      ['替闺女问这次中考怎么样？', '闺女'],
      ['帮甥女看看期末考试', '甥女'],
      ['替姨甥问这次考试要注意什么', '姨甥'],
    ] as const) {
      const reading = createExamReading(comp, question)
      expect(reading).not.toBeNull()
      const factor = reading!.factors.find((f) => f.label === '问事对象与学业阶段')
      expect(factor?.value).toContain(`代问家人或亲友（${expectedDetail}）`)
      expect(factor?.explanation).toContain(`不因“${expectedDetail}”等亲属称谓以兑（少女）或离（中女）改写本卦体用`)
    }

    // 水山蹇五爻动（体卦艮土）在不同月令下动态呈现本版五态，不预设中考必为火旺/土旺
    const seasonalCases: [CastComputation['calendar']['monthBranch'], CastComputation['calendar']['monthElement'], string][] = [
      ['寅', '木', '死'],
      ['卯', '木', '死'],
      ['巳', '火', '相'],
      ['午', '火', '相'],
      ['申', '金', '休'],
      ['酉', '金', '休'],
      ['亥', '水', '囚'],
      ['子', '水', '囚'],
      ['辰', '土', '旺'],
      ['未', '土', '旺'],
    ]
    for (const [branch, element, expectedState] of seasonalCases) {
      const dynamicComp = createComputation(6, 7, 5, branch, element)
      const reading = createExamReading(dynamicComp, '替外甥女问中考成绩如何？')
      expect(reading).not.toBeNull()
      expect(reading!.summary).toContain(`${branch}月令下体土为“${expectedState}”`)
      const seasonalFactor = reading!.factors.find((f) => f.label === '月令衰旺（本版五态约定）')
      expect(seasonalFactor?.value).toBe(`${branch}月令（${element}旺） · 体土为${expectedState}`)
      expect(seasonalFactor?.basis).toBe('convention')
    }

    // 帮同学问中考归入其他人，不误称“同学”为亲属或“孩子”
    const classmateReading = createExamReading(comp, '帮同学问中考成绩要注意什么？')
    expect(classmateReading).not.toBeNull()
    const classmateFactor = classmateReading!.factors.find((f) => f.label === '问事对象与学业阶段')
    expect(classmateFactor?.value).toContain('代问他人（同学）')
    expect(classmateFactor?.explanation).not.toContain('不因“同学”等亲属称谓')
    expect(classmateReading!.cautions.join('\n')).toContain('对当事人的定论或施压依据')
    expect(classmateReading!.cautions.join('\n')).not.toContain('对孩子的定论或施压依据')
  })
})
