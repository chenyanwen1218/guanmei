import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, History, Info, LockKeyhole, PenLine, Sun } from 'lucide-react'
import { CastingForm, EmptyResult, defaultDraft, draftToInput, validateDraft } from './components/CastingForm'
import type { FormErrors } from './components/CastingForm'
import { GuideView } from './components/GuideView'
import { BrandMark } from './components/Hexagram'
import { HistoryView } from './components/HistoryView'
import { ResultPanel } from './components/ResultPanel'
import { ConfirmDialog, Toast } from './components/ui'
import { beijingNowInput, getCastCalendar } from './lib/calendar'
import { createCast, exampleCast } from './lib/meihua'
import { resolveExamReading } from './lib/exam-reading-context'
import { createDirectQuestionReading } from './lib/question-reading'
import { DEFAULT_INQUIRY, DEFAULT_RULES } from './lib/types'
import type { CastDraft, CastRecord, View } from './lib/types'
import { DRAFT_KEY, HISTORY_KEY, MAX_RECORDS, exportRecords, loadDraft, loadHistory, parseImportedRecords, safeLocalStorage, saveDraft, saveHistory } from './lib/storage'

type Confirmation = { title: string; description: string; label: string; action: () => void; destructive?: boolean }
type ToastState = { message: string; tone?: 'success' | 'error'; action?: { label: string; onClick: () => void } }
const routeView = (): View => window.location.hash.startsWith('#/history') ? 'history' : window.location.hash.startsWith('#/guide') ? 'guide' : 'cast'
const newId = () => globalThis.crypto?.randomUUID?.() || `gua-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export default function App() {
  const [initial] = useState(() => {
    const storage = safeLocalStorage()
    const history = storage ? loadHistory(storage) : { records: [], warning: null, protected: false }
    const draft = storage ? loadDraft(storage) : null
    const rawDraft = storage?.getItem(DRAFT_KEY)
    return { storage, history, draft, draftProtected: Boolean(storage && rawDraft !== null && !draft) }
  })
  const [view, setView] = useState<View>(routeView)
  const [records, setRecords] = useState<CastRecord[]>(initial.history.records)
  const [currentRecord, setCurrentRecord] = useState<CastRecord | null>(initial.history.records[0] || null)
  const [persistedIds, setPersistedIds] = useState<Set<string>>(() => new Set(initial.history.protected ? [] : initial.history.records.map((record) => record.id)))
  const [draft, setDraft] = useState<CastDraft>(initial.draft || defaultDraft)
  const [errors, setErrors] = useState<FormErrors>({})
  const [casting, setCasting] = useState(false)
  const [savedDraft, setSavedDraft] = useState(Boolean(initial.draft))
  const [draftProtected, setDraftProtected] = useState(initial.draftProtected)
  const [draftWarning, setDraftWarning] = useState<string | null>(initial.draftProtected ? '原始草稿无法读取。为保护原内容，暂不自动覆盖；请先备份原草稿，再确认是否重置。' : null)
  const [historyProtected, setHistoryProtected] = useState(Boolean(initial.history.protected))
  const [saveWarning, setSaveWarning] = useState<string | null>(initial.history.warning || (initial.storage ? null : '当前浏览器不允许本地存储。可以起卦与复制，但关闭页面后记录不会保留。'))
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [focusQuestion, setFocusQuestion] = useState(false)
  const [resultFocusToken, setResultFocusToken] = useState(0)
  const submitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const historyRawRef = useRef<string | null>(initial.storage?.getItem(HISTORY_KEY) ?? null)
  const draftRawRef = useRef<string | null>(initial.storage?.getItem(DRAFT_KEY) ?? null)
  const skipNextHashFocus = useRef(false)
  const navigationVersionRef = useRef(0)
  const lastResultFocusTokenRef = useRef(0)
  const today = useMemo(() => getCastCalendar(beijingNowInput(), DEFAULT_RULES), [])

  const notify = (message: string, tone: 'success' | 'error' = 'success', action?: ToastState['action']) => setToast({ message, tone, action })
  useEffect(() => {
    const previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const onHash = () => {
      const target = routeView()
      setView(target)
      const internal = skipNextHashFocus.current
      skipNextHashFocus.current = false
      if (!internal) {
        setToast(null)
        const id = target === 'history' ? 'history-title' : target === 'guide' ? 'guide-title' : 'cast-page-title'
        resetScrollAndFocus(id)
      }
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key !== DRAFT_KEY || event.newValue === draftRawRef.current) return
      setSavedDraft(false)
      setDraftProtected(true)
      setDraftWarning('草稿已在另一个页面更新。本页输入仍保留，但尚未保存，也未覆盖新版本。可复制本页输入，或先备份当前存储再确认替换。')
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('storage', onStorage)
      window.history.scrollRestoration = previousRestoration
      if (submitTimer.current) clearTimeout(submitTimer.current)
    }
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.action ? 10_000 : 4_500)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    setSavedDraft(false)
    const timer = setTimeout(() => {
      if (!initial.storage || draftProtected) return
      if (initial.storage.getItem(DRAFT_KEY) !== draftRawRef.current) {
        setSavedDraft(false)
        setDraftProtected(true)
        setDraftWarning('草稿存储已在其他页面变化。本页输入仍保留，本次未覆盖新版本；请先备份当前存储，再确认是否替换。')
        return
      }
      try { saveDraft(initial.storage, draft); draftRawRef.current = JSON.stringify(draft); setSavedDraft(true) } catch { setSavedDraft(false) }
    }, 350)
    return () => clearTimeout(timer)
  }, [draft, initial.storage, draftProtected])
  useEffect(() => {
    if (view !== 'cast' || !focusQuestion) return
    let done = false
    const run = () => {
      if (done) return
      done = true
      navigationVersionRef.current += 1
      document.getElementById('question')?.focus()
      setFocusQuestion(false)
    }
    const frame = requestAnimationFrame(run)
    const timer = setTimeout(run, 50)
    return () => { done = true; cancelAnimationFrame(frame); clearTimeout(timer) }
  }, [view, focusQuestion])
  useEffect(() => {
    if (view !== 'cast' || !resultFocusToken || lastResultFocusTokenRef.current === resultFocusToken) return
    lastResultFocusTokenRef.current = resultFocusToken
    let done = false
    let innerFrame: number | undefined
    const run = () => {
      if (done) return
      done = true
      navigationVersionRef.current += 1
      const panel = document.getElementById('result-panel')
      panel?.focus({ preventScroll: true })
      panel?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    const frame = requestAnimationFrame(() => { innerFrame = requestAnimationFrame(run) })
    const timer = setTimeout(run, 50)
    return () => {
      done = true
      cancelAnimationFrame(frame)
      if (innerFrame !== undefined) cancelAnimationFrame(innerFrame)
      clearTimeout(timer)
    }
  }, [view, resultFocusToken, currentRecord?.id])
  useEffect(() => {
    if (view === 'guide' && window.location.hash.includes('/privacy')) focusGuideSection('privacy')
  }, [view])

  const setInternalHash = (hash: string) => {
    if (window.location.hash === `#${hash}`) { skipNextHashFocus.current = false; return }
    skipNextHashFocus.current = true
    window.location.hash = hash
  }
  const resetScrollAndFocus = (id?: string) => {
    const version = ++navigationVersionRef.current
    let innerFrame: number | undefined
    const run = () => {
      if (version !== navigationVersionRef.current) return
      window.scrollTo({ top: 0, behavior: 'instant' })
      if (id) document.getElementById(id)?.focus({ preventScroll: true })
    }
    const frame = requestAnimationFrame(() => { innerFrame = requestAnimationFrame(run) })
    setTimeout(run, 50)
    return () => { cancelAnimationFrame(frame); if (innerFrame !== undefined) cancelAnimationFrame(innerFrame) }
  }
  const navigate = (target: View, focusHeading = true) => {
    setToast(null)
    setView(target)
    setInternalHash(`/${target}`)
    const id = target === 'history' ? 'history-title' : target === 'guide' ? 'guide-title' : 'cast-page-title'
    resetScrollAndFocus(focusHeading ? id : undefined)
  }
  const openHistoryRecord = (record: CastRecord) => {
    navigationVersionRef.current += 1
    setToast(null)
    setCurrentRecord(record)
    setView('cast')
    setInternalHash('/cast')
    setResultFocusToken((token) => token + 1)
  }
  const focusGuideSection = (id: string) => {
    const version = ++navigationVersionRef.current
    const run = () => {
      if (version !== navigationVersionRef.current) return
      const element = document.getElementById(id)
      element?.scrollIntoView({ block: 'start', behavior: 'instant' })
      element?.focus({ preventScroll: true })
    }
    requestAnimationFrame(() => requestAnimationFrame(run))
    setTimeout(run, 50)
  }
  const goToGuide = (section?: string) => {
    navigate('guide')
    if (section) focusGuideSection(section)
  }
  const persistHistory = (next: CastRecord[], replaceProtected = false): boolean => {
    if (!initial.storage) { setSaveWarning('此浏览器无法使用本地存储。当前卦记仅留在页面中，请复制或导出备份。'); return false }
    if (historyProtected && !replaceProtected) { setSaveWarning('原始卦记仍受保护，暂不覆盖。请先备份原数据，再确认替换。'); return false }
    if (next.length > MAX_RECORDS) { setSaveWarning(`卦记最多保存 ${MAX_RECORDS} 条。请先导出并清理部分记录，原记录没有被删除。`); return false }
    if (!replaceProtected && initial.storage.getItem(HISTORY_KEY) !== historyRawRef.current) {
      setSaveWarning('另一个页面已更新本地卦记。为避免覆盖新记录，本次未写入；请刷新后再操作，当前输入仍保留。')
      return false
    }
    try { saveHistory(initial.storage, next); historyRawRef.current = JSON.stringify(next); setSaveWarning(null); return true }
    catch { setSaveWarning('本地存储写入失败，可能是空间不足。当前页面仍可使用，请导出卦记后再处理存储。'); return false }
  }
  const markPersisted = (id: string, saved: boolean) => setPersistedIds((previous) => {
    const next = new Set(previous)
    if (saved) next.add(id)
    else next.delete(id)
    return next
  })
  const commitCurrentRecord = (record: CastRecord) => {
    const next = [record, ...records.filter((item) => item.id !== record.id)]
    const persisted = persistHistory(next)
    setRecords(next)
    setCurrentRecord(record)
    markPersisted(record.id, persisted)
    return persisted
  }
  const handleSubmit = () => {
    if (casting) return
    const nextErrors = validateDraft(draft)
    setErrors(nextErrors)
    const firstError = Object.entries(nextErrors).find(([, message]) => Boolean(message))?.[0]
    if (firstError) {
      const id = { question: 'question', datetime: 'cast-time', upperNumber: 'upper-number', lowerNumber: 'lower-number', objectNumber: 'object-number', longitude: 'longitude' }[firstError]
      if (id) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()))
      return
    }
    const snapshot = { ...draft, options: { ...draft.options } }
    setCasting(true)
    submitTimer.current = setTimeout(() => {
      try {
        const record = createCast(draftToInput(snapshot), { id: newId(), question: snapshot.question, category: snapshot.category, createdAt: new Date().toISOString(), inquiry: snapshot.inquiry })
        const atLimit = records.length >= MAX_RECORDS
        const persisted = atLimit ? false : commitCurrentRecord(record)
        if (atLimit) { setCurrentRecord(record); setSaveWarning(`已达到 ${MAX_RECORDS} 条卦记上限。新卦未写入存储，请先导出并清理，当前结果仍可查看与复制。`) }
        setView('cast'); setInternalHash('/cast'); setResultFocusToken((token) => token + 1)
        notify(persisted ? '卦象已生成，卦记已保存到本地。' : '卦象已生成，但暂未写入本地存储。', persisted ? 'success' : 'error')
      } catch (error) {
        const message = error instanceof Error ? error.message : '起卦时出现问题，请检查输入后重试。'
        if (/日期|年份|闰十二月|换算后/.test(message)) setErrors({ datetime: message })
        else if (/经度/.test(message)) setErrors({ longitude: message })
        notify(message, 'error')
      } finally { setCasting(false) }
    }, 180)
  }
  const handleBlur = (_field: keyof FormErrors) => {
    // 新错误只在明确提交后显示，避免 pointerdown/up 之间插入提示导致按钮位移。
  }
  const handleDraftChange = (next: CastDraft) => {
    setDraft(next)
    setSavedDraft(false)
    if (initial.storage && !draftProtected) {
      if (initial.storage.getItem(DRAFT_KEY) !== draftRawRef.current) {
        setDraftProtected(true)
        setDraftWarning('草稿存储已在其他页面变化。本页输入仍保留，本次未覆盖新版本；请先备份当前存储，再确认是否替换。')
      } else {
        try {
          saveDraft(initial.storage, next)
          draftRawRef.current = JSON.stringify(next)
          setSavedDraft(true)
        } catch { setSavedDraft(false) }
      }
    }
    setErrors((previous) => {
      const updated = { ...previous }
      for (const key of Object.keys(updated) as (keyof FormErrors)[]) {
        const nextValue = key === 'longitude' ? next.options.longitude : next[key]
        const previousValue = key === 'longitude' ? draft.options.longitude : draft[key]
        if (nextValue !== previousValue) delete updated[key]
      }
      return updated
    })
  }
  const handleExample = (type: 'plum' | 'peony' = 'plum') => {
    const id = `example-${newId()}`
    const record = exampleCast(id)
    if (type === 'peony') {
      const peony = createCast({ method: 'time', datetime: '2025-04-13T06:00', options: { dayBoundary: 'midnight', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'beijing', longitude: 120 } }, { id, question: '牡丹占算例：面对眼前的变化，有什么值得留意？', category: '选择', createdAt: new Date().toISOString() })
      setDraft({ ...defaultDraft(), question: peony.question, category: peony.category, datetime: peony.input.datetime, options: { ...peony.input.options } })
      setCurrentRecord(peony); setRecords([peony, ...records])
      const persisted = persistHistory([peony, ...records])
      markPersisted(peony.id, persisted)
      setView('cast'); setInternalHash('/cast'); setResultFocusToken((token) => token + 1)
      notify(persisted ? '已载入「牡丹占」算例，卦记已保存到本地。' : '已载入「牡丹占」算例，暂未写入本地存储。', persisted ? 'success' : 'error')
      return
    }
    setDraft({ ...defaultDraft(), question: record.question, category: record.category, datetime: record.input.datetime, options: { ...record.input.options } })
    const persisted = commitCurrentRecord(record)
    setView('cast'); setInternalHash('/cast'); setResultFocusToken((token) => token + 1)
    notify(persisted ? '已载入「观梅占」算例，卦记已保存到本地。' : '已载入「观梅占」算例，暂未写入本地存储。', persisted ? 'success' : 'error')
  }
  const handleUpdate = (id: string, patch: Partial<Pick<CastRecord, 'note' | 'reflection' | 'bookmarked'>>) => {
    const existing = records.find((record) => record.id === id) || (currentRecord?.id === id ? currentRecord : null)
    if (!existing) return
    const updated = { ...existing, ...patch }
    const next = records.some((record) => record.id === id) ? records.map((record) => record.id === id ? updated : record) : [updated, ...records]
    const persisted = persistHistory(next)
    setRecords(next)
    if (currentRecord?.id === id) setCurrentRecord(updated)
    markPersisted(id, persisted)
    if ('note' in patch || 'reflection' in patch) notify(persisted ? '复盘已保存在此设备。' : '复盘已更新当前页面，但暂未写入本地存储。', persisted ? 'success' : 'error')
    else notify(persisted ? patch.bookmarked ? '已收藏此卦。' : '已取消收藏。' : '收藏状态已更新当前页面，但暂未写入本地存储。', persisted ? 'success' : 'error')
  }
  const handleDelete = (record: CastRecord) => setConfirmation({
    title: '删除这条卦记？', description: `“${record.question}”将从此设备删除，此操作无法撤销。建议先导出备份。`, label: '删除卦记',
    action: () => {
      const next = records.filter((item) => item.id !== record.id)
      if (!persistHistory(next)) { notify('未能删除本地卦记，原记录未被修改。', 'error'); setConfirmation(null); return }
      setRecords(next); markPersisted(record.id, false); if (currentRecord?.id === record.id) setCurrentRecord(null)
      setConfirmation(null); notify('这条卦记已删除。')
    },
  })
  const handleClear = () => setConfirmation({
    title: `清空全部 ${records.length} 条历史卦记？`, description: historyProtected ? '原始存储无法读取，清空会替换原始数据，此操作无法撤销。请先备份原始存储。' : '只清空当前浏览器中的历史卦记。当前起卦草稿、剪贴板和已导出文件不会删除。此操作无法撤销，建议先导出历史备份。', label: '确认清空历史',
    action: () => {
      if (!persistHistory([], historyProtected)) { notify('清空未成功，原记录未被修改。', 'error'); setConfirmation(null); return }
      setRecords([]); setCurrentRecord(null); setPersistedIds(new Set()); setHistoryProtected(false); setConfirmation(null); notify('历史卦记已清空，当前草稿未被删除。')
    },
  })
  const handleResetStorage = () => {
    if (!initial.storage) { notify('此浏览器不允许使用本地存储。', 'error'); return }
    const next = records.length ? records : currentRecord ? [currentRecord] : []
    setConfirmation({ title: '确认替换原始存储？', description: `当前页面中的 ${next.length} 条已验证记录将重新保存，原始存储会被替换。此操作无法撤销，建议先“备份原始存储”。`, label: '确认替换', action: () => {
      try { saveHistory(initial.storage!, next); historyRawRef.current = JSON.stringify(next); setRecords(next); setPersistedIds(new Set(next.map((record) => record.id))); setHistoryProtected(false); setSaveWarning(null); setConfirmation(null); notify('本地存储已重置，当前页面中的卦记已保存。') }
      catch { setConfirmation(null); notify('重置未成功，原始存储仍未被修改。', 'error') }
    } })
  }
  const download = (text: string, name: string, type = 'application/json') => {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = name; anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const handleExport = () => {
    if (!records.length) { notify('还没有卦记可以导出。', 'error'); return }
    download(exportRecords(records), `观梅卦记-${beijingNowInput().slice(0, 10)}.json`)
    notify(`已发起 ${records.length} 条卦记的备份下载，请确认文件已保存。内容包含问题与笔记，请妥善保管。`)
  }
  const handleBackup = () => {
    const raw = initial.storage?.getItem(HISTORY_KEY)
    if (!raw) { notify('没有可备份的原始存储。', 'error'); return }
    download(raw, `观梅原始存储备份-${beijingNowInput().slice(0, 10)}.txt`, 'text/plain')
    notify('原始存储备份下载已发起，原数据没有被修改。请确认文件已保存。')
  }
  const handleBackupDraft = () => {
    const raw = initial.storage?.getItem(DRAFT_KEY)
    if (!raw) { notify('没有可备份的原始草稿。', 'error'); return }
    download(raw, `观梅原始草稿备份-${beijingNowInput().slice(0, 10)}.txt`, 'text/plain')
    notify('原始草稿已发起备份，原内容未被修改。')
  }
  const handleResetDraft = () => {
    if (!initial.storage) { notify('此浏览器不允许使用本地存储。', 'error'); return }
    setConfirmation({ title: '确认替换当前草稿存储？', description: '当前页面中的问题、时间与规则将替换存储中的草稿。此操作无法撤销，请先备份原草稿。', label: '确认替换草稿', action: () => {
      try {
        saveDraft(initial.storage!, draft); draftRawRef.current = JSON.stringify(draft); setDraftProtected(false); setDraftWarning(null); setSavedDraft(true); setConfirmation(null)
        notify('草稿存储已重置，当前输入已保存。')
      } catch { setConfirmation(null); notify('草稿重置未成功，原内容未被修改。', 'error') }
    } })
  }
  const handleImport = async (file: File) => {
    try {
      const imported = parseImportedRecords(await file.text())
      const unique = new Map<string, typeof imported[number]>()
      for (const record of imported) {
        const existing = unique.get(record.id)
        if (!existing) unique.set(record.id, record)
        else if (JSON.stringify(existing) === JSON.stringify(record)) continue
        else throw new RangeError('文件中同一编号有不同内容，未导入。请先整理文件，原记录未被修改。')
      }
      const existingIds = new Set(records.map((record) => record.id))
      const additions = [...unique.values()].filter((record) => !existingIds.has(record.id))
      const next = [...additions, ...records]
      if (next.length > MAX_RECORDS) throw new RangeError(`合并后超过 ${MAX_RECORDS} 条，请先导出并清理部分卦记。原记录未被修改。`)
      const migrated = additions.filter((record) => record.migration)
      if (migrated.length) {
        setRecords(next)
        setPersistedIds((previous) => { const ids = new Set(previous); additions.forEach((record) => ids.delete(record.id)); return ids })
        setHistoryProtected(true)
        setSaveWarning(`已生成 ${migrated.length} 条旧记录迁移候选，原存储未改写。请先备份原数据，再确认替换后写入。`)
        notify(`已识别 ${migrated.length} 条迁移候选，尚未写入原存储。请查看备份与替换提示。`)
        return
      }
      if (additions.length && !persistHistory(next)) throw new RangeError('文件可读取，但本地保存未成功，原记录未被修改。')
      setRecords(next)
      if (additions.length) setPersistedIds((previous) => new Set([...previous, ...additions.map((record) => record.id)]))
      notify(`已导入 ${additions.length} 条，跳过 ${imported.length - additions.length} 条重复记录，本地版本已保留。`)
    } catch (error) { notify(error instanceof Error ? error.message : '导入失败，已有记录未被修改。', 'error') }
  }
  const handleCopy = async (record: CastRecord) => {
    const academic = resolveExamReading(record)
    const direct = createDirectQuestionReading(record, academic)
    const safety = record.reading.safety
    const text = [`观梅 · 古梅花易数`, `问题：${record.question}`, ...(safety ? [safety.heading, safety.text, safety.urgent] : []), `解析结果：${direct.headline}`, direct.answer, `本卦：${record.hexagram.fullName}；动爻：第${record.movingLine}爻`, `互卦：${record.nuclear.fullName}；变卦：${record.changed.fullName}`, `${record.reading.title}`, record.reading.overview, record.reading.bodyUse, record.reading.change, ...(academic ? [academic.headline, academic.summary, academic.scripture.text, academic.outcome] : []), `起卦时间：${record.input.datetime}（北京时间）`, `卦象仅供传统文化体验与自我反思，不替代专业意见。`].join('\n')
    try {
      try { await navigator.clipboard.writeText(text) }
      catch {
        const textarea = document.createElement('textarea'); textarea.value = text; textarea.style.position = 'fixed'; textarea.style.opacity = '0'; document.body.appendChild(textarea); textarea.select()
        const copied = document.execCommand('copy'); textarea.remove()
        if (!copied) throw new Error('copy denied')
      }
      notify('卦记已复制到剪贴板。')
    } catch { notify('浏览器未允许复制。可以手动选择文字，或在卦记页导出。', 'error') }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>跳到主要内容</a>
      <header className="app-header"><div className="header-inner"><a className="brand" href="#/cast" onClick={(event) => { event.preventDefault(); navigate('cast') }}><BrandMark /><div><strong>观梅</strong><span>古梅花易数<span className="sr-only">，回到日常起卦</span></span></div></a><nav className="main-nav" aria-label="主要导航"><a href="#/cast" onClick={(event) => { event.preventDefault(); navigate('cast') }} className={view === 'cast' ? 'active' : ''} aria-current={view === 'cast' ? 'page' : undefined}><PenLine size={16} />日常起卦</a><a href="#/history" onClick={(event) => { event.preventDefault(); navigate('history') }} className={view === 'history' ? 'active' : ''} aria-current={view === 'history' ? 'page' : undefined}><History size={16} />我的卦记{records.length > 0 && <span className="nav-count">{records.length}</span>}</a><a href="#/guide" onClick={(event) => { event.preventDefault(); navigate('guide') }} className={view === 'guide' ? 'active' : ''} aria-current={view === 'guide' ? 'page' : undefined}><BookOpen size={16} />古法说明</a></nav><span className="local-badge"><LockKeyhole size={14} />本地运行</span></div></header>
      <main id="main-content" className="app-main" tabIndex={-1}>
        {saveWarning && <div className="global-warning" role="status"><Info /><p>{saveWarning}</p>{view !== 'history' && <button className="text-button" type="button" onClick={() => navigate('history')}>查看卦记</button>}</div>}
        {draftWarning && <div className="storage-warning" role="alert"><p>{draftWarning}</p><div><button type="button" className="text-button" onClick={handleBackupDraft}>备份原草稿</button><button type="button" className="text-button danger-text" onClick={handleResetDraft}>确认后重置草稿</button></div></div>}
        {view === 'cast' && <div className="cast-view view-enter"><div className="page-intro"><div><h1 id="cast-page-title" tabIndex={-1}>静下一念，问一问当下。</h1><p className="intro-description">写下你的问题，循古法起一卦，为日常多一个观察自己的角度。</p></div><div className="today-note"><Sun size={22} strokeWidth={1.4} /><div><span>今日 · 北京时间</span><strong>{today.lunarLabel}</strong></div></div></div><div className="workspace-grid"><CastingForm draft={draft} onChange={handleDraftChange} errors={errors} onBlur={handleBlur} onSubmit={handleSubmit} casting={casting} savedDraft={savedDraft} todayCalendar={today} onGuide={() => goToGuide('rule-conventions')} /><div className="result-column">{currentRecord ? <ResultPanel record={currentRecord} persisted={persistedIds.has(currentRecord.id)} onSave={() => { const persisted = commitCurrentRecord(currentRecord); notify(persisted ? '卦记已保存到此设备。' : '暂未写入本地存储，请先查看提示。', persisted ? 'success' : 'error') }} onCopy={handleCopy} onNew={() => { setCurrentRecord(null); setDraft({ ...defaultDraft(), options: { ...draft.options }, inquiry: { ...DEFAULT_INQUIRY } }); setFocusQuestion(true) }} onUpdate={handleUpdate} onGuide={goToGuide} /> : <EmptyResult onExample={() => handleExample('plum')} />}</div></div><div className="workspace-footnote"><p><LockKeyhole size={13} />你的问题与卦记只保存在这台设备。算法不联网，不需要账号。</p><button type="button" className="text-button" onClick={() => goToGuide()}>怎么算的？<ArrowUpRight size={14} /></button></div></div>}
        {view === 'history' && <HistoryView records={records} warning={saveWarning} onOpen={openHistoryRecord} onDelete={handleDelete} onCast={() => { navigate('cast'); setCurrentRecord(null); setFocusQuestion(true) }} onExport={handleExport} onImport={handleImport} onClear={handleClear} onBackup={handleBackup} onReset={handleResetStorage} />}
        {view === 'guide' && <GuideView onExample={handleExample} onCast={() => navigate('cast')} />}
      </main>
      <footer className="app-footer"><div><span className="footer-brand">观梅</span><span>古法可查，卦记留在本地。</span></div><div><button type="button" onClick={() => goToGuide('privacy')}>隐私与来源</button><span>传统文化体验 · 非预测服务</span></div></footer>
      {confirmation && <ConfirmDialog title={confirmation.title} description={confirmation.description} confirmLabel={confirmation.label} destructive={confirmation.destructive} onConfirm={confirmation.action} onClose={() => setConfirmation(null)} />}
      {toast && <Toast {...toast} onClose={() => setToast(null)} />}
    </div>
  )
}

