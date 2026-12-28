import type { CastRecord, Category } from './types'

/** 与现有问题分类一致；零计数表示当前没有该类记录，而非缺失数据。 */
export const INSIGHT_CATEGORIES: readonly Category[] = ['日常', '工作', '关系', '选择', '学业']

export const RECORD_INSIGHTS_NOTICE = '仅统计本地卦记与用户填写的复盘，不评价卦象预测是否准确。' as const

export type RecordInsightCategory = Category | '未分类'

export interface RecordCategoryCount {
  category: RecordInsightCategory
  count: number
}

export interface RecordReflectionCounts {
  helpful: number
  observing: number
  notApplicable: number
  /** 没有填写反馈，或反馈值不属于现有的三个选项；笔记另计。 */
  noReflection: number
}

export type RecordInsightReminderKind =
  | 'empty-history'
  | 'invalid-dates'
  | 'unreviewed'
  | 'pending-reflection'
  | 'bookmarked-unreviewed'
  | 'all-reviewed'

export interface RecordInsightReminder {
  kind: RecordInsightReminderKind
  text: string
  /** 提醒依据的实际记录数；空卦记为 0。 */
  count: number
}

export interface RecordInsights {
  /** 实际数组中的记录数，不因日期无效而少算。 */
  totalRecords: number
  bookmarkedCount: number
  /** 有非空笔记或有效复盘反馈的记录数，按条去重。 */
  reviewedCount: number
  noteCount: number
  unreviewedCount: number
  bookmarkedUnreviewedCount: number
  /** 两类日期计数之和等于 totalRecords。 */
  validDateCount: number
  invalidDateCount: number
  /** 仅由有效的 ISO createdAt 计算，统一为 ISO 字符串；无有效日期则为 null。 */
  earliestCreatedAt: string | null
  latestCreatedAt: string | null
  categories: RecordCategoryCount[]
  reflectionCounts: RecordReflectionCounts
  reminders: RecordInsightReminder[]
  notice: typeof RECORD_INSIGHTS_NOTICE
}

function isCategory(value: unknown): value is Category {
  return INSIGHT_CATEGORIES.some((category) => category === value)
}

function validTimestamp(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  // 卦记生成的日期为 ISO。明确支持的格式，避免 Date.parse 把数字文本或错误日期顺延为日期。
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})(?:[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?([Zz]|[+-](\d{2}):(\d{2}))?)?$/.exec(text)
  if (!isoDate) return null
  const year = Number(isoDate[1])
  const month = Number(isoDate[2])
  const day = Number(isoDate[3])
  if (month < 1 || month > 12 || day < 1) return null
  const lastDay = new Date(0)
  lastDay.setUTCFullYear(year, month, 0)
  if (lastDay.getUTCFullYear() !== year || lastDay.getUTCMonth() !== month - 1 || day > lastDay.getUTCDate()) return null

  // ISO 8601 允许 24:00:00 表示次日零点，但不允许 24:00:01。
  if (isoDate[4] !== undefined) {
    const hour = Number(isoDate[4])
    const minute = Number(isoDate[5])
    const second = Number(isoDate[6] || 0)
    const fraction = isoDate[7] || ''
    const offsetHour = Number(isoDate[9] || 0)
    const offsetMinute = Number(isoDate[10] || 0)
    if (hour > 24 || minute > 59 || second > 59 || (hour === 24 && (minute !== 0 || second !== 0 || /[1-9]/.test(fraction)))) return null
    if (offsetHour > 23 || offsetMinute > 59) return null
  }

  // 没有时区的 ISO 日期按 UTC 解释，避免同一输入在不同设备上产生不同日期范围。
  let normalized = `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}T00:00:00.000Z`
  if (isoDate[4] !== undefined) {
    normalized = isoDate[6] === undefined ? `${text}:00` : text
    if (!isoDate[8]) normalized += 'Z'
  }
  const timestamp = Date.parse(normalized)
  return Number.isFinite(timestamp) ? timestamp : null
}

/**
 * 从已读入内存的卦记计算摘要，不修改输入，不读取存储、网络或当前时间。
 * 每个数组元素都计入实际记录数；无效的 ISO 日期仅从日期范围中排除，并明确报告数量。
 * 支持 YYYY-MM-DD 及 ISO 时间戳；无时区的日期按 UTC 解释，不依赖设备时区。
 * 提醒只依据记录数、收藏与用户填写的复盘，不推断事件结果或预测命中情况。
 * 返回值不包含问题、笔记、记录 ID 或原始卦象；日期范围是用户记录中的实际日期。
 */
