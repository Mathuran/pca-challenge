import { addDays } from './time'

const FIXED_HOLIDAYS = new Set(['01-01', '06-19', '07-04', '11-11', '12-25'])
const MONDAY_HOLIDAYS = new Set(['01-3', '02-3', '09-1', '10-2'])

const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay()
const isWeekend = (day: string) => weekdayOf(day) === 0 || weekdayOf(day) === 6

function isBankHoliday(day: string): boolean {
  const month = day.slice(5, 7)
  const weekOfMonth = `${month}-${Math.ceil(Number(day.slice(8, 10)) / 7)}`
  if (FIXED_HOLIDAYS.has(day.slice(5))) {
    return true
  }
  if (weekdayOf(day) === 1) {
    const isLastMonday = addDays(day, 7).slice(5, 7) !== month
    return (
      FIXED_HOLIDAYS.has(addDays(day, -1).slice(5)) ||
      MONDAY_HOLIDAYS.has(weekOfMonth) ||
      (month === '05' && isLastMonday)
    )
  }
  return weekdayOf(day) === 4 && weekOfMonth === '11-4'
}

export function expectedPosting(batchDay: string, postingDays: number): string {
  let day = batchDay
  while (isWeekend(day)) {
    day = addDays(day, 1)
  }
  for (let passed = 0; passed < postingDays; passed += 1) {
    day = addDays(day, 1)
    while (isWeekend(day) || isBankHoliday(day)) {
      day = addDays(day, 1)
    }
  }
  return day
}
