import { useId } from 'react'
import { ArrowUpRight, BookOpen, ChevronDown, Compass, Info, ShieldCheck } from 'lucide-react'
import type { ExamReadingFactor, ExamReadingProps, ExamReadingResult } from '../lib/exam-reading-types'
import './exam-reading.css'

const OMITTED_CLAIM = '此条含成绩或录取预测表述，已省略。请以正式信息和实际准备为准。'

// 只限制参考外链的目的地；白名单本身不证明引文真实或解读准确。
const APPROVED_SOURCES: readonly { label: string; url: string }[] = [
  { label: '《梅花易数》卷一原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%B8%80' },
  { label: '《梅花易数》卷二原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%BA%8C' },
  { label: '《周易》经传原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E5%91%A8%E6%98%93' },
  { label: '《周易·蹇卦》原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E5%91%A8%E6%98%93/%E8%B9%87' },
  { label: '六十四卦离线白话经文数据（HarmonicOdyssey/zhouyi · MIT）', url: 'https://github.com/HarmonicOdyssey/zhouyi' },
]

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 展示层再设一道边界：不把上游误传的成绩或概率预测直接呈现。 */
function hasUnsupportedClaim(text: string): boolean {
  if (/\d+(?:\.\d+)?\s*[%％]|\d+(?:\.\d+)?\s*分(?!钟)/.test(text)) return true
  if (/(?:分数|成绩|得分|估分)(?:为|是|约|达|在)?\s*(?:\d+(?:\.\d+)?|[零一二三四五六七八九十百]+)/.test(text)) return true
  if (/(?:概率|准确率|命中率)(?:为|是|约|达)?\s*(?:百分之[零一二三四五六七八九十百\d]+|[零一二三四五六七八九十百\d]+)/.test(text)) return true
  if (/(?:录取|考上|上线)(?:的)?(?:概率|可能性)\s*(?:很|极|非常)?(?:高|大)/.test(text)) return true

  const guarantees = /(?:保证|确保|必定|一定)(?:能够|可以|会|将)?(?:被)?(?:录取|考上|上线|通过考试)|(?:百分百|百分之百)(?:被)?(?:录取|考上|上线)/g
  for (const match of text.matchAll(guarantees)) {
    const before = text.slice(Math.max(0, match.index! - 12), match.index)
    // 保留“不保证录取”“不宣称百分百”等明确的边界说明。
    if (!/(?:不|非|无|未|不能|不会|不可|绝不|切莫|切勿|绝非|并不|不代表|不是|不作|不提供|避免)[^，。；\n]{0,6}$/.test(before)) return true
  }
  return false
}

function readableText(value: unknown): string {
  const text = cleanText(value)
  if (!text) return ''
  return (text.match(/[^。！？；\n]+[。！？；\n]*/g) || [text])
    .map((sentence) => hasUnsupportedClaim(sentence) ? OMITTED_CLAIM : sentence)
    .join('').trim()
}

function readableList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(readableText).filter(Boolean) : []
}

function readableFactors(value: unknown): ExamReadingFactor[] {
  if (!Array.isArray(value)) return []
  return value.filter((factor): factor is ExamReadingFactor => {
    if (!factor || typeof factor !== 'object') return false
    return Boolean(readableText(factor.label) || readableText(factor.value) || readableText(factor.explanation))
  })
}

function splitScripture(text: string, label: string): { original: string; white: string } {
  const divider = text.match(/(?:｜|\|)\s*离线白话(?:爻辞|卦辞)?\s*[:：]\s*/)
  if (!divider || divider.index === undefined) {
    const originalOnly = /(?:原文|原句)/.test(label) && !/白话/.test(label)
    return originalOnly ? { original: text, white: '' } : { original: '', white: text }
  }
  return { original: text.slice(0, divider.index).trim(), white: text.slice(divider.index + divider[0].length).trim() }
}

