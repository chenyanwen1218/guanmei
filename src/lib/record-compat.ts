import { parseCivilTime } from './calendar'
import { createReading } from './interpret'
import { computeCast } from './meihua'
import {
  DEFAULT_INQUIRY,
  READING_VERSION,
  type CastComputation,
  type CastInput,
  type CastRecord,
  type Category,
  type InquiryContext,
  type Reading,
  type RuleSettings,
} from './types'

/**
 * 兼容性只覆盖本版可识别的单条本地卦记。它不证明数据真实来自某个旧版本，
 * 只证明：原输入可按公开规则验算，已有排盘没有冲突，旧展示文字不会被沿用。
 * 本模块不读取时间、随机数、网络或 localStorage，也不修改传入对象。
 */
export const RECORD_MIGRATION_VERSION = 'guanmei-record-migration-1.0' as const
export const RECORD_MIGRATION_NOTICE =
  '此卦记是旧格式的迁移候选，原存储没有被改写；旧解读文字未作为验卦依据。' as const
export const LEGACY_READING_VERSIONS = ['guanmei-reading-1.0'] as const

const ALGORITHM_VERSION = 'meihua-1.0' as const
const CATEGORIES: readonly Category[] = ['日常', '工作', '关系', '选择', '学业']
const INQUIRY_SUBJECTS: readonly InquiryContext['subject'][] = ['本人', '家人或亲友', '其他人', '未说明']
const ACADEMIC_STAGES: readonly InquiryContext['academicStage'][] = ['中考', '高考', '其他考试', '日常学习', '未指定']
const REFLECTIONS: readonly NonNullable<CastRecord['reflection']>[] = ['有帮助', '待观察', '不适用']
const COMPUTED_FIELDS = [
  'calendar', 'hexagram', 'nuclear', 'changed', 'movingLine', 'changingLines',
  'body', 'use', 'movingSide', 'bodyUseMode', 'arithmetic', 'conventions',
] as const
const CORE_HEXAGRAM_FIELDS = ['hexagram', 'nuclear', 'changed'] as const
const READING_FIELDS = [
  'title', 'overview', 'bodyUse', 'process', 'change', 'reflection', 'actions',
  'relation', 'bodySeason', 'movingText', 'notices', 'basis', 'safety', 'academic',
] as const
const READING_STABLE_FIELDS = ['overview', 'bodyUse', 'process', 'change', 'relation', 'bodySeason', 'movingText', 'basis', 'academic'] as const
const SAFETY_READING_FIELDS = ['title', 'reflection', 'actions', 'notices'] as const
const PRESERVED_FIELDS = ['id', 'question', 'category', 'createdAt', 'inquiry', 'note', 'reflection', 'bookmarked'] as const
const MAX_ISSUES = 32

export const RECORD_MIGRATION_MESSAGES = {
  'legacy-reading-rebuilt': '旧版解读文字没有作为验卦依据；候选已使用当前本地规则重新生成。',
  'legacy-structure-rebuilt': '旧版解读结构已按当前公开字段补齐，没有沿用未知字段。',
  'missing-reading-rebuilt': '旧记录缺少解读；候选依据经验证的原输入和排盘生成当前解读。',
  'missing-computation-rebuilt': '旧记录缺少部分演算字段；候选只依据已验证的原输入重算补齐，没有声称恢复了缺失的原卦象。',
  'missing-safety-rebuilt': '旧记录缺少可选 safety 字段；候选已按原问题和当前输入重新生成安全提示，明确错误的安全值未被接受。',
  'missing-algorithm-restored': '旧记录缺少算法标识；已有排盘逐项匹配 meihua-1.0，候选补回该标识。',
  'missing-inquiry-filled': '旧记录没有代问或学业上下文；候选使用“未说明 / 未指定”，没有推测本人或考试阶段。',
  'legacy-reading-version': '记录明确标为受支持的旧解读版本，候选已标记迁移并更新为当前版本。',
  'legacy-conventions-rebuilt': '旧版规则说明文字未用于验卦；候选已换成本版公开的完整约定。',
} as const

export type RecordMigrationReason = keyof typeof RECORD_MIGRATION_MESSAGES

export const RECORD_COMPATIBILITY_MESSAGES = {
  'invalid-shape': '数据须为普通 JSON 对象或数组；类实例、继承数据和损坏结构未载入。',
  'invalid-value': '字段不是可安全读取的 JSON 值。',
  'accessor-property': '对象含访问器属性；请传入 JSON 解析的数据，未执行该属性。',
  'circular-data': '数据存在循环引用，无法安全核验。',
  'too-complex': '数据结构过大或层级过深，无法安全核验。',
  'unsupported-field': '存在未识别字段；未静默丢弃，也未使用该字段作为验卦依据。',
  'invalid-id': '卦记编号须为不含控制字符的非空文本，且不超过 128 字。',
  'invalid-question': '问题须为 1 至 200 字的非空文本。',
  'invalid-category': '问题类别缺失或不受支持，未擅自补成日常。',
  'invalid-created-at': '保存时间须为合法 ISO 日期或带时区的 ISO 日期时间。',
  'invalid-date': '起卦日期不存在、时间格式不正确或超出 1901 至 2099 年的历法核对范围。',
  'invalid-note': '笔记须为不超过 1000 字的文本，未丢弃损坏笔记。',
  'invalid-reflection': '复盘状态不受支持。',
  'invalid-bookmarked': '收藏状态须为布尔值，未擅自改写。',
  'invalid-inquiry': '代问对象或学业阶段不受支持。',
  'invalid-input': '原起卦输入不完整或不符合公开起卦规则，不能重建卦记。',
  'invalid-options': '日界、闰月、月令、时间换算或经度设置不完整、不受支持或超出范围。',
  'missing-input': '缺少原起卦输入，无法独立验算，拒绝猜测卦象。',
  'missing-field': '缺少当前完整记录所需的字段。',
  'missing-algorithm': '缺少算法标识，且不是可识别的旧结构，不能确认验算规则。',
  'unsupported-algorithm': '算法版本不是本版可验证的 meihua-1.0，未猜测旧算法。',
  'unsupported-reading-version': '解读版本不受支持，未将未知版本当作旧记录。',
  'calendar-mismatch': '历法、日界或规则设置与原输入重算结果不一致。',
  'hexagram-mismatch': '本卦、互卦或变卦的卦名、爻序或经文与输入重算结果不一致，不能作为旧文案覆盖。',
  'computation-mismatch': '体用、动爻或算式与公开起卦规则不一致。',
  'invalid-reading': '解读结构损坏，无法安全重建，未静默覆盖。',
  'reading-mismatch': '当前结构的解读与本地规则不一致；没有旧结构依据，不能当作旧文案接受。',
  'reading-rule-mismatch': '旧解读中的体用、月令、动爻标签或来源与重算结果冲突，不能作为旧文案覆盖。',
  'invalid-migration': '迁移标记不完整或相互冲突；标记本身不能绕过卦象与解读核验。',
  'reading-generation-failed': '当前本地解读无法按该类别生成，暂不能建立迁移候选。',
  'unverifiable-legacy': '记录既不是完整当前格式，也不属于可验证的已知旧结构，拒绝载入。',
} as const

