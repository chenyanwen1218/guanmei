import { describe, expect, it, vi } from 'vitest'
import { createCast } from '../src/lib/meihua'
import { HISTORY_KEY, exportRecords, isValidStoredRecord, loadHistory, parseImportedRecords, saveHistory } from '../src/lib/storage'
import {
  LEGACY_READING_VERSIONS,
  RECORD_MIGRATION_NOTICE,
  RECORD_MIGRATION_VERSION,
  normalizeLegacyRecord,
  type MigratedCastRecord,
  type RecordCompatibilityIssue,
  type RecordCompatibilityIssueCode,
  type RecordNormalizationResult,
} from '../src/lib/record-compat'
import { DEFAULT_INQUIRY, DEFAULT_RULES, READING_VERSION, type CastRecord } from '../src/lib/types'

function currentRecord(): CastRecord {
  return {
    ...createCast(
      { method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES, dayBoundary: 'midnight' } },
      { id: 'history-compat-1', question: '换工作前，我该确认什么？🙂', category: '工作', createdAt: '2025-01-16T08:00:00.000Z' },
    ),
    readingVersion: READING_VERSION,
    inquiry: { ...DEFAULT_INQUIRY },
    note: '先确认真实岗位信息。',
    reflection: '有帮助',
    bookmarked: true,
  }
}

function legacyRecord(): Record<string, unknown> {
  const record = currentRecord()
  const reading = { ...record.reading, title: '旧版标题', overview: '旧版生活化解读，不代表当前文案。' } as Record<string, unknown>
  delete reading.basis
  delete record.readingVersion
  delete record.inquiry
  return { ...record, reading }
}

function preSafetyCurrentRecord(question: string): Record<string, unknown> {
  const input = currentRecord().input
  const base = createCast(input, { id: 'before-safety', question, category: '日常', createdAt: '2025-01-16T08:00:00.000Z' })
  const neutral = createCast(input, { id: 'neutral-before-safety', question: '', category: '日常', createdAt: '2025-01-16T08:00:00.000Z' })
  const notices = [...neutral.reading.notices]
  if (/(病|癌|诊断|药|手术|治疗|症状)/.test(question)) {
    notices.push('健康相关问题请以合格医疗专业人员的意见为准，卦象不能诊断病情。')
  }
  if (/(投资|股票|基金|期货|借钱|贷款|赌博|诉讼|官司|法律)/.test(question)) {
    notices.push('财务或法律等重大决定，请依据事实与合格专业意见，不用卦象替代判断。')
  }
  if (/(自杀|自残|轻生|不想活)/.test(question)) {
    notices.push('如果此刻有伤害自己的念头，请立即联系身边可信赖的人及当地急救或心理援助服务，优先保证安全。')
  }
  const record: Record<string, unknown> = {
    ...base,
    reading: {
      ...base.reading,
      title: neutral.reading.title,
      reflection: neutral.reading.reflection,
      actions: neutral.reading.actions,
      notices,
    },
    readingVersion: READING_VERSION,
    note: '安全字段加入前的原笔记',
    bookmarked: true,
  }
  delete record.inquiry
  delete (record.reading as Record<string, unknown>).safety
  return record
}

function rejection(value: unknown): Extract<RecordNormalizationResult, { status: 'rejected' }> {
  const result = normalizeLegacyRecord(value)
  expect(result.status).toBe('rejected')
  if (result.status !== 'rejected') throw new Error('测试样例应被拒绝')
  expect(result.record).toBeNull()
  expect(result.reason).toContain('原存储没有被修改')
  expect(result.issues.length).toBeGreaterThan(0)
  return result
}

function migrated(value: unknown): MigratedCastRecord {
  const result = normalizeLegacyRecord(value)
  expect(result.status).toBe('migrated')
  if (result.status !== 'migrated') throw new Error(`测试样例应生成候选，实际为 ${result.status}`)
  return result.record
}

function expectIssue(issues: RecordCompatibilityIssue[], code: RecordCompatibilityIssueCode, path?: string): void {
  expect(issues.some((issue) => issue.code === code && (!path || issue.path === path))).toBe(true)
}

