import { normalizeLegacyRecord } from './record-compat'
import { isValidCreatedAt } from './date-validation'
import type { CastDraft, CastRecord, RuleSettings } from './types'

export const HISTORY_KEY = 'guanmei.records.v1'
export const DRAFT_KEY = 'guanmei.draft.v1'
export const SETTINGS_KEY = 'guanmei.rules.v1'
export const MAX_RECORDS = 200

function normalizeList(values: unknown[]) {
  const records: CastRecord[] = []
  let rejected = 0
  let migrated = 0
  for (const value of values) {
    if (!isValidCreatedAt((value as { createdAt?: unknown })?.createdAt)) { rejected++; continue }
    const result = normalizeLegacyRecord(value)
    if (result.status === 'rejected') rejected++
    else {
      records.push(result.record)
      if (result.status === 'migrated') migrated++
    }
  }
  return { records, rejected, migrated }
}

export function isValidStoredRecord(value: unknown): value is CastRecord {
  return isValidCreatedAt((value as { createdAt?: unknown })?.createdAt) && normalizeLegacyRecord(value).status !== 'rejected'
}

export function loadHistory(storage: Pick<Storage, 'getItem'>): { records: CastRecord[]; warning: string | null; protected?: boolean } {
  try {
    const raw = storage.getItem(HISTORY_KEY)
    if (raw === null) return { records: [], warning: null }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return { records: [], warning: '卦记数据格式不正确，未能读取。原始存储没有被覆盖。', protected: true }
    const normalized = normalizeList(parsed)
    if (normalized.rejected) return { records: normalized.records, warning: `有 ${normalized.rejected} 条记录无法验证，未载入，原始存储仍保留。请先备份，再确认是否替换。`, protected: true }
    if (normalized.migrated) return { records: normalized.records, warning: `已为 ${normalized.migrated} 条旧记录生成迁移候选，原存储未改写。请先备份，再确认替换后写入。`, protected: true }
    if (normalized.records.length > MAX_RECORDS) return { records: normalized.records, warning: `现有记录超过 ${MAX_RECORDS} 条上限，仍可导出与删除；新增前请先清理。` }
    return { records: normalized.records, warning: null }
  } catch {
    return { records: [], warning: '浏览器中的卦记无法读取。为保护原数据，暂不覆盖；原始存储没有被改写。', protected: true }
  }
}

export function saveHistory(storage: Pick<Storage, 'setItem'>, records: CastRecord[]): void {
  if (records.length > MAX_RECORDS) throw new RangeError(`最多保存 ${MAX_RECORDS} 条卦记，请先导出并清理。`)
  if (!records.every(isValidStoredRecord)) throw new RangeError('卦记中有无法验证的内容，原存储未被修改。')
  storage.setItem(HISTORY_KEY, JSON.stringify(records))
}

export function loadDraft(storage: Pick<Storage, 'getItem'>): CastDraft | null {
  try {
    const raw = storage.getItem(DRAFT_KEY)
    if (raw === null) return null
    const draft = JSON.parse(raw) as CastDraft
    if (typeof draft.question !== 'string' || draft.question.length > 10_000
      || !['time', 'number', 'object'].includes(draft.method)
      || !['日常', '工作', '关系', '选择', '学业'].includes(draft.category)
      || typeof draft.datetime !== 'string' || typeof draft.upperNumber !== 'string'
      || typeof draft.lowerNumber !== 'string' || typeof draft.objectNumber !== 'string'
      || !draft.options || !['zi', 'midnight'].includes(draft.options.dayBoundary)
      || !['same', 'next'].includes(draft.options.leapMonth)
      || !['lunar', 'solar'].includes(draft.options.monthBasis)
      || !['beijing', 'trueSolar'].includes(draft.options.solarTime)
      || !Number.isFinite(draft.options.longitude) || draft.options.longitude < -180 || draft.options.longitude > 180
      || (draft.inquiry !== undefined && (!draft.inquiry
        || !['本人', '家人或亲友', '其他人', '未说明'].includes(draft.inquiry.subject)
        || !['中考', '高考', '其他考试', '日常学习', '未指定'].includes(draft.inquiry.academicStage)))) return null
    return {
      question: draft.question, category: draft.category, method: draft.method, datetime: draft.datetime,
      upperNumber: draft.upperNumber, lowerNumber: draft.lowerNumber, objectNumber: draft.objectNumber,
      options: { dayBoundary: draft.options.dayBoundary, leapMonth: draft.options.leapMonth, monthBasis: draft.options.monthBasis, solarTime: draft.options.solarTime, longitude: draft.options.longitude },
      inquiry: draft.inquiry ? { subject: draft.inquiry.subject, academicStage: draft.inquiry.academicStage } : undefined,
    }
  } catch { return null }
}

export function saveDraft(storage: Pick<Storage, 'setItem'>, draft: CastDraft): void {
  storage.setItem(DRAFT_KEY, JSON.stringify(draft))
}

export function loadRules(storage: Pick<Storage, 'getItem'>): RuleSettings | null {
  try {
    const value = JSON.parse(storage.getItem(SETTINGS_KEY) || 'null') as RuleSettings | null
    if (!value || !['zi', 'midnight'].includes(value.dayBoundary)
      || !['same', 'next'].includes(value.leapMonth) || !['lunar', 'solar'].includes(value.monthBasis)
      || !['beijing', 'trueSolar'].includes(value.solarTime) || typeof value.longitude !== 'number'
      || !Number.isFinite(value.longitude) || value.longitude < -180 || value.longitude > 180) return null
    return { dayBoundary: value.dayBoundary, leapMonth: value.leapMonth, monthBasis: value.monthBasis, solarTime: value.solarTime, longitude: value.longitude }
  } catch { return null }
}

export function safeLocalStorage(): Storage | null {
  try {
    const storage = window.localStorage
    storage.getItem('guanmei.storage-check')
    return storage
  } catch { return null }
}

export function exportRecords(records: CastRecord[]): string {
  return JSON.stringify({ app: '观梅', version: 1, exportedAt: new Date().toISOString(), records }, null, 2)
}

export function parseImportedRecords(text: string): CastRecord[] {
  if (new TextEncoder().encode(text).byteLength > 5_000_000) throw new RangeError('文件过大，请使用小于 5 MB 的卦记文件。')
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { throw new RangeError('这不是有效的 JSON 文件，请选择观梅导出的卦记。') }
  const values = Array.isArray(parsed) ? parsed : (parsed as { records?: unknown })?.records
  if (!Array.isArray(values) || !values.length) throw new RangeError('文件中没有可识别的观梅卦记，已有记录未被修改。')
  if (values.length > MAX_RECORDS) throw new RangeError(`文件超过 ${MAX_RECORDS} 条上限，请先分批整理后再导入。原记录未被修改。`)
  const normalized = normalizeList(values)
  if (normalized.rejected) throw new RangeError('文件中没有可识别的观梅卦记，已有记录未被修改。')
  return normalized.records
}