export type RecordCompatibilityIssueCode = keyof typeof RECORD_COMPATIBILITY_MESSAGES
export type PreservedRecordField = typeof PRESERVED_FIELDS[number]

export interface RecordCompatibilityIssue {
  code: RecordCompatibilityIssueCode
  path: string
  message: string
}

export interface RecordMigration {
  version: typeof RECORD_MIGRATION_VERSION
  source: 'legacy'
  fromReadingVersion: string | null
  fromAlgorithmVersion: 'meihua-1.0' | null
  reasons: readonly RecordMigrationReason[]
  preserved: readonly PreservedRecordField[]
  notice: typeof RECORD_MIGRATION_NOTICE
}

/** 本切片自有类型，不要求协调者修改共享 CastRecord。 */
export type CompatibleCastRecord = CastRecord & { migration?: RecordMigration }
export type MigratedCastRecord = CastRecord & { migration: RecordMigration }

export type RecordNormalizationResult =
  | { status: 'current'; record: CompatibleCastRecord; migration: RecordMigration | null }
  | { status: 'migrated'; record: MigratedCastRecord; migration: RecordMigration }
  | { status: 'rejected'; record: null; issues: RecordCompatibilityIssue[]; reason: string }

type DataValue = string | number | boolean | null | undefined | DataObject | DataValue[]
interface DataObject { [key: string]: DataValue }
type Identity = Pick<CastRecord, 'id' | 'question' | 'category' | 'createdAt'>
type UserFields = Pick<CastRecord, 'note' | 'reflection' | 'bookmarked' | 'inquiry'>

// 旧版三参数函数会忽略第四参数；代问接入后可直接消费同一 InquiryContext。
const generateCurrentReading: (
  computation: CastComputation,
  question: string,
  category: Category,
  inquiry: InquiryContext,
) => Reading = createReading

/**
 * 校验单条已解析的卦记对象，不自动解析导入文件、不访问存储、不写入候选。
 * current 原样返回传入引用；migrated 返回独立的新候选；rejected 不带候选。
 * 迁移标记是可解释的审计信息，不是对历史来源或现实预测准确性的认证。
 */
export function normalizeLegacyRecord(value: unknown): RecordNormalizationResult {
  try {
    return normalizeRecord(value)
  } catch {
    // Proxy 等宿主对象可能连原型检查都会抛错；任何异常都转为可解释拒绝，不向外抛出。
    return rejected([{
      code: 'invalid-shape',
      path: '$',
      message: '数据无法安全读取或验算，未载入；原存储没有被修改。',
    }])
  }
}