function splitHexagramJudgment(text: string): { movingText: string; judgment: string } {
  const match = text.match(/（本卦白话卦辞：([\s\S]*)）\s*$/)
  if (!match || match.index === undefined) return { movingText: text, judgment: '' }
  const movingText = text.slice(0, match.index).trim()
  return movingText ? { movingText, judgment: match[1].trim() } : { movingText: text, judgment: '' }
}

function factorLabel(factor: ExamReadingFactor): string {
  const label = readableText(factor.label)
  return factor.basis === 'classical' ? label.replace(/（(?:过程|变化)参考）/g, '').trim() : label
}

function factorPhaseNote(factor: ExamReadingFactor): string {
  if (factor.basis !== 'classical') return ''
  const label = cleanText(factor.label)
  if (/^互卦结构/.test(label)) return '过程阶段与考试的对应为本版约定。'
  if (/^变卦结构/.test(label)) return '变化阶段与考试的对应为本版约定。'
  return ''
}

function readableSources(value: unknown): { label: string; url: string }[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((source) => {
    if (!source || typeof source !== 'object') return []
    const rawUrl = cleanText(source.url)
    if (!rawUrl) return []
    try {
      const url = new URL(rawUrl)
      const approved = APPROVED_SOURCES.find((item) => item.url === url.href)
      if (url.protocol !== 'https:' || url.username || url.password || !approved) return []
      return [{ label: approved.label, url: approved.url }]
    } catch {
      return []
    }
  })
}

