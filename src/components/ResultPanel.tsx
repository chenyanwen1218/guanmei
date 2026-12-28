import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Bookmark, Check, CheckCheck, Clipboard, Info, LockKeyhole, PenLine, RotateCcw, ShieldCheck } from 'lucide-react'
import { displayDateTime } from '../lib/calendar'
import { relationName } from '../lib/interpret'
import { SAFETY_SUPPORT_COPY } from '../lib/copy'
import { resolveExamReading } from '../lib/exam-reading-context'
import { createDirectQuestionReading } from '../lib/question-reading'
import { ExamReading } from './ExamReading'
import { POSITIONS } from '../lib/trigram'
import type { CastRecord } from '../lib/types'
import { HexagramDiagram } from './Hexagram'
import { Tabs } from './ui'

export function ResultPanel({ record, persisted, onSave, onCopy, onNew, onUpdate, onGuide }: {
  record: CastRecord; persisted: boolean; onSave: () => void; onCopy: (record: CastRecord) => void
  onNew: () => void; onUpdate: (id: string, patch: Partial<Pick<CastRecord, 'note' | 'reflection' | 'bookmarked'>>) => void; onGuide: (section?: string) => void
}) {
  const academicReading = useMemo(() => resolveExamReading(record), [record])
  const directReading = useMemo(() => createDirectQuestionReading(record, academicReading), [record, academicReading])
  const [tab, setTab] = useState(academicReading ? 'academic' : 'reading')
  const [note, setNote] = useState(record.note || '')
  const [reflection, setReflection] = useState(record.reflection)
  const [showReadingAfterSafety, setShowReadingAfterSafety] = useState(false)
  useEffect(() => { setTab(academicReading ? 'academic' : 'reading'); setShowReadingAfterSafety(false) }, [record.id])
  useEffect(() => { setNote(record.note || ''); setReflection(record.reflection) }, [record.id, record.note, record.reflection])
  const relation = relationName(record)
  const safety = record.reading.safety
  const pauseReading = Boolean(safety?.priority && !showReadingAfterSafety)
  const savedNote = note === (record.note || '') && reflection === record.reflection
  const methodLabel = { time: '年月日时', number: '两数起卦', object: '物数起卦' }[record.input.method]
  const arithmetic = [record.arithmetic.upper, record.arithmetic.lower, record.arithmetic.moving]

  return (
    <section className="result-panel panel generated-result" id="result-panel" aria-labelledby="result-title" tabIndex={-1}>
      <div className="result-topline"><span className="result-kicker"><ShieldCheck size={15} />{record.id.startsWith('example-') ? '古籍算例' : '你的卦象'}</span><button type="button" className={`bookmark-button${record.bookmarked ? ' bookmarked' : ''}`} aria-pressed={Boolean(record.bookmarked)} onClick={() => onUpdate(record.id, { bookmarked: !record.bookmarked })}><Bookmark size={16} fill={record.bookmarked ? 'currentColor' : 'none'} />{record.bookmarked ? '已收藏' : '收藏'}</button></div>
      <h2 id="result-title" className="result-question">{record.question}</h2>
      <div className="result-meta"><span>{record.category}</span><span>{displayDateTime(record.input.datetime)}</span><span>{methodLabel}</span>{(record.category === '学业' || (record.inquiry && (record.inquiry.subject !== '未说明' || record.inquiry.academicStage !== '未指定'))) && record.inquiry && <span>对象：{record.inquiry.subject} · {record.inquiry.academicStage}</span>}</div>
      {record.migration && <div className="reading-notices"><Info size={16} /><div><p>{record.migration.notice}</p></div></div>}

      {safety && <div className={`safety-notice${safety.priority ? ' safety-notice--urgent' : ''}`} role={safety.priority ? 'alert' : 'note'}><h3>{safety.heading}</h3><p>{safety.text}</p><p><strong>{safety.urgent}</strong></p><p>{safety.readingBoundary}</p></div>}
      {pauseReading && <div className="paused-reading"><p>{SAFETY_SUPPORT_COPY.pauseReading}</p><p>{SAFETY_SUPPORT_COPY.noEmergencyService}</p><button type="button" className="button button-primary" onClick={onNew}>重新填写问题</button><button type="button" className="text-button" onClick={() => setShowReadingAfterSafety(true)}>{safety?.level === 'crisis' ? '我现在安全，仍要查看卦象' : '我已获得现实帮助，仍要查看卦象'}</button></div>}
      {!pauseReading && <section className="direct-answer" aria-labelledby="direct-answer-title">
        <span className="direct-answer-label"><ShieldCheck size={15} />解析结果</span>
        <h3 id="direct-answer-title">{directReading.headline}</h3>
        <p className="direct-answer-text">{directReading.answer}</p>
        {directReading.reasons.length > 0 && <ul className="direct-answer-reasons">{directReading.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
        <div className="direct-answer-actions"><h4>现在可以怎么做</h4><ol>{directReading.actions.map((action) => <li key={action}>{action}</li>)}</ol></div>
        <p className="direct-answer-boundary">{directReading.boundary}</p>
      </section>}
      {!pauseReading && <>
      <div className="hexagram-stage">
        <div className="hexagram-part original-part"><span className="hexagram-role">本卦 · 当下</span><h3>{record.hexagram.fullName}</h3><HexagramDiagram hexagram={record.hexagram} movingLines={record.changingLines} showPositions /><p>第 {record.hexagram.number} 卦 · {POSITIONS[record.movingLine - 1]}动</p></div>
        <ArrowRight className="hexagram-arrow" size={17} aria-hidden="true" />
        <div className="hexagram-part secondary-part"><span className="hexagram-role">互卦 · 过程</span><h3>{record.nuclear.fullName}</h3><HexagramDiagram hexagram={record.nuclear} size="small" /><p>二至五爻取互</p></div>
        <ArrowRight className="hexagram-arrow" size={17} aria-hidden="true" />
        <div className="hexagram-part secondary-part"><span className="hexagram-role">变卦 · 变化</span><h3>{record.changed.fullName}</h3><HexagramDiagram hexagram={record.changed} size="small" /><p>动爻阴阳相换</p></div>
      </div>

      <Tabs items={[...(academicReading ? [{ id: 'academic', label: '考试学业' }] : []), { id: 'reading', label: '卦意解读' }, { id: 'text', label: '卦辞爻辞' }, { id: 'process', label: '演算过程' }]} active={tab} onChange={setTab} label="卦象详情" panelId="result-detail" />
      <div className="result-tab-content" id="result-detail" role="tabpanel" aria-labelledby={`tab-result-detail-${tab}`} tabIndex={0}>
        {tab === 'academic' && academicReading && <ExamReading reading={academicReading} onShowRules={() => onGuide('academic-rules')} />}
        {tab === 'reading' && <>
          <h3 className="reading-title">{record.reading.title}</h3>
          <p>{record.reading.overview}</p>
          <div className="reading-stages"><div><h4>互卦 · 过程参考</h4><p>{record.reading.process}</p></div><div><h4>变卦 · 后续参考</h4><p>{record.reading.change}</p></div></div>
          <div className="reflection-box"><h4>把问题带回生活</h4><p>{record.reading.reflection}</p><ol>{record.reading.actions.map((action) => <li key={action}>{action}</li>)}</ol></div>
        </>}
        {tab === 'text' && <div className="scripture-content">
          <div className="scripture-block"><h3>「{record.hexagram.fullName}」卦辞 <span>白话</span></h3><blockquote>{record.hexagram.text.judgment}</blockquote></div>
          <div className="scripture-block moving-scripture"><h3>动爻 {record.reading.movingText.label} <span>白话</span></h3><blockquote>{record.reading.movingText.text}</blockquote></div>
          <details className="text-details"><summary>查看互卦「{record.nuclear.fullName}」的卦辞</summary><p>{record.nuclear.text.judgment}</p></details>
          <details className="text-details"><summary>查看变卦「{record.changed.fullName}」的卦辞</summary><p>{record.changed.text.judgment}</p></details>
          {record.hexagram.text.yong && record.bodyUseMode === 'all-changing' && <div className="scripture-block"><h3>{record.hexagram.text.yong.label} <span>白话</span></h3><blockquote>{record.hexagram.text.yong.text}</blockquote></div>}
          <p className="source-note">这是离线白话释义，不是逐字古文。经文参考 <a href="https://github.com/HarmonicOdyssey/zhouyi" target="_blank" rel="noreferrer">开源周易经文数据</a>，采用 MIT 许可。</p>
        </div>}
        {tab === 'process' && <div className="process-content">
          <div className="process-calendar"><strong>{record.calendar.lunarLabel}</strong><p>年支{record.calendar.yearBranch}（{record.calendar.yearNumber}） · 月 {record.calendar.monthNumber} · 日 {record.calendar.dayNumber} · {record.calendar.timeBranch}时（{record.calendar.timeNumber}）</p>{record.calendar.solarCorrectionMinutes !== 0 && <p>换算时间：{displayDateTime(record.calendar.effectiveTime)}，校正 {record.calendar.solarCorrectionMinutes.toFixed(1)} 分钟</p>}</div>
          <h3>起卦算式</h3>
          <div className="arithmetic-list">{arithmetic.map((step, index) => {
            const divisor = index === 2 ? 6 : 8
            return <div className="arithmetic-row" key={step.label}><strong>{step.label}</strong><div><span>{step.expression}{step.expression !== String(step.total) && ` = ${step.total}`}</span><small>{step.total} ÷ {divisor} = {Math.floor(step.total / divisor)} 余 {step.remainder} → {step.remainder === 0 ? divisor === 8 ? '整除取坤（8）' : '整除取上爻（6）' : `${step.result}（${step.value}）`}</small></div></div>
          })}</div>
          <h3>六爻如何变化</h3>
          <div className="yao-table-wrap"><table className="yao-table"><thead><tr><th>爻位</th><th>本卦</th><th>变化</th></tr></thead><tbody>{record.hexagram.lines.map((_, index) => 5 - index).map((index) => <tr className={record.movingLine === index + 1 ? 'moving-row' : ''} key={index}><td>{POSITIONS[index]}{record.movingLine === index + 1 && <span className="table-moving">动</span>}</td><td>{record.hexagram.lines[index] ? '阳爻' : '阴爻'}</td><td>{record.movingLine === index + 1 ? `变为${record.changed.lines[index] ? '阳爻' : '阴爻'}` : '不变'}</td></tr>)}</tbody></table></div>
          <h3>解读依据与口径</h3><ul className="convention-list">{record.reading.basis.map((basis) => <li key={basis.title}><strong>{basis.kind} · {basis.title}：</strong>{basis.text}{basis.sourceUrl && <> <a href={basis.sourceUrl} target="_blank" rel="noreferrer">查看原文</a></>}</li>)}</ul>
          <h3>本次采用的规则</h3><ul className="convention-list">{record.conventions.map((convention) => <li key={convention}>{convention}</li>)}</ul><button className="text-button" onClick={() => onGuide('rule-conventions')}>阅读古法说明<ArrowRight size={14} /></button>
        </div>}
      </div>

      <div className="body-use-section">
        <div className="body-use-heading"><h3>体与用</h3>{relation && <span className="relation-badge">{relation}</span>}<span className="local-tag">本地解读</span></div>
        {record.body && record.use ? <>
          <div className="body-use-pair">
            <div className="trigram-card body-card"><span className="trigram-role">体卦 · 主体</span><div><strong>{record.body.name}</strong><span>{record.body.symbol}</span><small>{record.body.element} · {record.body.theme}</small></div></div>
            <div className="trigram-card use-card"><span className="trigram-role">用卦 · 所问之事</span><div><strong>{record.use.name}</strong><span>{record.use.symbol}</span><small>{record.use.element} · {record.use.theme}</small></div></div>
          </div>
          <div className="element-equation"><span>{relation === '比和' ? `${record.body.element}与${record.use.element}同气` : relation === '用生体' ? `${record.use.element}生${record.body.element}` : relation === '体生用' ? `${record.body.element}生${record.use.element}` : relation === '体克用' ? `${record.body.element}克${record.use.element}（体克用）` : `${record.use.element}克${record.body.element}（用克体）`}</span><span className="season-label">{record.calendar.monthBranch}月令 {record.calendar.monthElement}旺 · 体{record.body.element}为{record.reading.bodySeason}</span></div>
          <p className="body-use-explanation">{record.reading.bodyUse}</p>
        </> : <div className="all-changing-notice"><Info size={19} /><p>当前记录缺少明确的体用信息。先天起卦的余六表示上爻单独动，不是六爻皆动；请核对记录版本与起卦规则。</p></div>}
      </div>

      {record.reading.notices.length > 0 && <div className="reading-notices"><Info size={16} /><div>{record.reading.notices.map((notice) => <p key={notice}>{notice}</p>)}</div></div>}
      <div className="result-actions"><button className="button button-secondary" type="button" onClick={onSave} disabled={persisted} title={persisted ? '已自动保存到此设备' : '重新尝试保存到此设备'}>{persisted ? <CheckCheck size={16} /> : <Bookmark size={16} />}{persisted ? '已存卦记' : '保存卦记'}</button><button className="button button-secondary" type="button" onClick={() => onCopy(record)}><Clipboard size={16} />复制卦记</button><button className="text-button new-cast-button" type="button" onClick={onNew}><RotateCcw size={15} />重新起卦</button></div>
      <details className="reflection-editor"><summary><span><PenLine size={16} />留一条复盘</span><span className="optional">{record.note ? '已有记录' : '可选'}</span></summary><div><p className="field-helper">写下事后的观察，让这一卦不只停留在当时。</p><label htmlFor="reflection-note">我的想法</label><textarea id="reflection-note" rows={3} maxLength={1000} value={note} placeholder="后来发生了什么？我的判断有什么变化？" onChange={(event) => setNote(event.target.value)} /><fieldset className="reflection-choice"><legend>这次解读对我</legend>{(['有帮助', '待观察', '不适用'] as const).map((choice) => <button className={`choice-chip${reflection === choice ? ' selected' : ''}`} key={choice} type="button" aria-pressed={reflection === choice} onClick={() => setReflection(choice)}>{reflection === choice && <Check size={13} />}{choice}</button>)}</fieldset><button className="button button-secondary save-reflection" type="button" disabled={savedNote} onClick={() => onUpdate(record.id, { note: note.trim(), reflection })}>{savedNote ? (persisted ? '复盘已保存' : '复盘已记录') : '保存复盘'}</button><span className="privacy-caption"><LockKeyhole size={12} />只保存于此设备</span></div></details>
      </>}
      <p className="result-disclaimer">卦象仅供传统文化体验与自我反思，不替代医疗、法律、投资等专业意见。</p>
    </section>
  )
}
