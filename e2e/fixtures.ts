import { createCast } from '../src/lib/meihua'
import { DEFAULT_RULES } from '../src/lib/types'
import type { CastRecord, Category } from '../src/lib/types'

export function sampleRecord(id: string, question: string, category: Category = '日常', bookmarked = false): CastRecord {
  return {
    ...createCast(
      { method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES, dayBoundary: 'midnight' } },
      { id, question, category, createdAt: id.endsWith('2') ? '2025-01-16T09:00:00.000Z' : '2025-01-16T08:00:00.000Z' },
    ),
    bookmarked,
  }
}

export const fixtureRecords = () => [
  { ...sampleRecord('history-1', '换工作前，我该确认什么？', '工作', true), note: '先核实岗位和团队情况。', reflection: '有帮助' as const },
  sampleRecord('history-2', '最近的关系，需要怎样沟通？', '关系'),
]