describe('当前完整卦记', () => {
  it('原样返回当前记录，不因可选元数据缺失而改写', () => {
    const record = currentRecord()
    const result = normalizeLegacyRecord(record)
    expect(result).toEqual({ status: 'current', record, migration: null })
    if (result.status !== 'current') throw new Error('当前记录应直接通过')
    expect(result.record).toBe(record)

    const minimal = createCast(record.input, { id: 'minimal-current', question: '现在有什么值得留意？', category: '日常', createdAt: record.createdAt }) as unknown as Record<string, unknown>
    delete minimal.readingVersion
    delete minimal.inquiry
    const minimalResult = normalizeLegacyRecord(minimal)
    expect(minimalResult.status).toBe('current')
    if (minimalResult.status === 'current') {
      expect(minimalResult.record).toBe(minimal)
      expect(Object.hasOwn(minimalResult.record, 'inquiry')).toBe(false)
      expect(Object.hasOwn(minimalResult.record, 'note')).toBe(false)
      expect(Object.hasOwn(minimalResult.record, 'bookmarked')).toBe(false)
    }
  })

  it('当前记录缺 inquiry 或显式 undefined 都原样通过，不补写原对象', () => {
    for (const version of ['unversioned', 'current'] as const) {
      for (const mode of ['absent', 'undefined'] as const) {
        const record = currentRecord() as unknown as Record<string, unknown>
        if (version === 'unversioned') delete record.readingVersion
        if (mode === 'absent') delete record.inquiry
        else record.inquiry = undefined
        const before = JSON.stringify(record)
        const result = normalizeLegacyRecord(record)
        expect(result.status).toBe('current')
        if (result.status !== 'current') throw new Error('缺可选 inquiry 的当前记录应通过')
        expect(result.record).toBe(record)
        expect(result.migration).toBeNull()
        expect(record.id).toBe('history-compat-1')
        expect(record.note).toBe('先确认真实岗位信息。')
        expect(record.bookmarked).toBe(true)
        expect(JSON.stringify(record)).toBe(before)
        if (mode === 'absent') expect(Object.hasOwn(record, 'inquiry')).toBe(false)
        else expect(Object.hasOwn(record, 'inquiry')).toBe(true)
      }
    }
    expectIssue(rejection({ ...currentRecord(), inquiry: null }).issues, 'invalid-inquiry', '$.inquiry')
  })

  it('时间、两数、物数和学业上下文的当前完整记录都可直接通过', () => {
    const context = { createdAt: '2025-01-16T08:00:00.000Z' }
    const records = [
      createCast({ method: 'time', datetime: '2025-01-16T23:10', options: { ...DEFAULT_RULES } },
        { ...context, id: 'current-zi', question: '子时如何换日？', category: '日常' }),
      createCast({ method: 'number', datetime: '2025-01-16T16:00', upperNumber: 8, lowerNumber: 6, options: { ...DEFAULT_RULES, dayBoundary: 'midnight' } },
        { ...context, id: 'current-number', question: '两数起卦有什么值得留意？', category: '选择' }),
      createCast({ method: 'object', datetime: '2025-01-16T16:00', objectNumber: 17, options: { ...DEFAULT_RULES, solarTime: 'trueSolar', longitude: 116.4 } },
        { ...context, id: 'current-object', question: '物数起卦有什么值得留意？', category: '关系' }),
      createCast({ method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES, dayBoundary: 'midnight' } },
        { ...context, id: 'current-academic', question: '家人考试前有什么值得确认？', category: '学业', inquiry: { subject: '家人或亲友', academicStage: '中考' } }),
    ]
    for (const record of records) {
      const result = normalizeLegacyRecord(record)
      expect(result.status).toBe('current')
      if (result.status === 'current') expect(result.record).toBe(record)
    }
  })

  it('字段顺序不影响当前记录，合法 ISO 日期不会被 Date.parse 宽松接受', () => {
    const record = currentRecord()
    const reordered = Object.fromEntries(Object.entries(record).reverse())
    const result = normalizeLegacyRecord(reordered)
    expect(result.status).toBe('current')
    if (result.status === 'current') expect(result.record).toBe(reordered)

    const dateOnly = { ...record, createdAt: '2025-01-16' }
    const offsetTime = { ...record, createdAt: '2025-01-16T16:00:00+08:00' }
    const compactOffset = { ...record, createdAt: '2025-01-16T16:00:00+0800' }
    const preciseTime = { ...record, createdAt: '2025-01-16T08:00:00.123456789Z' }
    expect(normalizeLegacyRecord(dateOnly).status).toBe('current')
    expect(normalizeLegacyRecord(offsetTime).status).toBe('current')
    expect(normalizeLegacyRecord(compactOffset).status).toBe('current')
    expect(normalizeLegacyRecord(preciseTime).status).toBe('current')

    const leapDate = {
      ...createCast(
        { method: 'time', datetime: '2024-02-29T16:00', options: { ...DEFAULT_RULES } },
        { id: 'leap-day', question: '闰日有什么值得留意？', category: '日常', createdAt: '2024-02-29T08:30:00+08:00' },
      ),
      readingVersion: READING_VERSION,
      inquiry: { ...DEFAULT_INQUIRY },
    }
    expect(normalizeLegacyRecord(leapDate).status).toBe('current')
  })
})

