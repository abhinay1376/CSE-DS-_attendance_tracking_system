import type { RiskLevel, SubjectAttendance } from '@/types'

export function calcPercentage(attended: number, total: number): number {
  if (total === 0) return 0
  return Math.round((attended / total) * 100)
}

export function calcRiskLevel(percentage: number): RiskLevel {
  if (percentage >= 80) return 'safe'
  if (percentage >= 75) return 'warning'
  return 'critical'
}

export function calcClassesNeeded(attended: number, total: number): number {
  if (calcPercentage(attended, total) >= 75) return 0
  return Math.ceil(3 * total - 4 * attended)
}

export function calcCanSkip(attended: number, total: number): number {
  const pct = calcPercentage(attended, total)
  if (pct < 75) return 0
  return Math.floor((4 * attended - 3 * total) / 3)
}

export function calcOverallPercentage(
  subjects: { attended: number; total: number }[]
): number {
  const totalAttended = subjects.reduce((s, x) => s + x.attended, 0)
  const totalClasses = subjects.reduce((s, x) => s + x.total, 0)
  return calcPercentage(totalAttended, totalClasses)
}

export function buildSubjectAttendance(
  raw: {
    subjectId: string
    subjectName: string
    subjectCode: string
    attended: number
    total: number
  }[]
): SubjectAttendance[] {
  return raw.map((s) => {
    const percentage = calcPercentage(s.attended, s.total)
    return {
      ...s,
      percentage,
      riskLevel: calcRiskLevel(percentage),
      classesNeeded: calcClassesNeeded(s.attended, s.total),
      canSkip: calcCanSkip(s.attended, s.total),
    }
  })
}
