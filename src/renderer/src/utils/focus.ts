import type { Language } from '@shared/i18n'

export function formatFocusClock(value: number): string {
  const totalSeconds = Math.max(0, Math.floor(value / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const part = (number: number) => String(number).padStart(2, '0')
  return hours > 0 ? `${hours}:${part(minutes)}:${part(seconds)}` : `${part(minutes)}:${part(seconds)}`
}

export function formatFocusDuration(value: number, language: Language): string {
  if (value <= 0) return language === 'en' ? '0 min' : '0 分钟'
  if (value < 60_000) return language === 'en' ? '< 1 min' : '不足 1 分钟'

  const totalMinutes = Math.max(1, Math.round(value / 60_000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (language === 'en') {
    if (hours === 0) return `${minutes} min`
    return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`
  }
  if (hours === 0) return `${minutes} 分钟`
  return minutes === 0 ? `${hours} 小时` : `${hours} 小时 ${minutes} 分钟`
}
