declare module 'lunar-javascript' {
  export interface LunarDate {
    getYear(): number
    getMonth(): number
    getDay(): number
    getYearZhi(): string
    getYearZhiIndex(): number
    getYearInGanZhi(): string
    getMonthInChinese(): string
    getDayInChinese(): string
    getDayInGanZhi(): string
    getMonthZhiExact(): string
  }
  export interface SolarDate {
    getYear(): number
    getMonth(): number
    getDay(): number
    getHour(): number
    getMinute(): number
    getSecond(): number
    getLunar(): LunarDate
    next(days: number): SolarDate
  }
  export const Solar: {
    fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): SolarDate
  }
}
