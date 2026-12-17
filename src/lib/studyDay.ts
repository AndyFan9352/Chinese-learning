/** Study day key "YYYY-MM-DD" in local time; the day rolls over at `startHour`. */
export function studyDay(at: number | Date = Date.now(), startHour = 6): string {
  const d = new Date(typeof at === 'number' ? at : at.getTime())
  d.setHours(d.getHours() - startHour)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Start (epoch ms) of the study day containing `at`. */
export function studyDayStart(at: number = Date.now(), startHour = 6): number {
  const d = new Date(at)
  if (d.getHours() < startHour) d.setDate(d.getDate() - 1)
  d.setHours(startHour, 0, 0, 0)
  return d.getTime()
}