describe('可选 safety 的旧当前结构', () => {
  it('没有安全标记的旧当前记录原样通过，不补写字段或改写笔记', () => {
    for (const version of ['current', 'unversioned'] as const) {
      for (const mode of ['absent', 'undefined'] as const) {
        const record = currentRecord() as unknown as Record<string, unknown>
        const reading = record.reading as Record<string, unknown>
        if (version === 'unversioned') delete record.readingVersion
        if (mode === 'absent') delete reading.safety
        else reading.safety = undefined
        const before = JSON.stringify(record)
        const result = normalizeLegacyRecord(record)
        expect(result.status).toBe('current')
        if (result.status !== 'current') throw new Error('缺可选 safety 的当前记录应通过')
        expect(result.record).toBe(record)
        expect(result.migration).toBeNull()
        expect(record.id).toBe('history-compat-1')
        expect(record.note).toBe('先确认真实岗位信息。')
        expect(record.bookmarked).toBe(true)
        expect(JSON.stringify(record)).toBe(before)
      }
    }
  })

  it('安全字段加入前的当前结构按输入生成安全候选，并保留原用户数据与编号', () => {
    const cases = [
      { question: '我不想活了，现在该怎么办？', level: 'crisis' },
      { question: '头痛和发烧怎么办？', level: 'health' },
      { question: '投资股票前需要确认什么？', level: 'legalFinancial' },
    ] as const
    for (const item of cases) {
      for (const version of ['current', 'unversioned'] as const) {
        const old = preSafetyCurrentRecord(item.question)
        if (version === 'unversioned') delete old.readingVersion
        const before = JSON.stringify(old)
        const candidate = migrated(old)
        expect(candidate.reading.safety?.level).toBe(item.level)
        expect(candidate.migration.reasons).toContain('missing-safety-rebuilt')
        expect(candidate.migration.fromReadingVersion).toBe(version === 'current' ? READING_VERSION : null)
        expect(candidate.id).toBe('before-safety')
        expect(candidate.note).toBe('安全字段加入前的原笔记')
        expect(candidate.bookmarked).toBe(true)
        expect(Object.hasOwn(candidate, 'inquiry')).toBe(false)
        expect(JSON.stringify(old)).toBe(before)
        expect(normalizeLegacyRecord(candidate).status).toBe('current')
      }
    }
  })

  it('明确错误的 safety 或借缺字段篡改解读都会拒绝，不降级为缺失', () => {
    const explicitNull = preSafetyCurrentRecord('我不想活了，现在该怎么办？')
    ;(explicitNull.reading as Record<string, unknown>).safety = null
    expectIssue(rejection(explicitNull).issues, 'reading-mismatch', '$.reading.safety')

    const currentCrisis = createCast(currentRecord().input, {
      id: 'wrong-safety', question: '我不想活了，现在该怎么办？', category: '日常', createdAt: '2025-01-16T08:00:00.000Z',
    })
    const wrongLevel = preSafetyCurrentRecord('我不想活了，现在该怎么办？')
    ;(wrongLevel.reading as Record<string, unknown>).safety = { ...currentCrisis.reading.safety!, level: 'health' }
    expectIssue(rejection(wrongLevel).issues, 'reading-mismatch', '$.reading.safety.level')

    const normalWrongValue = {
      ...currentRecord(),
      reading: { ...currentRecord().reading, safety: false },
    }
    expectIssue(rejection(normalWrongValue).issues, 'reading-mismatch', '$.reading.safety')

    const tamperedOverview = preSafetyCurrentRecord('我不想活了，现在该怎么办？')
    ;(tamperedOverview.reading as Record<string, unknown>).overview = '伪造卦意'
    expectIssue(rejection(tamperedOverview).issues, 'reading-mismatch', '$.reading.overview')

    const tamperedReflection = preSafetyCurrentRecord('我不想活了，现在该怎么办？')
    ;(tamperedReflection.reading as Record<string, unknown>).reflection = '伪造反思'
    expectIssue(rejection(tamperedReflection).issues, 'reading-mismatch', '$.reading.reflection')
  })

  it('存储载入缺 safety 的旧当前记录时仍保护原文且不自动写入', () => {
    const normal = currentRecord() as unknown as Record<string, unknown>
    delete normal.inquiry
    delete (normal.reading as Record<string, unknown>).safety
    const normalStorage = { getItem: vi.fn(() => JSON.stringify([normal])), setItem: vi.fn() }
    const loadedNormal = loadHistory(normalStorage)
    expect(loadedNormal.records).toHaveLength(1)
    expect(loadedNormal.warning).toBeNull()
    expect(loadedNormal.records[0].note).toBe('先确认真实岗位信息。')
    expect(normalStorage.setItem).not.toHaveBeenCalled()

    const old = preSafetyCurrentRecord('我不想活了，现在该怎么办？')
    old.createdAt = '2025-01-16T08:00:00+08:00'
    const raw = JSON.stringify([old])
    const storage = { getItem: vi.fn(() => raw), setItem: vi.fn() }
    const loaded = loadHistory(storage)
    expect(loaded.protected).toBe(true)
    expect(loaded.records).toHaveLength(1)
    expect((loaded.records[0] as MigratedCastRecord).reading.safety?.level).toBe('crisis')
    expect((loaded.records[0] as MigratedCastRecord).note).toBe(old.note)
    expect((loaded.records[0] as MigratedCastRecord).bookmarked).toBe(true)
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(storage.getItem).toHaveBeenCalledWith(HISTORY_KEY)
  })
})

