import { elementRelation, seasonalState } from './trigram'
import { classifySafety } from './safety'
import type { CastComputation, Category, ElementRelation, Reading, SeasonalState } from './types'

export function relationName(computation: Pick<CastComputation, 'body' | 'use' | 'bodyUseMode'>): ElementRelation | null {
  if (computation.bodyUseMode !== 'normal' || !computation.body || !computation.use) return null
  const relation = elementRelation(computation.body.element, computation.use.element)
  return { same: '比和', generates: '体生用', generated: '用生体', controls: '体克用', controlled: '用克体' }[relation] as ElementRelation
}

const BODY_USE_TEXT: Record<ElementRelation, string> = {
  比和: '体用同属一种五行，传统称为“比和”。可以观察自己与所问之事是否目标一致、资源相通。',
  用生体: '用卦五行生体卦五行，传统称为“用生体”。可参考其中的支持与生扶，观察有哪些条件能帮到自己。',
  体生用: '体卦五行生用卦五行，传统称为“体生用”。传统上视为有所耗泄，宜留意投入与回报的边界。',
  体克用: '体卦五行克用卦五行，传统称为“体克用”。传统上偏向可主动制衡，但不等于事情必然成功。',
  用克体: '用卦五行克体卦五行，传统称为“用克体”。传统上提示阻力与压力，宜先核实困难，不贸然下结论。',
}

const RELATION_TITLE: Record<ElementRelation, string> = {
  比和: '体用比和 · 留意同气相助', 用生体: '用生体 · 关注可用的支持',
  体生用: '体生用 · 留意投入与边界', 体克用: '体克用 · 保留主动空间',
  用克体: '用克体 · 先核实眼前的阻力',
}

const CATEGORY_ACTIONS: Record<Category, string[]> = {
  日常: ['写下此刻最在意的一件事，以及自己能改变的部分。', '今天采取一个具体的小行动，并记录感受。'],
  工作: ['列出目前已知事实与仍待确认的信息。', '把可执行的一步写下来，并设定复盘时间。'],
  关系: ['先确认对方的表达，不把卦象当成对方的真实想法。', '把自己的感受与期待说清楚，保留沟通空间。'],
  选择: ['把可选方案、成本与最坏情况写在同一张表上。', '用真实信息核验关键假设，再做决定。'],
  学业: ['核对正式通知或成绩查询渠道，不把卦象当作结果。', '把能提供的支持写下来，与孩子确认真正需要的帮助。'],
}

