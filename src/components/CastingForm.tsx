import { useMemo } from 'react'
import { ArrowRight, ChevronDown, Clock3, Hash, Info, LockKeyhole, RotateCcw, ScanLine, Sun } from 'lucide-react'
import { beijingNowInput, getCastCalendar, parseCivilTime } from '../lib/calendar'
import { DEFAULT_INQUIRY, DEFAULT_RULES } from '../lib/types'
import type { CastCalendar, CastDraft, CastInput, CastingMethod, Category, InquiryContext, RuleSettings } from '../lib/types'

export type FormErrors = Partial<Record<'question' | 'datetime' | 'upperNumber' | 'lowerNumber' | 'objectNumber' | 'longitude', string>>

const METHODS: { id: CastingMethod; label: string; icon: typeof Clock3 }[] = [
  { id: 'time', label: '年月日时', icon: Clock3 },
  { id: 'number', label: '两数起卦', icon: Hash },
  { id: 'object', label: '物数起卦', icon: ScanLine },
]
const CATEGORIES: Category[] = ['日常', '工作', '关系', '选择', '学业']

export function validateDraft(draft: CastDraft, skipCalendarCheck = false): FormErrors {
  const errors: FormErrors = {}
  if (draft.question.length > 200) errors.question = '问题最多 200 字，请精简后起卦。'
  try { parseCivilTime(draft.datetime) } catch (error) { errors.datetime = error instanceof Error ? error.message : '请检查起卦时间。' }
  const checkNumber = (value: string) => {
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1 || Number(value) > 999_999_999) return '请输入 1 至 999999999 之间的整数。'
    return undefined
  }
  if (draft.method === 'number') {
    errors.upperNumber = checkNumber(draft.upperNumber)
    errors.lowerNumber = checkNumber(draft.lowerNumber)
  }
  if (draft.method === 'object') errors.objectNumber = checkNumber(draft.objectNumber)
  if (draft.options.solarTime === 'trueSolar' && (!Number.isFinite(draft.options.longitude) || draft.options.longitude < -180 || draft.options.longitude > 180)) errors.longitude = '经度须在 -180 至 180 之间，东经为正、西经为负。'
  if (!skipCalendarCheck && !errors.datetime && !errors.longitude) {
    try { getCastCalendar(draft.datetime, draft.options) }
    catch (error) {
      const message = error instanceof Error ? error.message : '请检查历法换算规则。'
      if (/经度/.test(message)) errors.longitude = message
      else errors.datetime = message
    }
  }
  return errors
}

export function draftToInput(draft: CastDraft): CastInput {
  if (draft.method === 'number') return { method: 'number', datetime: draft.datetime, upperNumber: Number(draft.upperNumber), lowerNumber: Number(draft.lowerNumber), options: draft.options }
  if (draft.method === 'object') return { method: 'object', datetime: draft.datetime, objectNumber: Number(draft.objectNumber), options: draft.options }
  return { method: 'time', datetime: draft.datetime, options: draft.options }
}

export function defaultDraft(): CastDraft {
  return { question: '', category: '日常', method: 'time', datetime: beijingNowInput(), upperNumber: '', lowerNumber: '', objectNumber: '', options: { ...DEFAULT_RULES }, inquiry: { ...DEFAULT_INQUIRY } }
}

export function inferInquiry(question: string, current: InquiryContext = DEFAULT_INQUIRY): InquiryContext {
  const next = { ...current }
  if (next.subject === '未说明' && /(外甥女|外甥|女儿|儿子|孩子)/.test(question)) next.subject = '家人或亲友'
  if (next.academicStage === '未指定') {
    if (/中考/.test(question)) next.academicStage = '中考'
    else if (/高考/.test(question)) next.academicStage = '高考'
    else if (/(考试|成绩|录取)/.test(question)) next.academicStage = '其他考试'
    else if (/(学习|学业)/.test(question)) next.academicStage = '日常学习'
  }
  return next
}