function normalizeRecord(value: unknown): RecordNormalizationResult {
  const issues: RecordCompatibilityIssue[] = []
  const rawValue = captureData(value, issues)
  if (rawValue === undefined || !isDataObject(rawValue)) {
    if (rawValue !== undefined) addIssue(issues, 'invalid-shape', '$')
    return rejected(issues)
  }

  checkKeys(rawValue, [
    'algorithmVersion', 'input', 'calendar', 'hexagram', 'nuclear', 'changed',
    'movingLine', 'changingLines', 'body', 'use', 'movingSide', 'bodyUseMode',
    'arithmetic', 'conventions', 'ruleBasis', 'id', 'question', 'category',
    'createdAt', 'readingVersion', 'inquiry', 'reading', 'note', 'reflection',
    'bookmarked', 'migration',
  ], '$', issues)

  const identity = validateIdentity(rawValue, issues)
  const user = validateUserFields(rawValue, issues)
  const hasAlgorithm = hasDefined(rawValue, 'algorithmVersion')
  const originalAlgorithm = hasAlgorithm ? rawValue.algorithmVersion : undefined
  if (hasAlgorithm && originalAlgorithm !== ALGORITHM_VERSION) addIssue(issues, 'unsupported-algorithm', '$.algorithmVersion')

  const hasReadingVersion = hasDefined(rawValue, 'readingVersion')
  const originalReadingVersion = hasReadingVersion ? rawValue.readingVersion : undefined
  const explicitLegacyVersion = isLegacyReadingVersion(originalReadingVersion)
  if (hasReadingVersion && originalReadingVersion !== READING_VERSION && !explicitLegacyVersion) {
    addIssue(issues, 'unsupported-reading-version', '$.readingVersion')
  }

  const input = validateInput(rawValue.input, issues)
  let computation: CastComputation | null = null
  if (input) {
    try {
      computation = computeCast(input)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      addIssue(issues, /日期|年份|范围/.test(message) ? 'invalid-date' : 'invalid-input', '$.input')
    }
  }

  const hasStoredMigration = hasDefined(rawValue, 'migration')
  const storedMigration = hasStoredMigration ? validateMigration(rawValue.migration, issues) : null
  if (storedMigration) validateStoredMigration(storedMigration, issues)
  if (issues.length || !identity || !input || !computation) return rejected(issues)

  const readingObject = isDataObject(rawValue.reading) ? rawValue.reading : null
  const unversioned = !hasReadingVersion
  const missingLegacyBasis = readingObject !== null && !hasDefined(readingObject, 'basis')
  // 已知的旧结构：明确旧解读版本，或无版本且缺 basis / 整个 reading。
  // 当前结构缺字段不会自动降级为旧格式；冲突或损坏值永远不能走补齐路径。
  const legacyProfile = explicitLegacyVersion || (unversioned && (!hasDefined(rawValue, 'reading') || missingLegacyBasis))
  const legacyReasons: RecordMigrationReason[] = []
  let legacyConventionsChanged = false
  let completeVerifiedCore = true

  if (storedMigration && (rawValue.readingVersion !== READING_VERSION || rawValue.algorithmVersion !== ALGORITHM_VERSION)) {
    addIssue(issues, 'invalid-migration', '$.migration')
  }

  for (const field of COMPUTED_FIELDS) {
    if (!hasDefined(rawValue, field)) {
      completeVerifiedCore = false
      if (legacyProfile) legacyReasons.push('missing-computation-rebuilt')
      else addIssue(issues, 'missing-field', `$.${field}`)
    } else if (!sameData(rawValue[field], computation[field] as unknown as DataValue)) {
      // 已知旧解读结构可替换旧约定说明；算值、卦象与其余规则不能作为文案忽略。
      if (field === 'conventions' && legacyProfile && isStringArray(rawValue[field], 1000)) {
        legacyConventionsChanged = true
      } else {
        const code = isCoreHexagramField(field)
          ? 'hexagram-mismatch'
          : field === 'calendar' ? 'calendar-mismatch' : 'computation-mismatch'
        addIssue(issues, code, `$.${field}`)
      }
    }
  }

  // ruleBasis 与现有类型一致是可选的；有值就必须来自同一份验算结果。
  const expectedRuleBasis = (computation as unknown as { ruleBasis?: unknown }).ruleBasis as DataValue | undefined
  if (hasDefined(rawValue, 'ruleBasis') || expectedRuleBasis !== undefined) {
    if (!hasDefined(rawValue, 'ruleBasis')) {
      completeVerifiedCore = false
      if (legacyProfile) legacyReasons.push('missing-computation-rebuilt')
      else addIssue(issues, 'missing-field', '$.ruleBasis')
    } else if (!sameData(rawValue.ruleBasis, expectedRuleBasis)) {
      addIssue(issues, 'computation-mismatch', '$.ruleBasis')
    }
  }

  if (!hasAlgorithm) {
    if (legacyProfile && completeVerifiedCore) legacyReasons.push('missing-algorithm-restored')
    else addIssue(issues, 'missing-algorithm', '$.algorithmVersion')
  }

  const inquiry = user.inquiry ?? { ...DEFAULT_INQUIRY }
  let plainReading: Reading
  try {
    plainReading = generateCurrentReading(computation, identity.question, identity.category, inquiry)
  } catch {
    addIssue(issues, 'reading-generation-failed', '$.reading')
    return rejected(issues)
  }
  const migratedReading = { ...plainReading, notices: [...plainReading.notices, RECORD_MIGRATION_NOTICE] }
  const expectedCurrentReading: DataObject = storedMigration
    ? migratedReading as unknown as DataObject
    : plainReading as unknown as DataObject
  const completeCurrentReading = isDataObject(rawValue.reading)
    && sameReadingData(rawValue.reading, expectedCurrentReading)
  let missingSafetyCurrentReading = false
  let missingSafetyValidationFailed = false
  const canValidateMissingSafety = !completeCurrentReading && readingObject !== null && !storedMigration
    && completeVerifiedCore && hasAlgorithm && originalAlgorithm === ALGORITHM_VERSION && !explicitLegacyVersion
    && (!hasReadingVersion || originalReadingVersion === READING_VERSION)
    && hasDefined(readingObject, 'basis') && !hasDefined(readingObject, 'safety')
    && expectedCurrentReading.safety !== null && expectedCurrentReading.safety !== undefined
  if (canValidateMissingSafety) {
    const issueCount = issues.length
    missingSafetyCurrentReading = validateMissingSafetyCurrentReading(
      readingObject,
      expectedCurrentReading,
      computation,
      identity.question,
      identity.category,
      issues,
    )
    missingSafetyValidationFailed = issues.length > issueCount
  }

  if (!hasDefined(rawValue, 'reading')) {
    if (legacyProfile) legacyReasons.push('missing-reading-rebuilt')
    else addIssue(issues, 'missing-field', '$.reading')
  } else if (!completeCurrentReading) {
    if (missingSafetyCurrentReading) {
      legacyReasons.push('missing-safety-rebuilt')
    } else if (!legacyProfile || !readingObject) {
      if (!missingSafetyValidationFailed) {
        const safetyPath = readingObject !== null && hasDefined(readingObject, 'safety')
          && !sameReadingData({ safety: readingObject.safety }, { safety: expectedCurrentReading.safety })
          ? firstDifferencePath(readingObject.safety, expectedCurrentReading.safety, '$.reading.safety')
          : null
        const path = safetyPath ?? firstDifferencePath(rawValue.reading, expectedCurrentReading, '$.reading')
        addIssue(issues, 'reading-mismatch', path)
      }
    } else {
      const structureChanged = validateLegacyReading(readingObject, plainReading, explicitLegacyVersion, issues)
      if (explicitLegacyVersion) legacyReasons.push('legacy-reading-version')
      if (structureChanged || !hasDefined(readingObject, 'basis')) legacyReasons.push('legacy-structure-rebuilt')
      if (plainReading.safety && !hasDefined(readingObject, 'safety')) legacyReasons.push('missing-safety-rebuilt')
      // 无论旧文字是否相同，已重建的解读都明确披露，不能冒充原始解读。
      legacyReasons.push('legacy-reading-rebuilt')
    }
  } else if (explicitLegacyVersion) {
    // 明确的旧版本即使文字相同，也只生成候选，原存储不被更新。
    legacyReasons.push('legacy-reading-version', 'legacy-reading-rebuilt')
  }

  if (legacyConventionsChanged) legacyReasons.push('legacy-conventions-rebuilt')
  if (legacyProfile && !hasDefined(rawValue, 'inquiry')) legacyReasons.push('missing-inquiry-filled')
  if (issues.length) return rejected(issues)

  if (completeVerifiedCore && completeCurrentReading && hasAlgorithm && originalAlgorithm === ALGORITHM_VERSION
    && !explicitLegacyVersion && (!hasReadingVersion || originalReadingVersion === READING_VERSION)) {
    return {
      status: 'current',
      record: value as CompatibleCastRecord,
      migration: storedMigration,
    }
  }
  if (!legacyProfile && !missingSafetyCurrentReading) {
    addIssue(issues, 'unverifiable-legacy', '$')
    return rejected(issues)
  }

  const reasons = migrationReasons(legacyReasons)
  if (!reasons.length) reasons.push('legacy-structure-rebuilt')
  const fromReadingVersion = explicitLegacyVersion || (missingSafetyCurrentReading && originalReadingVersion === READING_VERSION)
    ? originalReadingVersion as string
    : null
  const migration: RecordMigration = {
    version: RECORD_MIGRATION_VERSION,
    source: 'legacy',
    fromReadingVersion,
    fromAlgorithmVersion: hasAlgorithm ? ALGORITHM_VERSION : null,
    reasons,
    preserved: PRESERVED_FIELDS.filter((field) => hasDefined(rawValue, field)),
    notice: RECORD_MIGRATION_NOTICE,
  }
  const candidate: MigratedCastRecord = {
    ...computation,
    id: identity.id,
    question: identity.question,
    category: identity.category,
    createdAt: identity.createdAt,
    readingVersion: READING_VERSION,
    reading: migratedReading,
    migration,
  }
  if (hasDefined(rawValue, 'inquiry') || legacyProfile) candidate.inquiry = inquiry
  if (hasDefined(rawValue, 'note')) candidate.note = user.note
  if (hasDefined(rawValue, 'reflection')) candidate.reflection = user.reflection
  if (hasDefined(rawValue, 'bookmarked')) candidate.bookmarked = user.bookmarked
  return { status: 'migrated', record: candidate, migration }
}

