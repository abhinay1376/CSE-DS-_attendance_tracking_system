export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'

export interface TimetableSubject {
  id: string
  code: string
  name: string
}

export interface TimetableEntry {
  day: Weekday
  slot: string
  subjectId: string
  subjectCode: string
  subjectName: string
  room: string
}

export const WEEKDAYS: Weekday[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

export const TIME_SLOTS = [
  '09:00-09:50',
  '10:00-10:50',
  '11:10-12:00',
  '14:00-14:50',
  '15:00-15:50',
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 2147483647
  }
  return hash
}

function pickRoom(seed: number, index: number): string {
  const roomNumber = ((seed + index * 13) % 24) + 101
  const block = ['A', 'B', 'C'][((seed + index * 7) % 3)]
  return `${block}-${roomNumber}`
}

function addEntryIfFree(entries: TimetableEntry[], entry: TimetableEntry): void {
  const exists = entries.some((current) => current.day === entry.day && current.slot === entry.slot)
  if (!exists) entries.push(entry)
}

export function buildTimetableEntries(
  subjects: TimetableSubject[],
  ownerSeed: string,
  sessionsPerSubject = 2
): TimetableEntry[] {
  const normalizedSubjects = subjects.filter((subject) => subject.id && subject.code && subject.name)
  if (normalizedSubjects.length === 0) return []

  const entries: TimetableEntry[] = []
  const seed = hashString(ownerSeed || 'default')

  normalizedSubjects.forEach((subject, subjectIndex) => {
    for (let sessionIndex = 0; sessionIndex < sessionsPerSubject; sessionIndex += 1) {
      const dayIndex = (seed + subjectIndex * 2 + sessionIndex * 3) % WEEKDAYS.length
      const slotIndex = (seed + subjectIndex + sessionIndex * 2) % TIME_SLOTS.length

      addEntryIfFree(entries, {
        day: WEEKDAYS[dayIndex],
        slot: TIME_SLOTS[slotIndex],
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectName: subject.name,
        room: pickRoom(seed, subjectIndex + sessionIndex),
      })
    }
  })

  return entries.sort((a, b) => {
    const dayDelta = WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day)
    if (dayDelta !== 0) return dayDelta

    return TIME_SLOTS.indexOf(a.slot) - TIME_SLOTS.indexOf(b.slot)
  })
}

export function weekdayFromDate(date: Date): Weekday | null {
  const day = date.getDay()
  if (day === 0) return null
  if (day === 6) return 'Saturday'
  return WEEKDAYS[day - 1] ?? null
}
