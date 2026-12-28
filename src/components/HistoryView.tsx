import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Bookmark, BookOpen, Download, FileUp, FolderHeart, Search, Trash2, X } from 'lucide-react'
import { HexagramDiagram } from './Hexagram'
import { summarizeRecords } from '../lib/insights'
import type { CastRecord, Category } from '../lib/types'

const CATEGORIES: (Category | '全部')[] = ['全部', '日常', '工作', '关系', '选择', '学业']

export function HistoryView({ records, warning, onOpen, onDelete, onCast, onExport, onImport, onClear, onBackup, onReset }: {
  records: CastRecord[]; warning: string | null; onOpen: (record: CastRecord) => void; onDelete: (record: CastRecord) => void
  onCast: () => void; onExport: () => void; onImport: (file: File) => void; onClear: () => void
  onBackup: () => void; onReset: () => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | '全部'>('全部')
  const [sort, setSort] = useState('newest')
  const [onlyBookmarks, setOnlyBookmarks] = useState(false)
  const [visibleCount, setVisibleCount] = useState(20)
  const inputRef = useRef<HTMLInputElement>(null)
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return records.filter((record) => (category === '全部' || record.category === category)
      && (!onlyBookmarks || record.bookmarked)
      && (!term || [record.question, record.hexagram.fullName, record.nuclear.fullName, record.changed.fullName, record.note || ''].some((text) => text.toLocaleLowerCase().includes(term))))
      .sort((a, b) => sort === 'newest' ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt))
  }, [records, query, category, sort, onlyBookmarks])
  const insights = useMemo(() => summarizeRecords(records), [records])
  const visible = filtered.slice(0, visibleCount)
  useEffect(() => { setVisibleCount(20) }, [query, category, sort, onlyBookmarks])
  return (
    <section className="history-view view-enter" aria-labelledby="history-title">
      <div className="page-title-row"><div><h1 id="history-title" tabIndex={-1}>我的卦记</h1><p>给每次提问留个记录，也给回看留一个位置。</p></div><div className="history-toolbar"><button type="button" className="button button-secondary" onClick={() => inputRef.current?.click()}><FileUp size={16} />导入卦记</button><button type="button" className="button button-secondary" onClick={onExport} disabled={!records.length}><Download size={16} />导出卦记</button><input ref={inputRef} type="file" accept=".json,application/json" className="sr-only" aria-label="选择要导入的观梅卦记文件" onChange={(event) => { const file = event.target.files?.[0]; if (file) onImport(file); event.target.value = '' }} /></div></div>
      {warning && <div className="storage-warning" role="alert"><p>{warning}</p><div><button type="button" className="text-button" onClick={onBackup}>备份原始存储</button><button type="button" className="text-button danger-text" onClick={onReset}>确认后重置存储</button></div></div>}
      {records.length > 0 && <section className="history-insights panel" aria-label="本地卦记摘要"><dl><div><dt>本地卦记</dt><dd>{insights.totalRecords}</dd></div><div><dt>已有复盘</dt><dd>{insights.reviewedCount}</dd></div><div><dt>已收藏</dt><dd>{insights.bookmarkedCount}</dd></div></dl>{insights.unreviewedCount > 0 && <p>{insights.reminders.find((reminder) => reminder.kind === 'unreviewed')?.text}</p>}<p>{insights.notice}</p></section>}
      {records.length ? <>
        <div className="history-controls panel"><div className="history-search"><Search size={18} /><label htmlFor="history-search" className="sr-only">搜索卦记</label><input id="history-search" type="search" value={query} placeholder="搜索问题、卦名或复盘笔记" onChange={(event) => setQuery(event.target.value)} />{query && <button className="icon-button" type="button" onClick={() => setQuery('')} aria-label="清空搜索"><X size={16} /></button>}</div><label className="sort-label"><span>排序</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">最近起卦</option><option value="oldest">最早起卦</option></select></label></div>
        <div className="history-filter-row"><div className="category-options">{CATEGORIES.map((item) => <button type="button" className={`choice-chip${category === item ? ' selected' : ''}`} aria-pressed={category === item} key={item} onClick={() => setCategory(item)}>{item}</button>)}</div><button className={`bookmark-filter${onlyBookmarks ? ' selected' : ''}`} type="button" aria-pressed={onlyBookmarks} onClick={() => setOnlyBookmarks(!onlyBookmarks)}><Bookmark size={15} />只看收藏</button></div>
        <div className="history-count-row"><span role="status" aria-live="polite">共 {records.length} 条{filtered.length !== records.length ? ` · 找到 ${filtered.length} 条` : ''}</span><button className="text-button danger-text" type="button" onClick={onClear}><Trash2 size={14} />清空卦记</button></div>
        {filtered.length ? <div className="history-list">{visible.map((record) => <article className="history-row" key={record.id}><div className="history-mini-hex"><HexagramDiagram hexagram={record.hexagram} size="small" /></div><div className="history-record-content"><div className="history-record-meta"><span>{record.category}</span><time dateTime={record.createdAt}>{new Date(record.createdAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>{record.bookmarked && <span className="bookmark-label"><Bookmark size={12} />已收藏</span>}</div><button className="history-open" type="button" onClick={() => onOpen(record)}><h2>{record.question}</h2><p>{record.hexagram.symbol} {record.hexagram.fullName}<ArrowRight size={13} />{record.changed.fullName}<span> · {record.reading.relation || '六爻皆动'}</span></p>{record.note && <p className="history-note"><BookOpen size={13} />{record.note.slice(0, 100)}{record.note.length > 100 ? '…' : ''}</p>}</button></div><div className="history-row-actions"><button type="button" className="icon-button delete-button" aria-label={`删除卦记：${record.question}`} onClick={() => onDelete(record)}><Trash2 size={16} /></button><button type="button" className="history-view-button" aria-label={`查看卦记：${record.question}`} onClick={() => onOpen(record)}>查看<ArrowRight size={15} /></button></div></article>)}</div> : <div className="filtered-empty panel"><Search size={28} /><h2>没有匹配的卦记</h2><p>换一个关键词，或清除筛选条件再看看。</p><button type="button" className="button button-secondary" onClick={() => { setQuery(''); setCategory('全部'); setOnlyBookmarks(false) }}>清除筛选</button></div>}
        {filtered.length > visibleCount && <div className="history-load-more"><p>已显示 {visible.length} 条，共 {filtered.length} 条匹配记录。</p><button type="button" className="button button-secondary" onClick={() => setVisibleCount((count) => count + 20)}>再显示 20 条</button></div>}
        <p className="history-privacy">导入会合并不同记录，相同编号保留本地版本。卦记只保存在此浏览器，建议定期导出备份。</p>
      </> : <div className="history-empty panel"><span className="empty-history-icon"><FolderHeart size={36} strokeWidth={1.4} /></span><h2>还没有卦记</h2><p>起一卦后，结果会自动留在这里。<br />你也可以写下事后的观察，慢慢积累自己的记录。</p><button className="button button-primary" type="button" onClick={onCast}>去起第一卦<ArrowRight size={16} /></button></div>}
    </section>
  )
}