function isDataObject(value: DataValue | unknown): value is DataObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === null || Object.getPrototypeOf(value) === Object.prototype)
}

function hasDefined(object: DataObject, key: string): boolean {
  return Object.hasOwn(object, key) && object[key] !== undefined
}

function sameData(actual: DataValue | undefined, expected: DataValue | undefined): boolean {
  if (actual === expected) return true
  if (Array.isArray(actual) || Array.isArray(expected)) {
    return Array.isArray(actual) && Array.isArray(expected) && actual.length === expected.length
      && actual.every((item, index) => sameData(item, expected[index]))
  }
  if (!isDataObject(actual) || !isDataObject(expected)) return false
  const keys = new Set([...Object.keys(actual), ...Object.keys(expected)])
  return [...keys].every((key) => sameData(actual[key], expected[key]))
}

function sameReadingData(actual: DataObject, expected: DataObject): boolean {
  // 当前可选 safety 的 null 与缺省都表示没有安全标记；有安全标记时仍须逐项一致。
  const actualSafety = actual.safety
  const expectedSafety = expected.safety
  if ((expectedSafety === null || expectedSafety === undefined) && (actualSafety === null || actualSafety === undefined)) {
    const left = { ...actual }
    const right = { ...expected }
    delete left.safety
    delete right.safety
    return sameData(left, right)
  }
  return sameData(actual, expected)
}

function validateMissingSafetyCurrentReading(
  actual: DataObject,
  expected: DataObject,
  computation: CastComputation,
  question: string,
  category: Category,
  issues: RecordCompatibilityIssue[],
): boolean {
  const issueCount = issues.length
  checkKeys(actual, READING_FIELDS, '$.reading', issues)
  if (issues.length > issueCount) return false
  for (const field of READING_STABLE_FIELDS) {
    if (!sameData(actual[field], expected[field])) {
      addIssue(issues, 'reading-mismatch', firstDifferencePath(actual[field], expected[field], `$.reading.${field}`))
      return false
    }
  }
  const beforeSafety = legacyReadingFieldsBeforeSafety(computation, question, category)
  for (const field of SAFETY_READING_FIELDS) {
    const actualValue = actual[field]
    const currentValue = expected[field]
    const oldValue = beforeSafety[field]
    if (!sameData(actualValue, currentValue) && !sameData(actualValue, oldValue as unknown as DataValue)) {
      addIssue(issues, 'reading-mismatch', `$.reading.${field}`)
      return false
    }
  }
  return true
}