describe('可识别的旧文案与旧结构', () => {
  it('旧版解读只生成新候选，明确标记并保留问题、笔记、复盘和收藏', () => {
    const old = legacyRecord()
    const before = JSON.parse(JSON.stringify(old))
    const record = migrated(old)
    const source = currentRecord()

    expect(record).not.toBe(old)
    expect(record).toMatchObject({
      id: source.id,
      question: source.question,
      category: source.category,
      createdAt: source.createdAt,
      note: source.note,
      reflection: source.reflection,
      bookmarked: source.bookmarked,
      algorithmVersion: 'meihua-1.0',
      readingVersion: READING_VERSION,
    })
    expect(record.input).toEqual(source.input)
    expect(record.hexagram).toEqual(source.hexagram)
    expect(record.nuclear).toEqual(source.nuclear)
    expect(record.changed).toEqual(source.changed)
    expect(record.reading).toEqual({ ...source.reading, notices: [...source.reading.notices, RECORD_MIGRATION_NOTICE] })
    expect(record.reading.title).not.toBe('旧版标题')
    expect(record.inquiry).toEqual(DEFAULT_INQUIRY)
    expect(record.migration).toMatchObject({
      version: RECORD_MIGRATION_VERSION,
      source: 'legacy',
      fromReadingVersion: null,
      fromAlgorithmVersion: 'meihua-1.0',
      notice: RECORD_MIGRATION_NOTICE,
    })
    expect(record.migration.reasons).toContain('legacy-structure-rebuilt')
    expect(record.migration.reasons).toContain('legacy-reading-rebuilt')
    expect(record.migration.reasons).toContain('missing-inquiry-filled')
    expect(record.migration.preserved).toEqual(expect.arrayContaining(['id', 'question', 'note', 'reflection', 'bookmarked']))
    expect(record.migration.preserved).not.toContain('inquiry')
    expect(old).toEqual(before)
  })

  it('已迁移候选可以再次校验，不重复追加标记或改动原引用', () => {
    const candidate = migrated(legacyRecord())
    const result = normalizeLegacyRecord(candidate)
    expect(result.status).toBe('current')
    if (result.status === 'current') {
      expect(result.record).toBe(candidate)
      expect(result.migration).toEqual(candidate.migration)
      expect(candidate.reading.notices.filter((notice) => notice === RECORD_MIGRATION_NOTICE)).toHaveLength(1)
    }
    const stored = JSON.parse(JSON.stringify(candidate)) as unknown
    const reloaded = normalizeLegacyRecord(stored)
    expect(reloaded.status).toBe('current')
    if (reloaded.status === 'current') expect(reloaded.migration).toEqual(candidate.migration)

    const edited: Record<string, unknown> = { ...candidate }
    delete edited.note
    delete edited.reflection
    delete edited.bookmarked
    delete edited.inquiry
    const afterUserEdit = normalizeLegacyRecord(edited)
    expect(afterUserEdit.status).toBe('current')
    if (afterUserEdit.status === 'current') expect(afterUserEdit.record).toBe(edited)
  })

  it('明确旧解读版本可迁移，但未知版本不能冒充旧版', () => {
    const oldVersion = { ...currentRecord(), readingVersion: LEGACY_READING_VERSIONS[0] }
    const record = migrated(oldVersion)
    expect(record.migration.fromReadingVersion).toBe('guanmei-reading-1.0')
    expect(record.migration.reasons).toContain('legacy-reading-version')
    expect(record.readingVersion).toBe(READING_VERSION)

    const unknownVersion = { ...currentRecord(), readingVersion: 'future-reading-99.0' }
    expectIssue(rejection(unknownVersion).issues, 'unsupported-reading-version', '$.readingVersion')
    expectIssue(rejection({ ...currentRecord(), algorithmVersion: 'meihua-99.0' }).issues, 'unsupported-algorithm')
  })

  it('旧结构缺少整个解读或演算展示时，只从已验证原输入重建并披露缺失', () => {
    const withoutReading: Record<string, unknown> = { ...currentRecord() }
    delete withoutReading.reading
    delete withoutReading.readingVersion
    delete withoutReading.inquiry
    const rebuiltReading = migrated(withoutReading)
    expect(rebuiltReading.migration.reasons).toContain('missing-reading-rebuilt')
    expect(rebuiltReading.reading).toEqual({ ...currentRecord().reading, notices: [...currentRecord().reading.notices, RECORD_MIGRATION_NOTICE] })

    const withoutHexagram = legacyRecord()
    delete withoutHexagram.hexagram
    const rebuiltHexagram = migrated(withoutHexagram)
    expect(rebuiltHexagram.hexagram).toEqual(currentRecord().hexagram)
    expect(rebuiltHexagram.migration.reasons).toContain('missing-computation-rebuilt')
    expect(RECORD_MIGRATION_NOTICE).toContain('原存储没有被改写')

    const withoutAlgorithm = legacyRecord()
    delete withoutAlgorithm.algorithmVersion
    const restored = migrated(withoutAlgorithm)
    expect(restored.algorithmVersion).toBe('meihua-1.0')
    expect(restored.migration.fromAlgorithmVersion).toBeNull()
    expect(restored.migration.reasons).toContain('missing-algorithm-restored')
  })

  it('空笔记和未收藏也是有效用户数据，不被默认值替换', () => {
    const old = legacyRecord()
    old.note = ''
    old.reflection = '不适用'
    old.bookmarked = false
    const record = migrated(old)
    expect(record.note).toBe('')
    expect(record.reflection).toBe('不适用')
    expect(record.bookmarked).toBe(false)
    expect(record.migration.preserved).toEqual(expect.arrayContaining(['note', 'reflection', 'bookmarked']))
  })

  it('安全提示不降级为旧文案，旧结构迁移时按当前问题重新生成', () => {
    const normal = currentRecord()
    const explicitNoSafety = { ...normal, reading: { ...normal.reading, safety: null } }
    expect(normalizeLegacyRecord(explicitNoSafety).status).toBe('current')

    const tampered = legacyRecord()
    ;(tampered.reading as Record<string, unknown>).safety = {
      level: 'crisis', heading: '伪造提示', text: '伪造', urgent: '无需求助', readingBoundary: '继续解读', priority: true,
    }
    expectIssue(rejection(tampered).issues, 'reading-rule-mismatch', '$.reading.safety')

    const crisis = createCast(normal.input, { id: 'crisis-legacy', question: '我不想活了，现在该怎么办？', category: '日常', createdAt: normal.createdAt })
    const oldCrisis = { ...crisis, reading: { ...crisis.reading } } as unknown as Record<string, unknown>
    const oldReading = oldCrisis.reading as Record<string, unknown>
    delete oldReading.basis
    delete oldReading.safety
    delete oldCrisis.readingVersion
    delete oldCrisis.inquiry
    const rebuilt = migrated(oldCrisis)
    expect(rebuilt.reading.safety?.level).toBe('crisis')
    expect(rebuilt.reading.actions).toEqual(crisis.reading.actions)
    expect(rebuilt.reading.notices).toEqual(expect.arrayContaining(crisis.reading.notices))
  })

  it('旧白话或规则说明被替换，不把当前结构中的任意改写当成旧文案', () => {
    const old = legacyRecord()
    const reading = old.reading as Record<string, unknown>
    reading.movingText = { ...(reading.movingText as object), text: '旧版白话爻辞' }
    old.conventions = ['旧版公开的规则说明']
    const record = migrated(old)
    expect(record.reading.movingText.text).toBe(currentRecord().reading.movingText.text)
    expect(record.conventions).toEqual(currentRecord().conventions)
    expect(record.migration.reasons).toContain('legacy-conventions-rebuilt')

    const currentWithChangedCopy = { ...currentRecord(), reading: { ...currentRecord().reading, overview: '任意改写的当前文案' } }
    expectIssue(rejection(currentWithChangedCopy).issues, 'reading-mismatch', '$.reading.overview')
    expectIssue(rejection({ ...currentRecord(), conventions: ['伪造的规则'] }).issues, 'computation-mismatch', '$.conventions')

    const explicitOldCopy = { ...currentRecord(), readingVersion: 'guanmei-reading-1.0', reading: { ...currentRecord().reading, overview: '明确旧版本的旧文案' } }
    expect(migrated(explicitOldCopy).reading.overview).toBe(currentRecord().reading.overview)
  })
})