export function CastingForm({ draft, onChange, errors, onBlur, onSubmit, casting, savedDraft, onGuide, todayCalendar }: {
  draft: CastDraft; onChange: (draft: CastDraft) => void; errors: FormErrors
  onBlur: (field: keyof FormErrors) => void; onSubmit: () => void; casting: boolean; savedDraft: boolean; onGuide: () => void; todayCalendar?: CastCalendar
}) {
  const update = <K extends keyof CastDraft>(key: K, value: CastDraft[K]) => onChange({ ...draft, [key]: value })
  const updateRule = <K extends keyof RuleSettings>(key: K, value: RuleSettings[K]) => onChange({ ...draft, options: { ...draft.options, [key]: value } })
  const inquiry = draft.inquiry || DEFAULT_INQUIRY
  const showInquiryContext = draft.category === '学业' || /(中考|高考|考试|成绩|学业|录取|学习)/.test(draft.question)
  const updateInquiry = <K extends keyof InquiryContext>(key: K, value: InquiryContext[K]) => onChange({ ...draft, inquiry: { ...inquiry, [key]: value } })
  const calendarPreview = useMemo(() => {
    try {
      const errors = validateDraft(draft, true)
      if (errors.datetime || errors.longitude) return null
      if (todayCalendar && draft.datetime === todayCalendar.inputTime && JSON.stringify(draft.options) === JSON.stringify(todayCalendar.rules)) return todayCalendar
      return getCastCalendar(draft.datetime, draft.options)
    } catch { return null }
  }, [draft.datetime, draft.options, draft.method, draft.upperNumber, draft.lowerNumber, draft.objectNumber, draft.question, draft.category, todayCalendar])
  const changedRules = Object.keys(DEFAULT_RULES).filter((key) => draft.options[key as keyof RuleSettings] !== DEFAULT_RULES[key as keyof RuleSettings]).length
  return (
    <section className="casting-panel panel" aria-labelledby="casting-title">
      <div className="panel-heading">
        <h2 id="casting-title">起一卦</h2>
        <span className="small-label">古梅花易数</span>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); onSubmit() }} noValidate>
        <fieldset className="category-fieldset">
          <legend className="sr-only">问题类别</legend>
          <div className="category-row"><span className="category-label">类别</span><div className="category-options">
            {CATEGORIES.map((category) => <button className={`choice-chip${draft.category === category ? ' selected' : ''}`} type="button" key={category} aria-pressed={draft.category === category} onClick={() => update('category', category)}>{category}</button>)}
          </div></div>
        </fieldset>
        <div className="form-field question-field">
          <div className="label-row"><label htmlFor="question">你的问题 <span className="optional">可选</span></label><span className={draft.question.length > 180 ? 'character-count count-warning' : 'character-count'}>{draft.question.length}/200</span></div>
          <textarea id="question" value={draft.question} placeholder="此刻，有什么困惑？&#10;例如：这次选择要注意什么？" onChange={(event) => onChange({ ...draft, question: event.target.value, inquiry: inferInquiry(event.target.value, inquiry) })} onBlur={() => onBlur('question')} aria-invalid={Boolean(errors.question)} aria-describedby={errors.question ? 'question-error' : 'question-help'} rows={2} />
          {errors.question ? <p className="field-error" id="question-error">{errors.question}</p> : <p className="field-helper" id="question-help">一事一问，让问题具体一点。</p>}
        </div>
        {showInquiryContext && <fieldset className="inquiry-fieldset"><legend className="sr-only">所问对象与考试阶段</legend><div className="number-fields inquiry-fields"><div className="form-field compact-field"><label htmlFor="inquiry-subject">问的是谁</label><select id="inquiry-subject" value={inquiry.subject} onChange={(event) => updateInquiry('subject', event.target.value as InquiryContext['subject'])}><option value="未说明">未说明</option><option value="本人">本人</option><option value="家人或亲友">家人或亲友</option><option value="其他人">其他人</option></select></div><div className="form-field compact-field"><label htmlFor="academic-stage">考试或学习阶段</label><select id="academic-stage" value={inquiry.academicStage} onChange={(event) => updateInquiry('academicStage', event.target.value as InquiryContext['academicStage'])}><option value="未指定">未指定</option><option value="中考">中考</option><option value="高考">高考</option><option value="其他考试">其他考试</option><option value="日常学习">日常学习</option></select></div></div><p className="field-helper">用于明确取象背景，可修改；不是古籍统一的代问公式，也不预测实际分数。</p></fieldset>}
        <fieldset className="method-fieldset">
          <legend>选择起卦方式</legend>
          <div className="method-options">
            {METHODS.map(({ id, label, icon: Icon }) => <button className={`method-option${draft.method === id ? ' selected' : ''}`} key={id} type="button" aria-pressed={draft.method === id} onClick={() => update('method', id)}><Icon size={17} /><span>{label}</span></button>)}
          </div>
        </fieldset>
        {draft.method === 'number' && <>
          <div className="number-fields">
            <div className="form-field"><label htmlFor="upper-number">第一个数 <span className="optional">上卦</span></label><input id="upper-number" inputMode="numeric" type="text" value={draft.upperNumber} placeholder="例如 6" onChange={(event) => update('upperNumber', event.target.value)} onBlur={() => onBlur('upperNumber')} aria-invalid={Boolean(errors.upperNumber)} aria-describedby={errors.upperNumber ? 'upper-number-error' : undefined} />{errors.upperNumber && <p className="field-error" id="upper-number-error">{errors.upperNumber}</p>}</div>
            <div className="form-field"><label htmlFor="lower-number">第二个数 <span className="optional">下卦</span></label><input id="lower-number" inputMode="numeric" type="text" value={draft.lowerNumber} placeholder="例如 8" onChange={(event) => update('lowerNumber', event.target.value)} onBlur={() => onBlur('lowerNumber')} aria-invalid={Boolean(errors.lowerNumber)} aria-describedby={errors.lowerNumber ? 'lower-number-error' : undefined} />{errors.lowerNumber && <p className="field-error" id="lower-number-error">{errors.lowerNumber}</p>}</div>
          </div>
          <p className="field-helper method-help">前数为上卦，后数为下卦，两数加时数取动爻。<button type="button" className="text-button" onClick={onGuide}>查看报数约定</button></p>
        </>}
        {draft.method === 'object' && <>
          <div className="form-field"><label htmlFor="object-number">所见之物的数量</label><input id="object-number" inputMode="numeric" type="text" value={draft.objectNumber} placeholder="例如 3" onChange={(event) => update('objectNumber', event.target.value)} onBlur={() => onBlur('objectNumber')} aria-invalid={Boolean(errors.objectNumber)} aria-describedby={errors.objectNumber ? 'object-number-error' : 'object-number-help'} />{errors.objectNumber ? <p className="field-error" id="object-number-error">{errors.objectNumber}</p> : <p className="field-helper" id="object-number-help">物数为上卦，时数为下卦，物数加时数取动爻。</p>}</div>
        </>}
        <div className="form-field time-field">
          <label htmlFor="cast-time">{draft.options.solarTime === 'trueSolar' ? '起卦时间（北京时间）' : draft.method === 'time' ? '起卦时间（北京时间）' : '起卦时间（用于时数与月令）'}</label>
          <div className="time-input-row"><input id="cast-time" type="datetime-local" min="1901-01-01T00:00" max="2099-12-31T23:59" value={draft.datetime} onChange={(event) => update('datetime', event.target.value)} onBlur={() => onBlur('datetime')} aria-invalid={Boolean(errors.datetime)} aria-describedby={errors.datetime ? 'cast-time-error' : 'cast-time-help'} /><button type="button" className="now-button" onClick={() => update('datetime', beijingNowInput())}><RotateCcw size={14} />此刻</button></div>
          {errors.datetime ? <p className="field-error" id="cast-time-error">{errors.datetime}</p> : <p className="field-helper" id="cast-time-help">{draft.method === 'time' ? '公历输入，按农历年月日与时辰起卦。' : '北京时间 UTC+8，可手动选择历史时间。'}</p>}
        </div>
        {calendarPreview && <div className="calendar-preview" aria-live="polite"><Sun size={17} /><div><strong>{calendarPreview.lunarLabel}</strong><span>{calendarPreview.yearBranch}年 {calendarPreview.yearNumber} · 月 {calendarPreview.monthNumber} · 日 {calendarPreview.dayNumber} · {calendarPreview.timeBranch}时 {calendarPreview.timeNumber}</span></div></div>}
        <details className="rules-details">
          <summary><span><Info size={16} />历法与日界</span><span className="rules-summary-value">{changedRules ? `${changedRules} 项已调整` : '本版默认'}<ChevronDown size={15} /></span></summary>
          <div className="rules-controls">
            <div className="form-field compact-field"><label htmlFor="day-boundary">日界约定</label><select id="day-boundary" value={draft.options.dayBoundary} onChange={(event) => updateRule('dayBoundary', event.target.value as RuleSettings['dayBoundary'])}><option value="zi">23:00 起换日（子时）</option><option value="midnight">00:00 起换日（自然日）</option></select><p className="field-helper">子时换日是本版默认约定，原文未展开。</p></div>
            <div className="form-field compact-field"><label htmlFor="leap-month">闰月计数</label><select id="leap-month" value={draft.options.leapMonth} onChange={(event) => updateRule('leapMonth', event.target.value as RuleSettings['leapMonth'])}><option value="same">闰月按本月数</option><option value="next">闰月加一（自定义）</option></select></div>
            <div className="form-field compact-field"><label htmlFor="month-basis">旺衰的月令口径</label><select id="month-basis" value={draft.options.monthBasis} onChange={(event) => updateRule('monthBasis', event.target.value as RuleSettings['monthBasis'])}><option value="lunar">按农历月（本版默认）</option><option value="solar">按节气月（常用约定）</option></select></div>
            <div className="form-field compact-field"><label htmlFor="solar-time">时间换算</label><select id="solar-time" value={draft.options.solarTime} onChange={(event) => updateRule('solarTime', event.target.value as RuleSettings['solarTime'])}><option value="beijing">北京时间 UTC+8</option><option value="trueSolar">近似真太阳时</option></select></div>
            {draft.options.solarTime === 'trueSolar' && <div className="form-field compact-field"><label htmlFor="longitude">当地经度 <span className="optional">东经为正</span></label><input id="longitude" type="number" min="-180" max="180" step="0.01" value={Number.isNaN(draft.options.longitude) ? '' : draft.options.longitude} onChange={(event) => updateRule('longitude', event.target.value === '' ? NaN : Number(event.target.value))} onBlur={() => onBlur('longitude')} aria-invalid={Boolean(errors.longitude)} aria-describedby={errors.longitude ? 'longitude-error' : 'longitude-help'} />{errors.longitude ? <p className="field-error" id="longitude-error">{errors.longitude}</p> : <p className="field-helper" id="longitude-help">采用经度校正与近似均时差，不自动读取位置。</p>}</div>}
            <button type="button" className="text-button reset-rules" onClick={() => update('options', { ...DEFAULT_RULES })}>恢复默认规则</button>
          </div>
        </details>
        {Object.values(errors).some(Boolean) && <p className="form-error-summary" role="alert">还有信息需要检查，请按提示修改后起卦。</p>}
        <button className="button button-primary cast-submit" type="submit" disabled={casting}>{casting ? <><span className="spinner" />正在排盘</> : <><span>起一卦</span><ArrowRight size={19} /></>}</button>
        <p className="privacy-caption"><LockKeyhole size={13} />本地计算，不上传你的问题</p>
      </form>
      <p className="draft-status">{savedDraft ? '草稿已保存在此设备' : '草稿仅留在当前页面'}</p>
    </section>
  )
}