/** 安全字段加入前的本版固定结构，仅用于核验旧当前记录，不参与新解读生成。 */
function legacyReadingFieldsBeforeSafety(
  computation: CastComputation,
  question: string,
  category: Category,
): Pick<Reading, 'title' | 'reflection' | 'actions' | 'notices'> {
  const base = createReading(computation, '', category)
  const notices = [...base.notices]
  if (/(病|癌|诊断|药|手术|治疗|症状)/.test(question)) {
    notices.push('健康相关问题请以合格医疗专业人员的意见为准，卦象不能诊断病情。')
  }
  if (/(投资|股票|基金|期货|借钱|贷款|赌博|诉讼|官司|法律)/.test(question)) {
    notices.push('财务或法律等重大决定，请依据事实与合格专业意见，不用卦象替代判断。')
  }
  if (/(自杀|自残|轻生|不想活)/.test(question)) {
    notices.push('如果此刻有伤害自己的念头，请立即联系身边可信赖的人及当地急救或心理援助服务，优先保证安全。')
  }
  return { title: base.title, reflection: base.reflection, actions: [...base.actions], notices }
}

function firstDifferencePath(actual: DataValue | undefined, expected: DataValue | undefined, path: string): string {
  if (Array.isArray(actual) && Array.isArray(expected)) {
    const length = Math.min(actual.length, expected.length)
    for (let index = 0; index < length; index += 1) {
      if (!sameData(actual[index], expected[index])) return firstDifferencePath(actual[index], expected[index], `${path}[${index}]`)
    }
    return `${path}[${length}]`
  }
  if (!isDataObject(actual) || !isDataObject(expected)) return path
  const keys = new Set([...Object.keys(actual), ...Object.keys(expected)])
  for (const key of keys) {
    if (!sameData(actual[key], expected[key])) return firstDifferencePath(actual[key], expected[key], `${path}.${key}`)
  }
  return path
}

function addIssue(issues: RecordCompatibilityIssue[], code: RecordCompatibilityIssueCode, path: string): void {
  if (issues.some((issue) => issue.code === code && issue.path === path)) return
  if (issues.length >= MAX_ISSUES) return
  issues.push({ code, path, message: RECORD_COMPATIBILITY_MESSAGES[code] })
}

function rejected(issues: RecordCompatibilityIssue[]): RecordNormalizationResult {
  if (!issues.length) addIssue(issues, 'unverifiable-legacy', '$')
  const extra = issues.length > 2 ? `（另有 ${issues.length - 2} 项）` : ''
  return {
    status: 'rejected',
    record: null,
    issues,
    reason: `卦记未载入：${issues.slice(0, 2).map((issue) => issue.message).join('；')}${extra} 原存储没有被修改。`,
  }
}

function captureData(value: unknown, issues: RecordCompatibilityIssue[]): DataValue | undefined {
  const ancestors = new Set<object>()
  let nodes = 0
  let textLength = 0
  let failed = false

  function visit(item: unknown, path: string, depth: number): DataValue {
    if (failed) return undefined
    nodes += 1
    if (nodes > 10_000 || depth > 24) {
      addIssue(issues, 'too-complex', path)
      failed = true
      return undefined
    }
    if (typeof item === 'string') {
      textLength += item.length
      if (textLength > 1_000_000) {
        addIssue(issues, 'too-complex', path)
        failed = true
        return undefined
      }
      return item
    }
    if (item === null || typeof item === 'undefined' || typeof item === 'boolean') return item
    if (typeof item === 'number') {
      if (!Number.isFinite(item)) {
        addIssue(issues, 'invalid-value', path)
        failed = true
        return undefined
      }
      return item
    }
    if (typeof item !== 'object') {
      addIssue(issues, 'invalid-value', path)
      failed = true
      return undefined
    }
    if (ancestors.has(item)) {
      addIssue(issues, 'circular-data', path)
      failed = true
      return undefined
    }
    const prototype = Object.getPrototypeOf(item)
    const array = Array.isArray(item)
    if (!array && prototype !== Object.prototype && prototype !== null) {
      addIssue(issues, 'invalid-shape', path)
      failed = true
      return undefined
    }
    ancestors.add(item)
    try {
      const keys = Reflect.ownKeys(item)
      if (keys.some((key) => typeof key !== 'string')) {
        addIssue(issues, 'invalid-value', path)
        failed = true
        return undefined
      }
      const descriptors = Object.getOwnPropertyDescriptors(item) as Record<string, PropertyDescriptor>
      if (array) {
        const length = descriptors.length?.value
        if (!Number.isSafeInteger(length) || length < 0 || length > 1000
          || keys.some((key) => key !== 'length' && (!/^(0|[1-9]\d*)$/.test(String(key)) || Number(key) >= length))) {
          addIssue(issues, 'invalid-shape', path)
          failed = true
          return undefined
        }
        const result: DataValue[] = []
        for (let index = 0; index < length; index += 1) {
          const descriptor = descriptors[String(index)]
          if (!descriptor || !('value' in descriptor)) {
            addIssue(issues, 'invalid-shape', `${path}[${index}]`)
            failed = true
            return undefined
          }
          result.push(visit(descriptor.value, `${path}[${index}]`, depth + 1))
        }
        return result
      }
      if (keys.length > 100) {
        addIssue(issues, 'too-complex', path)
        failed = true
        return undefined
      }
      const result: DataObject = Object.create(null) as DataObject
      for (const key of keys as string[]) {
        const descriptor = descriptors[key]
        if (!descriptor || !('value' in descriptor)) {
          addIssue(issues, 'accessor-property', `${path}.${key}`)
          failed = true
          return undefined
        }
        result[key] = visit(descriptor.value, `${path}.${key}`, depth + 1)
      }
      return result
    } catch {
      if (!failed) addIssue(issues, 'invalid-shape', path)
      failed = true
      return undefined
    } finally {
      ancestors.delete(item)
    }
  }

  const result = visit(value, '$', 0)
  return failed ? undefined : result
}