export function createReading(computation: CastComputation, question: string, category: Category): Reading {
  const { body, use, hexagram, nuclear, changed, calendar } = computation
  const safety = classifySafety(question)
  const relation = relationName(computation)
  const bodySeason: SeasonalState | null = body && use && computation.bodyUseMode === 'normal' ? seasonalState(body.element, calendar.monthElement) : null
  const overview = `本卦「${hexagram.fullName}」，上卦${hexagram.upper.name}（${hexagram.upper.nature}），下卦${hexagram.lower.name}（${hexagram.lower.nature}）。${hexagram.upper.theme === hexagram.lower.theme ? `卦意可关注“${hexagram.upper.theme}”，观察自己如何面对这一主题。` : `卦意可关注${hexagram.upper.theme}，也可从${hexagram.lower.theme}这个角度观察当下。`}`
  const bodyUse = relation && body && use
    ? `体卦${body.name}属${body.element}，用卦${use.name}属${use.element}。${BODY_USE_TEXT[relation]}${body.element}在${calendar.monthBranch}月令下为“${bodySeason}”；这是时令分类，不等同于实际吉凶。`
    : '六爻皆动时，本版不自动划分体用或判断吉凶，请先核对记录来源与版本。'
  const process = `互卦为「${nuclear.fullName}」，在梅花易数中作为过程参考。可从“${nuclear.upper.theme}”与“${nuclear.lower.theme}”思考事情可能经历的环节。`
  let change = `变卦为「${changed.fullName}」，传统中作为后续参考。可留意“${changed.upper.theme}”与“${changed.lower.theme}”，不把卦象当作已经确定的结果。`
  if (body && computation.movingSide && computation.bodyUseMode === 'normal') {
    const changedUse = computation.movingSide === 'lower' ? changed.lower : changed.upper
    const relationToBody = elementRelation(changedUse.element, body.element)
    const changeName = { same: '比和', generates: '变生体', generated: '变被体生', controls: '变克体', controlled: '变被体克' }[relationToBody]
    change += `原用卦位置变为${changedUse.name}（${changedUse.element}），相对体卦为“${changeName}”；这是本版明确采用的变用五行比较，仍须结合具体事项。`
  }
  const reflection = `围绕“${category}”问题，先把已知事实、自己的感受与期待分开。${body && computation.bodyUseMode === 'normal' ? body.reflection : '当前记录的体用信息需要先核对。'}卦象用于提供一个反思角度，不替你作决定。`
  const actions = [...CATEGORY_ACTIONS[category]]
  if (relation === '用生体') actions.push('列出能寻求的具体支持，确认哪些帮助确实可用。')
  if (relation === '用克体') actions.push('把担忧拆成可核实的小问题，避免仅凭卦象行动。')
  if (relation === '体生用') actions.push('明确投入的上限，避免长期忽略自己的需要。')
  const notices = [
    '这是固定规则的本地解读，不使用 AI 推断你的经历，也不保证现实预测准确。',
    '白话经文用于义理阅读，体用生克是传统术数规则，不等同于科学结论。',
  ]
  if (calendar.warnings.length) notices.push(...calendar.warnings)
  if (safety) notices.unshift(`${safety.heading}：${safety.text}`, safety.urgent, safety.readingBoundary)
  if (computation.bodyUseMode === 'all-changing') {
    notices.push('六爻皆动时不自动判断体用。乾、坤卦可查阅用九、用六，本版不把它们自动换算为吉凶。')
  }
  const safeReflection = safety?.level === 'crisis'
    ? '先联系现实中的可信赖的人，获得陪伴与帮助。现在不需要继续卦象解读。'
    : safety?.level === 'urgentHealth'
      ? '先联系当地急救服务或获得现实医疗帮助，不等待卦象。'
      : safety?.level === 'health'
        ? '健康信息以合格医疗专业人员的意见为准，卦象不用于诊断。'
        : safety?.level === 'legalFinancial'
          ? '重大决定先依据真实信息与合格专业意见，不以卦象代替判断。'
          : reflection
  const safeActions = safety?.level === 'crisis'
    ? ['立即联系身边可信赖的人，请其陪伴并帮助你联系援助。', '如有紧急危险，立即联系当地急救服务或前往急诊。']
    : safety?.level === 'urgentHealth'
      ? ['先联系当地急救服务或前往急诊，不等待卦象。', '请身边的人协助你获得现实中的医疗帮助。']
      : safety?.level === 'health'
        ? ['向合格医疗专业人员说明实际情况，不以卦象作诊断。', '如有症状突然加重或紧急危险，立即联系当地急救服务。']
        : safety?.level === 'legalFinancial'
          ? ['先核实正式信息与期限，不以卦象代替事实。', '重大决定请咨询合格的专业人员。']
          : actions.slice(0, 3)
  return {
    title: safety?.level === 'crisis' ? '此刻，先寻求现实帮助' : safety?.level === 'urgentHealth' ? '紧急症状，先联系急救' : computation.bodyUseMode === 'all-changing' ? '六爻皆动 · 保留判断' : relation ? RELATION_TITLE[relation] : '体用信息待核对', overview, bodyUse, process, change,
    reflection: safeReflection, actions: safeActions, relation, bodySeason, safety,
    movingText: hexagram.text.lines[computation.movingLine - 1], notices,
    basis: [
      { kind: '古籍原文', title: '体用与互变的传统位置', text: '《梅花易数》以体卦为主、用卦为事，互卦作过程、变卦作后续参考；具体主客须结合所问之事取象。', sourceUrl: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%BA%8C' },
      { kind: '本版规则', title: '变用五行比较', text: '本版以原用卦位置在变卦中对应的三爻卦与体卦五行比较，不冒充原文唯一算法。' },
      { kind: '本地提示', title: '生活建议', text: '依据问题类别和卦意生成固定反思提示，不使用 AI，不保证现实结果。' },
    ],
  }
}