describe('缺字段与损坏数据必须区分', () => {
  it('当前结构缺必要字段不能自动降级为旧记录', () => {
    const withoutHexagram: Record<string, unknown> = { ...currentRecord() }
    delete withoutHexagram.hexagram
    expectIssue(rejection(withoutHexagram).issues, 'missing-field', '$.hexagram')

    const withoutReading = { ...currentRecord(), reading: { ...currentRecord().reading, actions: undefined } }
    expect(rejection(withoutReading).status).toBe('rejected')
    expectIssue(rejection({ ...currentRecord(), reading: undefined }).issues, 'missing-field', '$.reading')

    const withoutAlgorithm: Record<string, unknown> = { ...currentRecord() }
    delete withoutAlgorithm.algorithmVersion
    expectIssue(rejection(withoutAlgorithm).issues, 'missing-algorithm', '$.algorithmVersion')
  })

  it('没有原输入、问题或类别，无法建立迁移候选', () => {
    const noInput = legacyRecord()
    delete noInput.input
    expectIssue(rejection(noInput).issues, 'missing-input', '$.input')
    expectIssue(rejection({ ...legacyRecord(), question: '' }).issues, 'invalid-question', '$.question')
    expectIssue(rejection({ ...legacyRecord(), category: '其他' }).issues, 'invalid-category', '$.category')
    expectIssue(rejection(null).issues, 'invalid-shape')
    expectIssue(rejection([]).issues, 'invalid-shape')
    expectIssue(rejection(JSON.stringify(currentRecord())).issues, 'invalid-shape')
    expectIssue(rejection({ app: '观梅', version: 1, records: [currentRecord()] }).issues, 'missing-input')
  })

  it('损坏的笔记、收藏和代问上下文不静默丢弃', () => {
    expectIssue(rejection({ ...legacyRecord(), note: 42 }).issues, 'invalid-note', '$.note')
    expectIssue(rejection({ ...legacyRecord(), bookmarked: 'true' }).issues, 'invalid-bookmarked', '$.bookmarked')
    expectIssue(rejection({ ...legacyRecord(), reflection: '必然准确' }).issues, 'invalid-reflection', '$.reflection')
    expectIssue(rejection({ ...legacyRecord(), inquiry: { subject: '别人', academicStage: '高考' } }).issues, 'invalid-inquiry', '$.inquiry')
    expectIssue(rejection({ ...legacyRecord(), input: { ...currentRecord().input, options: { ...DEFAULT_RULES, longitude: 181 } } }).issues, 'invalid-options', '$.input.options')
  })
})