function checkKeys(object: DataObject, allowed: readonly string[], path: string, issues: RecordCompatibilityIssue[]): void {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) addIssue(issues, 'unsupported-field', `${path}.${key}`)
  }
}

function validateIdentity(raw: DataObject, issues: RecordCompatibilityIssue[]): Identity | null {
  const id = raw.id
  const question = raw.question
  const category = raw.category
  const createdAt = raw.createdAt
  let valid = true
  if (typeof id !== 'string' || !id.trim() || id.length > 128 || /[\u0000-\u001f\u007f]/.test(id)) {
    addIssue(issues, 'invalid-id', '$.id')
    valid = false
  }
  if (typeof question !== 'string' || !question.trim() || question.length > 200) {
    addIssue(issues, 'invalid-question', '$.question')
    valid = false
  }
  if (typeof category !== 'string' || !CATEGORIES.includes(category as Category)) {
    addIssue(issues, 'invalid-category', '$.category')
    valid = false
  }
  if (typeof createdAt !== 'string' || createdAt.length > 64 || !isValidCreatedAt(createdAt)) {
    addIssue(issues, 'invalid-created-at', '$.createdAt')
    valid = false
  }
  return valid ? { id: id as string, question: question as string, category: category as Category, createdAt: createdAt as string } : null
}

function isValidCreatedAt(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2}))?$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1]) return false
  if (match[4] !== undefined) {
    if (Number(match[4]) > 23 || Number(match[5]) > 59 || Number(match[6] || 0) > 59) return false
    const zone = match[8]
    const offset = zone.slice(1).replace(':', '')
    if (zone !== 'Z' && (Number(offset.slice(0, 2)) > 23 || Number(offset.slice(2, 4)) > 59)) return false
  }
  return !Number.isNaN(Date.parse(value))
}

function validateUserFields(raw: DataObject, issues: RecordCompatibilityIssue[]): UserFields {
  const user: UserFields = {}
  if (hasDefined(raw, 'note')) {
    if (typeof raw.note !== 'string' || raw.note.length > 1000) addIssue(issues, 'invalid-note', '$.note')
    else user.note = raw.note
  }
  if (hasDefined(raw, 'reflection')) {
    if (!REFLECTIONS.includes(raw.reflection as NonNullable<CastRecord['reflection']>)) addIssue(issues, 'invalid-reflection', '$.reflection')
    else user.reflection = raw.reflection as NonNullable<CastRecord['reflection']>
  }
  if (hasDefined(raw, 'bookmarked')) {
    if (typeof raw.bookmarked !== 'boolean') addIssue(issues, 'invalid-bookmarked', '$.bookmarked')
    else user.bookmarked = raw.bookmarked
  }
  if (hasDefined(raw, 'inquiry')) {
    const inquiry = validateInquiry(raw.inquiry, '$.inquiry', issues)
    if (inquiry) user.inquiry = inquiry
  }
  return user
}

function validateInquiry(value: DataValue, path: string, issues: RecordCompatibilityIssue[]): InquiryContext | null {
  if (!isDataObject(value)) {
    addIssue(issues, 'invalid-inquiry', path)
    return null
  }
  checkKeys(value, ['subject', 'academicStage'], path, issues)
  if (!INQUIRY_SUBJECTS.includes(value.subject as InquiryContext['subject'])
    || !ACADEMIC_STAGES.includes(value.academicStage as InquiryContext['academicStage'])) {
    addIssue(issues, 'invalid-inquiry', path)
    return null
  }
  return { subject: value.subject as InquiryContext['subject'], academicStage: value.academicStage as InquiryContext['academicStage'] }
}

function validateInput(value: DataValue | undefined, issues: RecordCompatibilityIssue[]): CastInput | null {
  if (value === undefined) {
    addIssue(issues, 'missing-input', '$.input')
    return null
  }
  if (!isDataObject(value)) {
    addIssue(issues, 'invalid-input', '$.input')
    return null
  }
  const method = value.method
  const keys = method === 'number'
    ? ['method', 'datetime', 'upperNumber', 'lowerNumber', 'options']
    : method === 'object' ? ['method', 'datetime', 'objectNumber', 'options'] : ['method', 'datetime', 'options']
  checkKeys(value, keys, '$.input', issues)
  if (typeof value.datetime !== 'string' || value.datetime.length > 32) {
    addIssue(issues, 'invalid-date', '$.input.datetime')
    return null
  }
  // 使用与 computeCast 相同的公开历法入口，先给出精确的日期错误。
  try {
    parseCivilTime(value.datetime)
  } catch {
    addIssue(issues, 'invalid-date', '$.input.datetime')
    return null
  }
  const options = validateOptions(value.options, issues)
  if (!options) return null
  if (method === 'time') return { method, datetime: value.datetime, options }
  if (method === 'number') {
    if (!isCastingNumber(value.upperNumber) || !isCastingNumber(value.lowerNumber)) {
      addIssue(issues, 'invalid-input', '$.input')
      return null
    }
    return { method, datetime: value.datetime, upperNumber: value.upperNumber, lowerNumber: value.lowerNumber, options }
  }
  if (method === 'object') {
    if (!isCastingNumber(value.objectNumber)) {
      addIssue(issues, 'invalid-input', '$.input.objectNumber')
      return null
    }
    return { method, datetime: value.datetime, objectNumber: value.objectNumber, options }
  }
  addIssue(issues, 'invalid-input', '$.input.method')
  return null
}