/** 独立结果区：只读取固定 ExamReadingProps，不计算、不联网、不调用 AI。 */
export function ExamReading({ reading, onShowRules }: ExamReadingProps) {
  const id = useId()
  const data: Partial<ExamReadingResult> = reading && typeof reading === 'object' ? reading : {}
  const scripture = data.scripture && typeof data.scripture === 'object' ? data.scripture : undefined
  const headline = readableText(data.headline)
  const summary = readableText(data.summary)
  const scriptureLabel = readableText(scripture?.label)
  const scriptureText = readableText(scripture?.text)
  const { original: originalScripture, white: whiteScripture } = splitScripture(scriptureText, scriptureLabel)
  const { movingText: movingScripture, judgment: hexagramJudgment } = splitHexagramJudgment(whiteScripture)
  const scriptureTag = originalScripture ? (whiteScripture ? '原句与白话' : '经文原文') : /(?:原文|原句)/.test(scriptureLabel) ? '经文口径见标注' : '白话释义'
  const whiteScriptureLabel = /(?:用九|用六|六爻皆动)/.test(scriptureLabel) ? '离线白话经文' : scriptureText.includes('离线白话卦辞') ? '离线白话卦辞' : '离线白话爻辞'
  const interpretation = readableText(scripture?.interpretation)
  const factors = readableFactors(data.factors)
  const process = readableText(data.process)
  const outcome = readableText(data.outcome)
  const questions = readableList(data.reflectionQuestions)
  const actions = readableList(data.actions)
  const cautions = readableList(data.cautions)
  const conventions = readableList(data.conventions)
  const sources = readableSources(data.sources)
  const showRules = typeof onShowRules === 'function' ? onShowRules : undefined
  const hasContent = Boolean(headline || summary || scriptureLabel || scriptureText || interpretation || factors.length || process || outcome || questions.length || actions.length || cautions.length || conventions.length || sources.length)
  const omittedClaim = [headline, summary, scriptureText, interpretation, process, outcome, ...questions, ...actions, ...cautions, ...conventions, ...factors.flatMap((factor) => [readableText(factor.label), readableText(factor.value), readableText(factor.explanation)])].some((text) => text.includes(OMITTED_CLAIM))
  const complete = Boolean(headline && summary && whiteScripture && interpretation && factors.length && process && outcome && actions.length && conventions.length && sources.length) && !omittedClaim

  return (
    <section className="exam-reading" data-state={!hasContent ? 'empty' : complete ? 'ready' : 'partial'} aria-labelledby={`${id}-title`}>
      <header className="exam-reading__header">
        <div className="exam-reading__kicker">
          <span className="exam-reading__kicker-label"><BookOpen size={17} strokeWidth={1.7} aria-hidden="true" />学业传统象意</span>
          <span className="exam-reading__local-tag">本地解读</span>
        </div>
        <h3 id={`${id}-title`}>{headline || '学业与考试的象意参考'}</h3>
        <p className="exam-reading__summary">{summary || '本次未提供象意断语。可先回看卦象、经文与起卦时采用的规则。'}</p>
        <p className="exam-reading__boundary"><ShieldCheck size={16} strokeWidth={1.7} aria-hidden="true" /><span>传统象意供文化体验与自我反思，不用于判断实际成绩或录取结果。</span></p>
      </header>

      {hasContent ? <>
        <section className="exam-reading__scripture" aria-labelledby={`${id}-scripture`}>
          <div className="exam-reading__section-heading">
            <h4 id={`${id}-scripture`}>动爻辞<span className="exam-reading__text-tag">{scriptureTag}</span></h4>
          </div>
          {scriptureLabel && <p className="exam-reading__scripture-label">{scriptureLabel}</p>}
          {originalScripture && <div className="exam-reading__scripture-original"><h5>经文与象传原句</h5><blockquote>{originalScripture}</blockquote></div>}
          {whiteScripture ? <>{originalScripture && <h5 className="exam-reading__scripture-white-label">{whiteScriptureLabel}</h5>}<blockquote>{movingScripture}</blockquote></> : <p className="exam-reading__empty-text">本次未提供动爻辞，可查看卦象详情中的卦辞与爻辞。</p>}
          {interpretation && <div className="exam-reading__interpretation"><h5>经文与学业象意</h5><p>{interpretation}</p></div>}
          {hexagramJudgment && <details className="exam-reading__hexagram-judgment"><summary><span>查看本卦卦辞</span><ChevronDown size={16} strokeWidth={1.7} aria-hidden="true" /></summary><p>{hexagramJudgment}</p></details>}
          <p className="exam-reading__scripture-note">白话经文为离线释义；经文与象传的原句以另行标注的原文为准。</p>
        </section>

        <section className="exam-reading__section" aria-labelledby={`${id}-factors`}>
          <details className="exam-reading__evidence">
            <summary><h4 id={`${id}-factors`}><span>体用、月令与互变依据</span><span className="exam-reading__count">{factors.length} 项</span><span className="exam-reading__evidence-caption">含古法依据与本版约定</span></h4><ChevronDown size={18} strokeWidth={1.7} aria-hidden="true" /></summary>
            <div className="exam-reading__evidence-content">
              {factors.length > 0 ? <dl className="exam-reading__factor-list">
                {factors.map((factor, index) => {
                  const classical = factor.basis === 'classical'
                  const label = factorLabel(factor)
                  const value = readableText(factor.value)
                  const explanation = readableText(factor.explanation)
                  const phaseNote = factorPhaseNote(factor)
                  const basisLabel = classical ? (/(?:互卦|变卦)结构/.test(cleanText(factor.label)) ? '古法结构' : '古法依据') : '本版约定'
                  return <div className="exam-reading__factor" key={`${label}-${index}`}>
                    <dt className="exam-reading__factor-label"><span>{label || '解读依据'}</span><span className={`exam-reading__basis${classical ? ' exam-reading__basis--classical' : ' exam-reading__basis--convention'}`}>{basisLabel}</span></dt>
                    <dd>{value && <strong>{value}</strong>}{explanation && <details className="exam-reading__factor-explanation"><summary aria-label={`${label || '解读依据'}：依据说明`}><span>依据说明</span><ChevronDown size={15} strokeWidth={1.7} aria-hidden="true" /></summary><p>{explanation}</p></details>}{phaseNote && <p className="exam-reading__phase-note">{phaseNote}</p>}</dd>
                  </div>
                })}
              </dl> : <p className="exam-reading__empty-text">本次未提供体用、月令与互变依据，可结合卦象详情核对。</p>}
            </div>
          </details>
        </section>

        <div className="exam-reading__stages">
          <section className="exam-reading__stage" aria-labelledby={`${id}-process`}>
            <h4 id={`${id}-process`}><Compass size={16} strokeWidth={1.6} aria-hidden="true" />互卦 · 过程象意</h4>
            <p>{process || '本次未提供过程象意，可核对互卦的取法。'}</p>
          </section>
          <section className="exam-reading__stage" aria-labelledby={`${id}-outcome`}>
            <h4 id={`${id}-outcome`}><ArrowUpRight size={16} strokeWidth={1.6} aria-hidden="true" />变卦 · 变化参考</h4>
            <p>{outcome || '本次未提供变化参考，可核对动爻与变卦。'}</p>
          </section>
        </div>

        <section className="exam-reading__actions" aria-labelledby={`${id}-actions`}>
          <details className="exam-reading__action-disclosure">
            <summary><h4 id={`${id}-actions`}>学习与反思建议</h4><ChevronDown size={18} strokeWidth={1.7} aria-hidden="true" /></summary>
            <div className="exam-reading__action-content">
              {actions.length > 0 ? <ol className="exam-reading__action-list">
                {actions.map((action, index) => <li key={index}>{action}</li>)}
              </ol> : <p className="exam-reading__empty-text">本次未提供行动建议，可先核对已知事实，再安排自己能落实的复习。</p>}
              {questions.length > 0 && <div className="exam-reading__questions"><h5>问问自己</h5><ul role="list">{questions.map((question, index) => <li key={index}>{question}</li>)}</ul></div>}
            </div>
          </details>
        </section>

        {cautions.length > 0 && <aside className="exam-reading__cautions" aria-labelledby={`${id}-cautions`}>
          <h4 id={`${id}-cautions`}><Info size={16} strokeWidth={1.7} aria-hidden="true" />解读的边界</h4>
          <ul role="list">{cautions.map((caution, index) => <li key={index}>{caution}</li>)}</ul>
        </aside>}

        <section className="exam-reading__notes" aria-labelledby={`${id}-notes`}>
          <h4 id={`${id}-notes`}>来源与约定</h4>
          <p className="exam-reading__scope-note">古法标签对应传统规则与卦体结构，过程、变化及考试阶段的对应为本版约定，不冒充古籍统一模板；代问他人时，先分清起卦者与所问对象。</p>
          <details className="exam-reading__conventions">
            <summary><span>本版约定{conventions.length > 0 && <span className="exam-reading__count">{conventions.length} 项</span>}</span><ChevronDown size={17} strokeWidth={1.7} aria-hidden="true" /></summary>
            {conventions.length > 0 ? <ul role="list">{conventions.map((convention, index) => <li key={index}>{convention}</li>)}</ul> : <p>本次未提供学业取象的本版约定。</p>}
          </details>
          <div className="exam-reading__sources"><h5>资料来源</h5><p className="exam-reading__source-boundary">来源只作经文与许可参考，不验证考试结果。</p><details className="exam-reading__source-disclosure">
            <summary><span>查看经文与许可资料<span className="exam-reading__count">{sources.length} 项</span></span><ChevronDown size={17} strokeWidth={1.7} aria-hidden="true" /></summary>
            {sources.length > 0 ? <ul role="list">
            {sources.map((source, index) => <li key={`${source.url}-${index}`}><a href={source.url} target="_blank" rel="noopener noreferrer"><span>{source.label}</span><span className="exam-reading__new-window">（在新标签页打开）</span><ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" /></a></li>)}
            </ul> : <p>本次未提供已核实的经文或许可资料链接。</p>}
          </details></div>
        </section>
      </> : <div className="exam-reading__empty"><Info size={18} strokeWidth={1.7} aria-hidden="true" /><p>学业解读内容暂缺。仍可回看卦象、经文与演算过程，逐项核对所用规则。</p></div>}

      {showRules && <div className="exam-reading__rules-action"><button className="exam-reading__rules-button" type="button" onClick={showRules}>查看古法与本版约定<ArrowUpRight size={16} strokeWidth={1.7} aria-hidden="true" /></button></div>}
    </section>
  )
}
