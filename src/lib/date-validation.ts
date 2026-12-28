/** 校验实际存在的 ISO 时间戳，避免 Date.parse 把不存在的日期顺延。 */
export function isValidCreatedAt(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(value)
  if (!match) return false
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number)
  if (year < 1000 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return false
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second, Number((match[7] || '').padEnd(3, '0'))))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date.getUTCHours() !== hour || date.getUTCMinutes() !== minute || date.getUTCSeconds() !== second) return false
  if (match[8] !== 'Z') {
    const [offsetHour, offsetMinute] = match[8].slice(1).split(':').map(Number)
    if (offsetHour > 23 || offsetMinute > 59) return false
  }
  return Number.isFinite(Date.parse(value))
}