function validateOptions(value: DataValue | undefined, issues: RecordCompatibilityIssue[]): RuleSettings | null {
  if (!isDataObject(value)) {
    addIssue(issues, 'invalid-options', '$.input.options')
    return null
  }
  checkKeys(value, ['dayBoundary', 'leapMonth', 'monthBasis', 'solarTime', 'longitude'], '$.input.options', issues)
  const dayBoundary = value.dayBoundary
  const leapMonth = value.leapMonth
  const monthBasis = value.monthBasis
  const solarTime = value.solarTime
  if (typeof dayBoundary !== 'string' || !['zi', 'midnight'].includes(dayBoundary)
    || typeof leapMonth !== 'string' || !['same', 'next'].includes(leapMonth)
    || typeof monthBasis !== 'string' || !['lunar', 'solar'].includes(monthBasis)
    || typeof solarTime !== 'string' || !['beijing', 'trueSolar'].includes(solarTime)
    || typeof value.longitude !== 'number' || !Number.isFinite(value.longitude) || value.longitude < -180 || value.longitude > 180) {
    addIssue(issues, 'invalid-options', '$.input.options')
    return null
  }
  return {
    dayBoundary: value.dayBoundary as RuleSettings['dayBoundary'],
    leapMonth: value.leapMonth as RuleSettings['leapMonth'],
    monthBasis: value.monthBasis as RuleSettings['monthBasis'],
    solarTime: value.solarTime as RuleSettings['solarTime'],
    longitude: value.longitude,
  }
}

function isCastingNumber(value: DataValue | undefined): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= 999_999_999
}

function isLegacyReadingVersion(value: DataValue | undefined): value is typeof LEGACY_READING_VERSIONS[number] {
  return typeof value === 'string' && LEGACY_READING_VERSIONS.includes(value as typeof LEGACY_READING_VERSIONS[number])
}

function isCoreHexagramField(field: typeof COMPUTED_FIELDS[number]): boolean {
  return CORE_HEXAGRAM_FIELDS.some((item) => item === field)
}

function isStringArray(value: DataValue | undefined, max: number): value is string[] {
  return Array.isArray(value) && value.length <= max && value.every((item) => typeof item === 'string' && item.length <= 20_000)
}

function validateLegacyReading(
  reading: DataObject,
  expected: Reading,
  explicitLegacyVersion: boolean,
  issues: RecordCompatibilityIssue[],
): boolean {
  let structureChanged = !hasDefined(reading, 'basis')
  checkKeys(reading, READING_FIELDS, '$.reading', issues)

  for (const key of ['title', 'overview', 'bodyUse', 'process', 'change', 'reflection'] as const) {
    if (!hasDefined(reading, key)) {
      structureChanged = true
      if (!explicitLegacyVersion) addIssue(issues, 'invalid-reading', `$.reading.${key}`)
    } else if (typeof reading[key] !== 'string' || reading[key].length > 20_000) {
      addIssue(issues, 'invalid-reading', `$.reading.${key}`)
    }
  }
  if (hasDefined(reading, 'actions')) {
    if (!isStringArray(reading.actions, 1000)) addIssue(issues, 'invalid-reading', '$.reading.actions')
  } else {
    structureChanged = true
    if (!explicitLegacyVersion) addIssue(issues, 'invalid-reading', '$.reading.actions')
  }
  if (hasDefined(reading, 'notices') && !isStringArray(reading.notices, 1000)) {
    addIssue(issues, 'invalid-reading', '$.reading.notices')
  }
  if (hasDefined(reading, 'relation') && reading.relation !== expected.relation) {
    addIssue(issues, 'reading-rule-mismatch', '$.reading.relation')
  }
  if (hasDefined(reading, 'bodySeason') && reading.bodySeason !== expected.bodySeason) {
    addIssue(issues, 'reading-rule-mismatch', '$.reading.bodySeason')
  }
  if (!hasDefined(reading, 'movingText')) {
    structureChanged = true
    if (!explicitLegacyVersion) addIssue(issues, 'invalid-reading', '$.reading.movingText')
  } else if (typeof reading.movingText === 'string') {
    if (reading.movingText.length > 20_000) addIssue(issues, 'invalid-reading', '$.reading.movingText')
    structureChanged = true
  } else if (!isDataObject(reading.movingText)) {
    addIssue(issues, 'invalid-reading', '$.reading.movingText')
  } else {
    const movingText = reading.movingText
    checkKeys(movingText, ['label', 'text', 'original', 'image', 'sourceUrl'], '$.reading.movingText', issues)
    if (!hasDefined(movingText, 'label') || typeof movingText.label !== 'string' || movingText.label.length > 200
      || !hasDefined(movingText, 'text') || typeof movingText.text !== 'string' || movingText.text.length > 20_000) {
      if (explicitLegacyVersion) structureChanged = true
      else addIssue(issues, 'invalid-reading', '$.reading.movingText')
    }
    if (hasDefined(movingText, 'label') && movingText.label !== expected.movingText.label) {
      addIssue(issues, 'reading-rule-mismatch', '$.reading.movingText.label')
    }
    // 白话正文可以是旧文案；标签和已有来源字段不能冲突。
    for (const key of ['original', 'image', 'sourceUrl'] as const) {
      if (hasDefined(movingText, key) && !sameData(movingText[key], expected.movingText[key])) {
        addIssue(issues, 'reading-rule-mismatch', `$.reading.movingText.${key}`)
      }
    }
  }
  if (hasDefined(reading, 'basis')) {
    if (!Array.isArray(reading.basis) || reading.basis.length > 100) addIssue(issues, 'invalid-reading', '$.reading.basis')
    else {
      for (let index = 0; index < reading.basis.length; index += 1) {
        const basis = reading.basis[index]
        const path = `$.reading.basis[${index}]`
        if (!isDataObject(basis)) {
          addIssue(issues, 'invalid-reading', path)
          continue
        }
        checkKeys(basis, ['kind', 'title', 'text', 'sourceUrl'], path, issues)
        if (typeof basis.kind !== 'string' || !['古籍原文', '本版规则', '本地提示'].includes(basis.kind)
          || typeof basis.title !== 'string' || basis.title.length > 1000
          || typeof basis.text !== 'string' || basis.text.length > 20_000
          || (hasDefined(basis, 'sourceUrl') && !isSafeSourceUrl(basis.sourceUrl))) {
          addIssue(issues, 'invalid-reading', path)
        }
      }
    }
  }
  if (hasDefined(reading, 'safety') && !sameReadingData({ safety: reading.safety }, { safety: expected.safety as unknown as DataValue })) {
    addIssue(issues, 'reading-rule-mismatch', '$.reading.safety')
  }
  if (hasDefined(reading, 'academic') && (!expected.academic || !sameData(reading.academic, expected.academic as unknown as DataValue))) {
    addIssue(issues, 'reading-rule-mismatch', '$.reading.academic')
  }
  return structureChanged
}

