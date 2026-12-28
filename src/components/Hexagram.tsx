import { useId } from 'react'
import { POSITIONS } from '../lib/trigram'
import type { Hexagram, Trigram, Yao } from '../lib/types'
import './hexagram.css'

export interface HexagramDiagramProps {
  hexagram: Hexagram
  movingLines?: number[]
  size?: 'large' | 'small'
  showPositions?: boolean
}

type YaoGlyphProps = {
  line: Yao
  position: string
  moving?: boolean
}

function isYao(value: unknown): value is Yao {
  return value === 0 || value === 1
}

function hasValidLines(lines: readonly Yao[] | undefined, count: number): lines is readonly Yao[] {
  return Array.isArray(lines) && lines.length === count && lines.every(isYao)
}

function YaoGlyph({ line, position, moving = false }: YaoGlyphProps) {
  const yang = line === 1
  const description = `${position}，${yang ? '阳爻' : '阴爻'}${moving ? '，动爻（阴阳相换）' : ''}`

  return (
    <svg
      className={`yao-line gm-line ${yang ? 'yao-yang gm-line--yang' : 'yao-yin gm-line--yin'}`}
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      data-polarity={yang ? 'yang' : 'yin'}
      data-moving={moving ? 'true' : 'false'}
    >
      <title>{description}</title>
      {yang ? (
        <rect className="gm-yao-bar" x="0" y="1" width="100" height="6" rx="0.7" />
      ) : (
        <>
          <rect className="gm-yao-bar" x="0" y="1" width="43" height="6" rx="0.7" />
          <rect className="gm-yao-bar" x="57" y="1" width="43" height="6" rx="0.7" />
        </>
      )}
    </svg>
  )
}

function MovingLabel() {
  return (
    <span className="moving-label gm-moving-label" title="动爻，阴阳相换">
      <svg className="gm-moving-icon" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
        <path d="M2 4h8M8 2l2 2-2 2M10 8H2m2-2L2 8l2 2" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>动</span>
    </span>
  )
}

function UnavailableDiagram({ className }: { className: string }) {
  return (
    <div
      className={`${className} gm-unavailable`}
      role="img"
      aria-label="卦象数据不完整，无法显示阴阳爻。请重新起卦或检查卦记。"
      data-state="invalid"
    >
      <span className="gm-unavailable-title">卦象数据不完整</span>
      <span className="gm-unavailable-help">请重新起卦或检查卦记。</span>
    </div>
  )
}

export function HexagramDiagram({ hexagram, movingLines = [], size = 'large', showPositions = false }: HexagramDiagramProps) {
  const descriptionId = useId()
  const hasLines = hasValidLines(hexagram?.lines, 6)

  if (!hasLines) {
    return <UnavailableDiagram className={`hexagram-diagram diagram-${size} gm-diagram gm-diagram--${size}`} />
  }

  // 数组以初爻起算，图示与上、下的阅读顺序相反。无效爻位不生成假标记。
  const orderedLines = [5, 4, 3, 2, 1, 0] as const
  const validMovingLines = Array.isArray(movingLines)
    ? [...new Set(movingLines.filter((line) => Number.isInteger(line) && line >= 1 && line <= 6))].sort((a, b) => a - b)
    : []
  const movingSet = new Set(validMovingLines)
  const hasMoving = validMovingLines.length > 0
  const lineDescription = orderedLines.map((index) => (
    `${POSITIONS[index]}${hexagram.lines[index] === 1 ? '阳爻' : '阴爻'}${movingSet.has(index + 1) ? '（动爻，阴阳相换）' : ''}`
  )).join('、')
  const movingDescription = hasMoving
    ? `动爻为${validMovingLines.map((line) => POSITIONS[line - 1]).join('、')}。${hasMoving && validMovingLines.length === 6 ? '六爻皆动。' : ''}`
    : '本图未标注动爻。'
  const description = `由上至下依次为：${lineDescription}。${movingDescription}`
  const label = hexagram.fullName?.trim() ? `${hexagram.fullName.trim()}，六爻图示` : '六爻图示'

  return (
    <div
      className={`hexagram-diagram diagram-${size} gm-diagram gm-diagram--${size}${showPositions ? ' gm-diagram--labeled' : ''}${hasMoving ? ' gm-diagram--has-moving' : ''}`}
      role="img"
      aria-label={`${label}。${description}`}
      aria-describedby={descriptionId}
      data-size={size}
      data-moving-count={validMovingLines.length}
      data-reading-order="top-to-bottom"
    >
      <div className="gm-yao-list" aria-hidden="true">
        {orderedLines.map((index) => {
          const moving = movingSet.has(index + 1)
          return (
            <div
              className={`yao-row gm-yao-row${moving ? ' yao-moving gm-yao-moving' : ''}`}
              key={index}
              data-position={index + 1}
              data-polarity={hexagram.lines[index] === 1 ? 'yang' : 'yin'}
              data-moving={moving ? 'true' : 'false'}
            >
              {showPositions ? (
                <span className="yao-position gm-position" title={POSITIONS[index]}>
                  <span className="gm-position-full">{POSITIONS[index]}</span>
                  <span className="gm-position-short">{POSITIONS[index].slice(0, 1)}</span>
                </span>
              ) : hasMoving ? <span className="gm-position-spacer" /> : null}
              <YaoGlyph line={hexagram.lines[index]} position={POSITIONS[index]} moving={moving} />
              {hasMoving ? moving ? <MovingLabel /> : <span className="gm-moving-spacer" /> : null}
            </div>
          )
        })}
      </div>
      <span className="gm-sr-only" id={descriptionId}>爻位从上爻到初爻排列，初爻在最下方。</span>
    </div>
  )
}

