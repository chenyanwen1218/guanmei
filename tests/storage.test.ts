import { describe, expect, it } from 'vitest'
import { createCast, exampleCast } from '../src/lib/meihua'
import { DEFAULT_RULES } from '../src/lib/types'
import { DRAFT_KEY, HISTORY_KEY, SETTINGS_KEY, exportRecords, loadDraft, loadHistory, loadRules, parseImportedRecords, saveDraft, saveHistory } from '../src/lib/storage'

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => values.get(key) || null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    values,
  }
}
const record = createCast({ method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES } }, { id: 'stored-1', question: '换工作前，我该确认什么？🙂', category: '工作', createdAt: '2025-01-16T08:00:00.000Z' })

describe('本地卦记与草稿', () => {
  it('保存、读取和导出完整保留中文、emoji 与复盘', () => {
    const storage = memoryStorage()
    const noted = { ...record, note: '先与对方确认岗位信息。', reflection: '有帮助' as const, bookmarked: true }
    saveHistory(storage, [noted])
    expect(loadHistory(storage)).toEqual({ records: [noted], warning: null })
    const exported = exportRecords([noted])
    expect(parseImportedRecords(exported)).toEqual([noted])
    expect(storage.values.get(HISTORY_KEY)).toContain('换工作前')
  })

  it('损坏的数据返回警告，不偷偷覆盖原存储', () => {
    const storage = memoryStorage({ [HISTORY_KEY]: '{not valid' })
    expect(loadHistory(storage).records).toEqual([])
    expect(loadHistory(storage).warning).toMatch(/原始存储没有被(覆盖|改写)/)
    expect(storage.values.get(HISTORY_KEY)).toBe('{not valid')
  })

  it('区分默认规则与草稿，设置恢复可以正常工作', () => {
    const storage = memoryStorage()
    const options = { ...DEFAULT_RULES, dayBoundary: 'midnight' as const, longitude: 116.4 }
    saveDraft(storage, { question: '', category: '日常', method: 'time', datetime: '2025-01-16T16:00', upperNumber: '', lowerNumber: '', objectNumber: '', options })
    storage.setItem(SETTINGS_KEY, JSON.stringify(options))
    expect(loadRules(storage)).toEqual(options)
    expect(loadDraft(storage)?.options.longitude).toBe(116.4)
    expect(loadRules(memoryStorage())).toBeNull()
  })

  it('超过 200 字的问题草稿仍可恢复，让页面显示修正提示', () => {
    const storage = memoryStorage()
    const question = '问'.repeat(201)
    saveDraft(storage, { question, category: '日常', method: 'time', datetime: '2025-01-16T16:00', upperNumber: '', lowerNumber: '', objectNumber: '', options: { ...DEFAULT_RULES } })
    expect(loadDraft(storage)?.question).toBe(question)
  })

  it('无效草稿和无效设置不会导致页面崩溃', () => {
    const storage = memoryStorage({ [DRAFT_KEY]: '{"question":42}', [SETTINGS_KEY]: '{"dayBoundary":"wrong"}' })
    expect(loadDraft(storage)).toBeNull()
    expect(loadRules(storage)).toBeNull()
  })

  it('存储不可用时由调用方处理失败，而不是假报成功', () => {
    expect(() => saveHistory({ setItem: () => { throw new Error('quota') } }, [record])).toThrow('quota')
    expect(loadHistory({ getItem: () => { throw new Error('denied') } }).warning).toContain('无法读取')
  })
})

describe('导入记录校验', () => {
  it('拒绝错误 JSON、空记录和超大文件', () => {
    expect(() => parseImportedRecords('{oops')).toThrow('JSON')
    expect(() => parseImportedRecords('{"records":[]}')).toThrow('没有可识别')
    expect(() => parseImportedRecords(' '.repeat(5_000_001))).toThrow('过大')
  })

  it('拒绝缺失解读、篡改卦象或计算数据的记录', () => {
    const noActions = { ...record, reading: { ...record.reading, actions: undefined } }
    const fakeHexagram = { ...record, changed: { ...record.changed, fullName: '不存在的卦' } }
    const fakeTime = { ...record, calendar: { ...record.calendar, timeNumber: 12 } }
    const fakeQuestion = { ...record, reading: { ...record.reading, overview: '篡改内容' } }
    for (const invalid of [noActions, fakeHexagram, fakeTime, fakeQuestion]) expect(() => parseImportedRecords(JSON.stringify({ records: [invalid] }))).toThrow('没有可识别')
  })

  it('兼容观梅算例，保留原编号而不伪造新结果', () => {
    const example = exampleCast('example-import')
    expect(parseImportedRecords(exportRecords([example]))[0]).toEqual(example)
  })
})
