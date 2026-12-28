import { classifySafety } from './safety'
import { relationName } from './interpret'
import type { ExamReadingResult } from './exam-reading-types'
import type { CastRecord, ElementRelation } from './types'

export interface DirectQuestionReading {
  intent: 'sleep' | 'time' | 'choice' | 'outcome' | 'relationship' | 'work' | 'academic' | 'health' | 'general'
  headline: string
  answer: string
  reasons: string[]
  actions: string[]
  boundary: string
}

const RELATION_ADVICE: Record<ElementRelation, string> = {
  比和: '适合先稳住已有节奏，保持目标与行动一致',
  用生体: '可以先借助已有支持，再推进下一步',
  体生用: '先控制投入与消耗，避免过度用力',
  体克用: '可以主动拆解问题、逐项推进',
  用克体: '阻力与压力较明显，宜先减少干扰、核实条件',
}

function subjectAdvice(record: CastRecord): string {
  const relation = relationName(record)
  return relation ? RELATION_ADVICE[relation] : '先核对本次记录采用的体用与规则'
}

function baseReasons(record: CastRecord): string[] {
  const reasons = [`本卦「${record.hexagram.fullName}」，${record.hexagram.upper.theme}与${record.hexagram.lower.theme}是这次解读的主要象意。`]
  if (record.body && record.use) reasons.push(`体卦${record.body.name}属${record.body.element}，用卦${record.use.name}属${record.use.element}，传统关系为“${relationName(record)}”。`)
  reasons.push(`动爻${record.reading.movingText.label}（白话）：“${record.reading.movingText.text}”`)
  return reasons
}

export function createDirectQuestionReading(record: CastRecord, academic?: ExamReadingResult | null): DirectQuestionReading {
  const question = record.question.trim()
  const safety = classifySafety(question)
  const advice = subjectAdvice(record)
  const reasons = baseReasons(record)
  const boundary = '这是传统象意与本地规则解析，不是对现实事件的确定预测。'
  if (academic) {
    return {
      intent: 'academic', headline: academic.headline, answer: academic.summary,
      reasons: academic.factors.slice(0, 3).map((factor) => `${factor.label}：${factor.value}`),
      actions: academic.actions.slice(0, 3),
      boundary: '卦象不能推算真实分数、录取线或最终录取结果，应以考试机构和学校的正式公布为准。',
    }
  }
  if (safety) {
    return {
      intent: 'health', headline: safety.heading, answer: safety.text, reasons: [],
      actions: [safety.urgent], boundary: safety.readingBoundary,
    }
  }
  if (/(几点睡|什么时候睡|何时睡|睡觉|入睡|作息|熬夜|睡眠)/.test(question)) {
    return {
      intent: 'sleep', headline: '今晚宜规律收尾，不继续拖延',
      answer: `就“${question}”这个问题，传统象意更支持${advice}，并把作息看作需要主动稳定的事情。它不能给出具体钟点。`,
      reasons,
      actions: ['按明天的起床时间和必须完成的事项，倒推一个可执行的入睡时间。', '睡前减少手机和高刺激信息，给身体留出安静收尾的时间。'],
      boundary: '今天几点睡觉取决于现实作息与身体状态，卦象不能确定具体钟点，也不能替代健康建议。',
    }
  }
  if (/(几点|什么时候|何时|多久|多长时间|什么时间)/.test(question)) {
    return {
      intent: 'time', headline: '先看节奏与条件，不硬断具体时间',
      answer: `按「${record.hexagram.fullName}」的传统象意，${advice}。这个问题应先确认现实条件与准备程度，不能从卦象可靠推出具体钟点或日期。`,
      reasons,
      actions: ['列出这件事必须满足的现实条件与期限。', '先完成可控的一步，再依据实际进展安排下一步。'],
      boundary: '卦象不能可靠确定具体时间，日程与期限应以现实安排和正式信息为准。',
    }
  }
  if (/(要不要|该不该|是否应该|选哪个|怎么选|去不去|换不换|分不分|辞职|离开|留下|接受|拒绝)/.test(question)) {
    return {
      intent: 'choice', headline: relationName(record) === '用克体' ? '先核实条件与风险，不急于定案' : '可以先准备这个方向，再核实关键条件',
      answer: `就“${question}”这个问题，传统象意提示${advice}。这只能作为取舍参考，不等于某个选择必然正确。`,
      reasons,
      actions: ['把可选方案、成本和最坏情况写在同一张表上。', '用真实信息核验关键假设，再作决定。'],
      boundary,
    }
  }
  if (/(能不能|会不会|可不可以|行不行|有没有机会|成不成|成功|结果如何|结果怎么样|能否)/.test(question)) {
    return {
      intent: 'outcome', headline: relationName(record) === '用克体' ? '暂不宜直断成败，先看阻力和条件' : '有可为的空间，但仍要核实条件',
      answer: `按传统体用象意，${advice}。但这不表示事情必然成功或失败，结果仍取决于现实条件与后续行动。`,
      reasons,
      actions: ['把最影响结果的现实条件逐项核实。', '完成一个可控的小行动，再依据反馈判断。'],
      boundary,
    }
  }
  if (/(关系|感情|婚姻|喜欢|复合|分手|沟通|朋友|家人|同事)/.test(question)) {
    return {
      intent: 'relationship', headline: '先确认真实表达，再决定如何回应',
      answer: `就“${question}”这个问题，${advice}。关系中的真实想法不能由卦象代替，需要通过实际沟通确认。`,
      reasons,
      actions: ['先确认对方的表达，不把卦象当成对方的真实想法。', '把自己的感受与期待说清楚，保留沟通空间。'],
      boundary,
    }
  }
  if (/(工作|辞职|跳槽|面试|项目|升职|加薪|合作|生意|客户)/.test(question)) {
    return {
      intent: 'work', headline: '先核实工作条件，再推进下一步',
      answer: `就“${question}”这个问题，传统象意提示${advice}。工作结果取决于实际条件、能力与行动，不由卦象保证。`,
      reasons,
      actions: ['列出已知事实、待确认信息和可执行的一步。', '设定一个复盘时间，根据真实反馈调整。'],
      boundary,
    }
  }
  return {
    intent: 'general', headline: record.reading.title,
    answer: `就“${question}”这个问题，${advice}。可从${record.hexagram.upper.theme}与${record.hexagram.lower.theme}两个角度理解当下，再落到一个具体行动上。`,
    reasons,
    actions: record.reading.actions.slice(0, 2),
    boundary,
  }
}