export function EmptyResult({ onExample }: { onExample: () => void }) {
  return (
    <section className="result-panel panel empty-result" aria-label="尚未起卦">
      <div className="empty-heading"><span className="status-dot" />等待一问</div>
      <div className="empty-symbol" aria-hidden="true"><span className="empty-orbit" /><span className="empty-orbit orbit-inner" /><span className="empty-glyph">卦</span></div>
      <h2>卦象，会在这里显现。</h2>
      <p>写下你的问题，选择一种起卦方式。<br />你可以看到卦象如何得出，而不只是一句结论。</p>
      <div className="eight-trigrams" aria-label="先天八卦">{TRIGRAM_LABELS.map(({ name, trigram }) => <div key={name}><span>{trigram}</span><small>{name}</small></div>)}</div>
      <button type="button" className="button button-secondary example-button" onClick={onExample}>查看「观梅占」算例<ArrowRight size={15} /></button>
      <span className="empty-note">示例只用于核对古法，不代表你的问题。</span>
    </section>
  )
}

const TRIGRAM_LABELS = [{ name: '乾', trigram: '☰' }, { name: '兑', trigram: '☱' }, { name: '离', trigram: '☲' }, { name: '震', trigram: '☳' }, { name: '巽', trigram: '☴' }, { name: '坎', trigram: '☵' }, { name: '艮', trigram: '☶' }, { name: '坤', trigram: '☷' }]
