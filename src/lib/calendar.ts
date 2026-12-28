import { Solar } from 'lunar-javascript'
import { BRANCHES, branchNumber, monthElement } from './trigram'
import type { CastCalendar, RuleSettings } from './types'

const pad = (value: number) => String(value).padStart(2, '0')

export function beijingNowInput(now = new Date()): string {
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16)
}

export function parseCivilTime(value: string) {
  if (typeof value !== 'string' || value.trim() !== value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) {
    throw new RangeError('请填写完整的起卦日期与时间。')
  }
  const [date, clock] = value.split('T')
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute, second = 0] = clock.split(':').map(Number)
  if (year < 1901 || year > 2099) throw new RangeError('本版历法核对范围为 1901 至 2099 年，请修改年份。')
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) {
    throw new RangeError('这个日期或时间不存在，请检查后重新填写。')
  }
  return { year, month, day, hour, minute, second, utc: check.getTime() - 8 * 60 * 60 * 1000 }
}

// 常用均时差近似公式，单位为分钟。用于明确标注的真太阳时选项。
export function equationOfTimeMinutes(year: number, month: number, day: number): number {
  const dayOfYear = Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000)
  const b = 2 * Math.PI * (dayOfYear - 81) / 364
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)
}

function validateRules(options: RuleSettings): void {
  if (!['zi', 'midnight'].includes(options.dayBoundary)) throw new RangeError('请选择日界规则。')
  if (!['same', 'next'].includes(options.leapMonth)) throw new RangeError('请选择闰月规则。')
  if (!['lunar', 'solar'].includes(options.monthBasis)) throw new RangeError('请选择月令规则。')
  if (!['beijing', 'trueSolar'].includes(options.solarTime)) throw new RangeError('请选择时间换算方式。')
  if (!Number.isFinite(options.longitude) || options.longitude < -180 || options.longitude > 180) {
    throw new RangeError('经度须在 -180 至 180 之间，东经为正、西经为负。')
  }
}

export function getCastCalendar(inputTime: string, options: RuleSettings): CastCalendar {
  validateRules(options)
  const civil = parseCivilTime(inputTime)
  const solarCorrectionMinutes = options.solarTime === 'trueSolar'
    ? (options.longitude - 120) * 4 + equationOfTimeMinutes(civil.year, civil.month, civil.day)
    : 0
  const local = new Date(civil.utc + solarCorrectionMinutes * 60_000 + 8 * 60 * 60 * 1000)
  const localParts = {
    year: local.getUTCFullYear(), month: local.getUTCMonth() + 1, day: local.getUTCDate(),
    hour: local.getUTCHours(), minute: local.getUTCMinutes(), second: local.getUTCSeconds(),
  }
  if (localParts.year < 1901 || localParts.year > 2099) throw new RangeError('换算后的日期超出 1901 至 2099 年，请调整起卦时间。')
  const solar = Solar.fromYmdHms(localParts.year, localParts.month, localParts.day, localParts.hour, localParts.minute, localParts.second)
  const assigned = options.dayBoundary === 'zi' && localParts.hour >= 23 ? solar.next(1) : solar
  const lunar = assigned.getLunar()
  const isLeapMonth = lunar.getMonth() < 0
  let monthNumber = Math.abs(lunar.getMonth())
  if (isLeapMonth && options.leapMonth === 'next') {
    if (monthNumber === 12) throw new RangeError('闰十二月没有统一的“加一”约定，请改为“闰月按本月”。')
    monthNumber += 1
  }
  const yearBranch = lunar.getYearZhi()
  const yearNumber = branchNumber(yearBranch)
  const timeNumber = Math.floor((localParts.hour + 1) / 2) % 12 + 1
  const timeBranch = BRANCHES[timeNumber - 1]
  const monthBranch = options.monthBasis === 'solar' ? solar.getLunar().getMonthZhiExact() : BRANCHES[(monthNumber + 1) % 12]
  const monthElementValue = monthElement(monthBranch)
  const effectiveTime = `${localParts.year}-${pad(localParts.month)}-${pad(localParts.day)}T${pad(localParts.hour)}:${pad(localParts.minute)}:${pad(localParts.second)}`
  const dateAssigned = `${assigned.getYear()}-${pad(assigned.getMonth())}-${pad(assigned.getDay())}T${pad(localParts.hour)}:${pad(localParts.minute)}:${pad(localParts.second)}`
  const warnings: string[] = []
  if (options.dayBoundary === 'zi' && localParts.hour >= 23) warnings.push('23:00 起按次日农历日数计算。这是本版公开采用的约定，古籍原文未展开换日规则。')
  if (isLeapMonth) warnings.push(options.leapMonth === 'same' ? '当前为农历闰月，本版按同月数计算。原文未展开闰月计数约定。' : '当前为农历闰月，已使用自定义的“闰月加一”约定，不是唯一古法。')
  if (options.solarTime === 'trueSolar') warnings.push(`已换算为近似真太阳时，校正 ${solarCorrectionMinutes >= 0 ? '+' : ''}${solarCorrectionMinutes.toFixed(1)} 分钟。此换算采用经度与近似均时差，并非精密天文历法。`)

  return {
    inputTime, effectiveTime, dateAssigned, yearNumber, monthNumber, dayNumber: lunar.getDay(), timeNumber,
    yearBranch, timeBranch, lunarYear: lunar.getYear(), lunarMonth: lunar.getMonth(), lunarDay: lunar.getDay(),
    lunarLabel: `${lunar.getYearInGanZhi()}年 · 农历${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    isLeapMonth, monthBranch, monthElement: monthElementValue, solarCorrectionMinutes,
    dayGanZhi: lunar.getDayInGanZhi(), rules: { ...options }, warnings,
  }
}

export function displayDateTime(value: string): string {
  const date = value.slice(0, 10).replaceAll('-', '.')
  const time = value.slice(11, 16)
  return `${date} ${time}`
}
