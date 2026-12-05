/** «12 ноября, 10:30» из значений полей date/time. Время клиента - только пожелание. */
export function fmtWish(date?: string, time?: string): string {
  const d = date ? new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  if (d && time) return `${d}, ${time}`
  return d || (time ? `время ${time}, дата не указана` : 'не указано')
}

export const fmtDay = (date?: string) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'не указана'
