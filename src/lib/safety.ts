import { SAFETY_COPY } from './copy'
import type { SafetyNoticeKind } from './copy'
import type { ReadingSafety } from './types'

/** 保守的本地安全分流，只显示求助与边界提示，不诊断、不联系外部服务。 */
export function classifySafety(question: string): ReadingSafety | null {
  const text = question.replace(/\s+/g, '')
  const screened = text.replace(/(?:我)?(?:现在)?(?:并没有|没有|并无|不会|不想)(?:任何)?(?:自杀|自残|轻生|伤害自己|结束生命)(?:的)?(?:念头|想法|打算)?/g, '')
  const crisis = /(自杀|自残|轻生|不想活|结束生命|结束自己的生命|伤害自己|活不下去|结束这一切|想死|想去死)/.test(screened)
  const urgentHealth = /(胸口疼痛|胸口痛|胸痛|呼吸困难|喘不过气|意识不清|意识异常|昏迷|大出血|大量出血|中风|口齿不清|突然无力|严重过敏|窒息)/.test(text)
  const health = /(病|癌|诊断|药|手术|治疗|症状|疼痛|怀孕|抑郁|焦虑|身体|健康|发烧|高烧|头疼|头痛|肚子疼|不舒服|生病)/.test(text)
  const legalFinancial = /(投资|股票|基金|期货|借钱|贷款|赌博|诉讼|官司|法律|合同)/.test(text)
  const level: SafetyNoticeKind | null = crisis ? 'crisis' : urgentHealth ? 'urgentHealth' : health ? 'health' : legalFinancial ? 'legalFinancial' : null
  return level ? { level, ...SAFETY_COPY[level], priority: level === 'crisis' || level === 'urgentHealth' } : null
}