export function summarizeRecords(records: readonly CastRecord[]): RecordInsights {
  const categoryCounts = new Map<RecordInsightCategory, number>()
  let bookmarkedCount = 0
  let reviewedCount = 0
  let noteCount = 0
  let unreviewedCount = 0
  let bookmarkedUnreviewedCount = 0
  let validDateCount = 0
  let invalidDateCount = 0
  let earliestTimestamp: number | null = null
  let latestTimestamp: number | null = null
  const reflectionCounts: RecordReflectionCounts = {
    helpful: 0,
    observing: 0,
    notApplicable: 0,
    noReflection: 0,
  }

  for (const record of records) {
    // 分类异常也只归入“未分类”，不把未知的用户文本带入摘要。
    const categoryValue: unknown = record?.category
    const category: RecordInsightCategory = isCategory(categoryValue) ? categoryValue : '未分类'
    categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1)

    const hasNote = typeof record?.note === 'string' && record.note.trim().length > 0
    const bookmarked = record?.bookmarked === true
    let hasReflection = false
    switch (record?.reflection) {
      case '有帮助': reflectionCounts.helpful += 1; hasReflection = true; break
      case '待观察': reflectionCounts.observing += 1; hasReflection = true; break
      case '不适用': reflectionCounts.notApplicable += 1; hasReflection = true; break
      default: break
    }
    if (hasNote) noteCount += 1
    if (bookmarked) bookmarkedCount += 1
    if (hasNote || hasReflection) {
      reviewedCount += 1
    } else {
      unreviewedCount += 1
      if (bookmarked) bookmarkedUnreviewedCount += 1
    }

    const timestamp = validTimestamp(record?.createdAt)
    if (timestamp === null) {
      invalidDateCount += 1
    } else {
      validDateCount += 1
      if (earliestTimestamp === null || timestamp < earliestTimestamp) earliestTimestamp = timestamp
      if (latestTimestamp === null || timestamp > latestTimestamp) latestTimestamp = timestamp
    }
  }

  const totalRecords = records.length
  reflectionCounts.noReflection = totalRecords - reflectionCounts.helpful - reflectionCounts.observing - reflectionCounts.notApplicable
  const categories: RecordCategoryCount[] = INSIGHT_CATEGORIES.map((category) => ({
    category,
    count: categoryCounts.get(category) || 0,
  }))
  const unclassifiedCount = categoryCounts.get('未分类') || 0
  if (unclassifiedCount > 0) categories.push({ category: '未分类', count: unclassifiedCount })

  const reminders: RecordInsightReminder[] = []
  if (totalRecords === 0) {
    reminders.push({ kind: 'empty-history', count: 0, text: '还没有卦记。起卦后，可以在事后补记观察。' })
  } else {
    if (invalidDateCount > 0) {
      reminders.push({ kind: 'invalid-dates', count: invalidDateCount, text: `有 ${invalidDateCount} 条卦记的日期无法识别，日期范围未计入这些记录；原卦记未改动。` })
    }
    if (unreviewedCount > 0) {
      reminders.push({ kind: 'unreviewed', count: unreviewedCount, text: `有 ${unreviewedCount} 条卦记尚未填写笔记或复盘反馈，可以在事后回看。` })
    }
    if (reflectionCounts.observing > 0) {
      reminders.push({ kind: 'pending-reflection', count: reflectionCounts.observing, text: `有 ${reflectionCounts.observing} 条复盘标记为“待观察”，可在有新进展后补充。` })
    }
    if (bookmarkedUnreviewedCount > 0) {
      reminders.push({ kind: 'bookmarked-unreviewed', count: bookmarkedUnreviewedCount, text: `收藏中有 ${bookmarkedUnreviewedCount} 条尚未填写笔记或复盘反馈，可以优先回看这些卦记。` })
    }
    if (reviewedCount === totalRecords && reflectionCounts.observing === 0) {
      reminders.push({ kind: 'all-reviewed', count: totalRecords, text: `现有 ${totalRecords} 条卦记都已有笔记或复盘反馈；可以定期导出，保留本地备份。` })
    }
  }

  return {
    totalRecords,
    bookmarkedCount,
    reviewedCount,
    noteCount,
    unreviewedCount,
    bookmarkedUnreviewedCount,
    validDateCount,
    invalidDateCount,
    earliestCreatedAt: earliestTimestamp === null ? null : new Date(earliestTimestamp).toISOString(),
    latestCreatedAt: latestTimestamp === null ? null : new Date(latestTimestamp).toISOString(),
    categories,
    reflectionCounts,
    reminders,
    notice: RECORD_INSIGHTS_NOTICE,
  }
}