function isSafeSourceUrl(value: DataValue | undefined): boolean {
  if (typeof value !== 'string' || value.length > 2000) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}

function validateMigration(value: DataValue | undefined, issues: RecordCompatibilityIssue[]): RecordMigration | null {
  if (!isDataObject(value)) {
    addIssue(issues, 'invalid-migration', '$.migration')
    return null
  }
  checkKeys(value, ['version', 'source', 'fromReadingVersion', 'fromAlgorithmVersion', 'reasons', 'preserved', 'notice'], '$.migration', issues)
  const rawReasons = value.reasons
  const rawPreserved = value.preserved
  const fromReadingVersion = value.fromReadingVersion
  const fromAlgorithmVersion = value.fromAlgorithmVersion
  const validReasons = Array.isArray(rawReasons) && rawReasons.length > 0
    && rawReasons.every((reason) => typeof reason === 'string' && Object.hasOwn(RECORD_MIGRATION_MESSAGES, reason))
  const validPreserved = Array.isArray(rawPreserved) && rawPreserved.every((field) => PRESERVED_FIELDS.includes(field as PreservedRecordField))
  const reasons = validReasons ? [...new Set(rawReasons as RecordMigrationReason[])] : []
  const preserved = validPreserved ? [...new Set(rawPreserved as PreservedRecordField[])] : []
  if (value.version !== RECORD_MIGRATION_VERSION || value.source !== 'legacy' || value.notice !== RECORD_MIGRATION_NOTICE
    || (fromReadingVersion !== null && fromReadingVersion !== READING_VERSION && !isLegacyReadingVersion(fromReadingVersion))
    || (fromAlgorithmVersion !== null && fromAlgorithmVersion !== ALGORITHM_VERSION)
    || !validReasons || !validPreserved || reasons.length !== (rawReasons as DataValue[] | undefined)?.length
    || preserved.length !== (rawPreserved as DataValue[] | undefined)?.length) {
    addIssue(issues, 'invalid-migration', '$.migration')
    return null
  }
  return {
    version: RECORD_MIGRATION_VERSION,
    source: 'legacy',
    fromReadingVersion: fromReadingVersion as string | null,
    fromAlgorithmVersion: fromAlgorithmVersion as 'meihua-1.0' | null,
    reasons,
    preserved,
    notice: RECORD_MIGRATION_NOTICE,
  }
}

function validateStoredMigration(migration: RecordMigration, issues: RecordCompatibilityIssue[]): void {
  const reasons = migration.reasons
  if (migration.fromReadingVersion === READING_VERSION) {
    if (!reasons.includes('missing-safety-rebuilt') || reasons.includes('legacy-reading-version')) {
      addIssue(issues, 'invalid-migration', '$.migration.reasons')
    }
  } else if (migration.fromReadingVersion !== null && !reasons.includes('legacy-reading-version')) {
    addIssue(issues, 'invalid-migration', '$.migration.reasons')
  }
  if (migration.fromReadingVersion === null && reasons.includes('legacy-reading-version')) {
    addIssue(issues, 'invalid-migration', '$.migration.reasons')
  }
  if ((migration.fromAlgorithmVersion === null) !== reasons.includes('missing-algorithm-restored')) {
    addIssue(issues, 'invalid-migration', '$.migration.fromAlgorithmVersion')
  }
  if (!reasons.some((reason) => ['legacy-reading-rebuilt', 'missing-reading-rebuilt', 'legacy-structure-rebuilt', 'missing-safety-rebuilt'].includes(reason))) {
    addIssue(issues, 'invalid-migration', '$.migration.reasons')
  }
  if (reasons.includes('missing-inquiry-filled') && migration.preserved.includes('inquiry')) {
    addIssue(issues, 'invalid-migration', '$.migration.preserved')
  }
  for (const field of ['id', 'question', 'category', 'createdAt'] as const) {
    if (!migration.preserved.includes(field)) addIssue(issues, 'invalid-migration', '$.migration.preserved')
  }
  // preserved 描述迁移当时的保留项；用户之后可以明确清空笔记、复盘或收藏。
  // 可选字段的后续删除不使记录失效，但迁移标记仍不是来源认证。
}

function migrationReasons(reasons: RecordMigrationReason[]): RecordMigrationReason[] {
  return (Object.keys(RECORD_MIGRATION_MESSAGES) as RecordMigrationReason[]).filter((reason) => reasons.includes(reason))
}