export function TrigramDiagram({ trigram }: { trigram: Trigram }) {
  const hasLines = hasValidLines(trigram?.lines, 3)

  if (!hasLines) {
    return <UnavailableDiagram className="trigram-diagram gm-trigram" />
  }

  const orderedLines = [2, 1, 0] as const
  const positionNames = ['初爻', '中爻', '上爻'] as const
  const name = trigram.name?.trim() ? `${trigram.name.trim()}卦` : '三爻卦象'
  const description = `${name}，由上至下依次为：${orderedLines.map((index) => `${positionNames[index]}${trigram.lines[index] === 1 ? '阳爻' : '阴爻'}`).join('、')}。`

  return (
    <div className="trigram-diagram gm-trigram" role="img" aria-label={description} data-reading-order="top-to-bottom">
      {orderedLines.map((index) => (
        <YaoGlyph key={index} line={trigram.lines[index]} position={positionNames[index]} />
      ))}
    </div>
  )
}

export function BrandMark() {
  // 现有宋体的“观”字轮廓绘制为朱印，不产生重复的品牌可见文字，也不冒充实际卦象。
  return (
    <span className="brand-mark gm-brand" aria-hidden="true">
      <svg className="gm-brand-glyph" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M12.48 7.46 Q11.59 12.71 10.48 16.06 Q12.82 19.63 13.15 20.91 Q13.49 22.19 13.49 22.53 Q13.49 23.31 13.15 23.81 Q12.82 24.31 12.71 24.31 Q12.37 24.31 11.70 22.19 Q10.92 19.63 9.70 17.39 Q7.58 22.53 3.22 26.66 L3.00 26.21 Q6.91 21.41 8.80 16.17 Q7.69 14.16 4.67 10.25 L5.01 10.03 Q7.80 12.82 9.36 14.72 Q10.14 12.48 10.92 7.02 L7.24 7.02 Q5.79 7.02 4.56 7.35 L3.56 6.35 L10.81 6.35 L11.93 5.23 L13.38 6.68 L12.48 7.46 Z M26.32 5.68 Q26.32 14.16 26.43 17.28 L24.87 18.06 L24.87 5.23 L16.17 5.23 L16.17 17.39 L14.61 18.40 Q14.72 15.16 14.72 11.26 Q14.72 7.35 14.61 3.67 L16.28 4.56 L24.65 4.56 L25.76 3.45 L27.33 5.01 L26.32 5.68 Z M8.69 28.11 Q11.93 26.99 14.27 25.26 Q16.61 23.53 17.73 20.91 Q18.85 18.29 19.07 14.05 Q19.29 9.81 19.29 7.46 L21.86 8.91 L20.85 9.70 Q20.74 16.61 19.68 19.91 Q18.62 23.20 16.28 25.15 Q13.94 27.10 8.80 28.55 L8.69 28.11 Z M22.75 27.55 Q20.85 27.55 20.85 25.32 L20.85 19.74 Q20.85 18.06 20.74 16.39 L23.09 17.62 L22.30 18.40 L22.30 25.09 Q22.30 26.21 23.53 26.21 L25.54 26.21 Q26.55 26.21 26.77 24.98 Q26.99 23.76 27.10 20.74 L27.66 20.74 Q27.66 23.53 27.94 24.59 Q28.22 25.65 29.00 25.88 Q28.22 27.55 26.55 27.55 L22.75 27.55 Z" />
      </svg>
    </span>
  )
}
