import { addDays, format, parseISO } from 'date-fns'
export const money = (n: number) => new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n)
export const time = (value: string) => new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))
export const longDate = (value: string) => new Intl.DateTimeFormat('en-ZA', { timeZone: 'Africa/Johannesburg', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }).format(new Date(value.length === 10 ? value + 'T12:00:00+02:00' : value))
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const shiftDate = (date: string, days: number) => format(addDays(parseISO(date), days), 'yyyy-MM-dd')
export const initials = (name: string) => name.split(' ').slice(0, 2).map(n => n[0]).join('')
export const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export function describeSalonHours(hours?: { open: string | null; close: string | null }) {
  return hours?.open && hours.close ? `${hours.open.slice(0, 5)}–${hours.close.slice(0, 5)}` : 'Closed'
}
export const dateKey = (value: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
export const localInputToUtc = (value: string) => new Date(value + ':00+02:00').toISOString()