describe('排盘篡改、非法日期与恶意对象', () => {
  it('本卦、互卦、变卦、体用、动爻、算式与历法冲突一律拒绝', () => {
    const record = currentRecord()
    const cases: { value: unknown; code: RecordCompatibilityIssueCode; path: string }[] = [
      { value: { ...record, hexagram: { ...record.hexagram, fullName: '天风姤' } }, code: 'hexagram-mismatch', path: '$.hexagram' },
      { value: { ...record, hexagram: { ...record.hexagram, lines: [1, 0, 1, 1, 0, 1] } }, code: 'hexagram-mismatch', path: '$.hexagram' },
      { value: { ...record, changed: { ...record.changed, number: 64 } }, code: 'hexagram-mismatch', path: '$.changed' },
      { value: { ...record, nuclear: { ...record.nuclear, upper: { ...record.nuclear.upper, element: '水' } } }, code: 'hexagram-mismatch', path: '$.nuclear' },
      { value: { ...record, body: { ...record.body!, element: '水' } }, code: 'computation-mismatch', path: '$.body' },
      { value: { ...record, movingLine: 6 }, code: 'computation-mismatch', path: '$.movingLine' },
      { value: { ...record, changingLines: [1, 2] }, code: 'computation-mismatch', path: '$.changingLines' },
      { value: { ...record, arithmetic: { ...record.arithmetic, upper: { ...record.arithmetic.upper, total: 1000 } } }, code: 'computation-mismatch', path: '$.arithmetic' },
      { value: { ...record, calendar: { ...record.calendar, timeNumber: 12 } }, code: 'calendar-mismatch', path: '$.calendar' },
    ]
    for (const item of cases) expectIssue(rejection(item.value).issues, item.code, item.path)
  })

  it('已知旧结构也不能覆盖冲突的动爻标签、体用关系或来源', () => {
    const wrongLabel = legacyRecord()
    const labelReading = wrongLabel.reading as Record<string, unknown>
    labelReading.movingText = { ...(labelReading.movingText as object), label: '上九' }
    expectIssue(rejection(wrongLabel).issues, 'reading-rule-mismatch', '$.reading.movingText.label')

    const wrongRelation = legacyRecord()
    ;(wrongRelation.reading as Record<string, unknown>).relation = '体克用'
    expectIssue(rejection(wrongRelation).issues, 'reading-rule-mismatch', '$.reading.relation')

    const wrongSource = legacyRecord()
    const sourceReading = wrongSource.reading as Record<string, unknown>
    sourceReading.movingText = { ...(sourceReading.movingText as object), sourceUrl: 'https://untrusted.example/fake' }
    expectIssue(rejection(wrongSource).issues, 'reading-rule-mismatch', '$.reading.movingText.sourceUrl')
  })

  it('拒绝不存在的日期、非法保存时间和非法报数', () => {
    const record = currentRecord()
    for (const datetime of ['2025-02-30T16:00', '2025-02-29T16:00', '2100-01-01T00:00', '昨天']) {
      expectIssue(rejection({ ...record, input: { ...record.input, datetime } }).issues, 'invalid-date', '$.input.datetime')
    }
    for (const createdAt of ['2025-02-30T00:00:00.000Z', '2025-02-29', '2025-13-01', '昨天', 123, null]) {
      expectIssue(rejection({ ...record, createdAt }).issues, 'invalid-created-at', '$.createdAt')
    }
    expectIssue(rejection({
      ...record,
      input: { method: 'object', datetime: record.input.datetime, objectNumber: 0, options: { ...DEFAULT_RULES } },
    }).issues, 'invalid-input', '$.input.objectNumber')
  })

  it('迁移标记不能被伪造来绕过完整性校验', () => {
    expectIssue(rejection({ ...currentRecord(), migration: { version: 'trust-me' } }).issues, 'invalid-migration', '$.migration')
    const candidate = migrated(legacyRecord())
    const changedNotice = { ...candidate, migration: { ...candidate.migration, notice: '无需验证' } }
    expectIssue(rejection(changedNotice).issues, 'invalid-migration', '$.migration')

    const changedReading = { ...candidate, reading: { ...candidate.reading, overview: '伪造但声称已经迁移' } }
    expectIssue(rejection(changedReading).issues, 'reading-mismatch', '$.reading.overview')

    const missingPreserved = { ...candidate, migration: { ...candidate.migration, preserved: ['note'] } }
    expectIssue(rejection(missingPreserved).issues, 'invalid-migration', '$.migration.preserved')
  })

  it('拒绝原型污染字段、继承数据、访问器与循环引用，且不执行访问器', () => {
    const polluted = currentRecord() as unknown as Record<string, unknown>
    Object.defineProperty(polluted, '__proto__', { value: { polluted: true }, enumerable: true })
    expectIssue(rejection(polluted).issues, 'unsupported-field', '$.__proto__')
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false)

    const inherited = Object.create(currentRecord()) as unknown
    expectIssue(rejection(inherited).issues, 'invalid-shape')

    const accessor = currentRecord() as unknown as Record<string, unknown>
    const getter = vi.fn(() => '不应执行')
    Object.defineProperty(accessor, 'question', { get: getter, enumerable: true })
    expectIssue(rejection(accessor).issues, 'accessor-property', '$.question')
    expect(getter).not.toHaveBeenCalled()

    const cyclic = currentRecord() as unknown as Record<string, unknown>
    cyclic.self = cyclic
    expectIssue(rejection(cyclic).issues, 'circular-data', '$.self')

    const hostileOption = {
      ...currentRecord(),
      input: { ...currentRecord().input, options: { ...DEFAULT_RULES, dayBoundary: { toString: 42 } } },
    }
    expectIssue(rejection(hostileOption).issues, 'invalid-options', '$.input.options')
    const hostileBasis = legacyRecord()
    const basisReading = hostileBasis.reading as Record<string, unknown>
    basisReading.basis = [{ kind: { toString: 42 }, title: '标题', text: '正文' }]
    hostileBasis.readingVersion = 'guanmei-reading-1.0'
    expectIssue(rejection(hostileBasis).issues, 'invalid-reading', '$.reading.basis[0]')

    const throwingProxy = new Proxy({}, { getPrototypeOf: () => { throw new Error('拒绝读取') } })
    expectIssue(rejection(throwingProxy).issues, 'invalid-shape', '$')
    expectIssue(rejection({ ...currentRecord(), note: undefined, reflection: undefined, hexagram: undefined }).issues, 'missing-field', '$.hexagram')
  })

  it('只产生候选而不访问存储或网络，深冻结输入也不被修改', () => {
    const localStorage = { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() }
    const fetch = vi.fn(() => { throw new Error('不应访问网络') })
    vi.stubGlobal('localStorage', localStorage)
    vi.stubGlobal('fetch', fetch)
    try {
      const old = legacyRecord()
      const before = JSON.parse(JSON.stringify(old))
      deepFreeze(old)
      const record = migrated(old)
      expect(record.id).toBe('history-compat-1')
      expect(old).toEqual(before)
      expect(localStorage.getItem).not.toHaveBeenCalled()
      expect(localStorage.setItem).not.toHaveBeenCalled()
      expect(localStorage.removeItem).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('存储接入不绕过兼容边界', () => {
  it('旧记录载入与纯导入解析保留用户数据且不写入原键', () => {
    const old = legacyRecord()
    old.createdAt = '2025-01-16T08:00:00+08:00'
    old.note = '接入后仍须保留的旧笔记'
    old.bookmarked = true
    const raw = JSON.stringify([old])
    const storage = { getItem: vi.fn((key: string) => key === HISTORY_KEY ? raw : null), setItem: vi.fn() }
    const loaded = loadHistory(storage)
    expect(loaded.records).toHaveLength(1)
    expect(loaded.protected).toBe(true)
    expect(loaded.warning).toContain('原存储未改写')
    const candidate = loaded.records[0] as MigratedCastRecord
    expect(candidate.note).toBe(old.note)
    expect(candidate.bookmarked).toBe(true)
    expect(candidate.migration.notice).toBe(RECORD_MIGRATION_NOTICE)
    expect(candidate.reading.notices).toContain(RECORD_MIGRATION_NOTICE)

    const imported = parseImportedRecords(exportRecords([old as unknown as CastRecord]))
    expect(imported).toHaveLength(1)
    expect((imported[0] as MigratedCastRecord).note).toBe(old.note)
    expect((imported[0] as MigratedCastRecord).bookmarked).toBe(true)
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(storage.getItem).toHaveBeenCalledWith(HISTORY_KEY)

    const maliciousStorage = { getItem: vi.fn(() => '[{"__proto__":{"polluted":true}}]'), setItem: vi.fn() }
    const blocked = loadHistory(maliciousStorage)
    expect(blocked.records).toEqual([])
    expect(blocked.protected).toBe(true)
    expect(maliciousStorage.setItem).not.toHaveBeenCalled()
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false)
  })

  it('非法日期和篡改卦象在存储边界拒绝，保存前验证不覆盖', () => {
    const current = { ...currentRecord(), createdAt: '2025-01-16T08:00:00+08:00' }
    expect(isValidStoredRecord(current)).toBe(true)
    const dateOnly = { ...current, createdAt: '2025-01-16' }
    expect(normalizeLegacyRecord(dateOnly).status).toBe('current')
    // 纯兼容接口接受合法 ISO 日期，存储入口仍按协调者约定要求完整带时区时间戳。
    expect(isValidStoredRecord(dateOnly)).toBe(false)

    for (const createdAt of ['2025-02-30T08:00:00Z', '2025-02-29', '昨天']) {
      const invalid = { ...current, createdAt }
      const storage = { getItem: vi.fn(() => JSON.stringify([invalid])), setItem: vi.fn() }
      const loaded = loadHistory(storage)
      expect(loaded.records).toEqual([])
      expect(loaded.protected).toBe(true)
      expect(storage.setItem).not.toHaveBeenCalled()
      expect(() => parseImportedRecords(JSON.stringify([invalid]))).toThrow(/没有可识别|无法验证/)
    }

    const tampered = { ...current, changed: { ...current.changed, fullName: '伪造卦象' } }
    const storage = { getItem: vi.fn(() => null), setItem: vi.fn() }
    expect(() => saveHistory(storage, [tampered])).toThrow('原存储未被修改')
    expect(storage.setItem).not.toHaveBeenCalled()
  })
})

function deepFreeze(value: unknown): void {
  if (!value || typeof value !== 'object') return
  for (const child of Object.values(value)) deepFreeze(child)
  Object.freeze(value)
}
