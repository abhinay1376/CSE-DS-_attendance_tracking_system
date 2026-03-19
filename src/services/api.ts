import { fetchAuthSession } from 'aws-amplify/auth'
import type {
  DashboardStats,
  Faculty,
  HolidayEntry,
  Student,
  Subject,
  Ticket,
} from '@/types'

const BASE = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')

async function getAuthHeaders(): Promise<HeadersInit> {
  const session = await fetchAuthSession()
  const token = session.tokens?.idToken?.toString()
  if (!token) throw new Error('Not authenticated')
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders()
  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

// ── HOD ──────────────────────────────────────────

export const hodGetStats = () => request<DashboardStats>('/admin/stats')

export const hodGetFaculty = () => request<Faculty[]>('/admin/faculty')

export const hodGetStudents = () => request<Student[]>('/admin/students')

export const hodGetSubjects = () => request<Subject[]>('/admin/subjects')

export const hodCreateSubject = (data: { name: string; code: string; year?: number; section?: 'A' | 'B' | 'C' | 'D' }) =>
  request<Subject>('/admin/subjects', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const hodDeleteSubject = (id: string) =>
  request<void>(`/admin/subjects/${id}`, { method: 'DELETE' })

export const hodAssignFaculty = (subjectId: string, facultyEmail: string) =>
  request<void>(`/admin/subjects/${subjectId}/assign`, {
    method: 'POST',
    body: JSON.stringify({ facultyEmail }),
  })

export interface TimetableOverridePayload {
  day: string
  slot: string
  subjectId: string
  room: string
}

export interface TimetableEntryPayload {
  day: string
  slot: string
  room: string
  subjectId: string
  subjectCode: string
  subjectName: string
}

export interface SessionAttendanceRecord {
  studentId: string
  subjectId: string
  date: string
  status: 'present' | 'absent'
  active: boolean
  recordId?: string
  recordedBy?: string
  createdAt?: string
}

export const hodGetTimetableOverrides = () =>
  request<{ overrides: TimetableOverridePayload[] }>('/admin/subjects/timetable')

export const hodSaveTimetableOverrides = (overrides: TimetableOverridePayload[]) =>
  request<{ saved: number }>('/admin/subjects/timetable', {
    method: 'POST',
    body: JSON.stringify({ overrides }),
  })

export const hodGetSessionAttendance = (subjectId: string, date: string) =>
  request<{ records: SessionAttendanceRecord[] }>(`/admin/subjects/${subjectId}/attendance?date=${date}`)

export const facultyGetTimetable = () =>
  request<{ entries: TimetableEntryPayload[] }>('/faculty/timetable')

export const studentGetTimetable = () =>
  request<{ entries: TimetableEntryPayload[] }>('/student/timetable')

export const hodBulkAddStudents = (
  students: {
    name: string
    email?: string
    regNo: string
    year?: number
    subjectName?: string
    facultyEmail?: string
  }[],
  subjectCode?: string
) =>
  request<{ added: number; skipped: number; facultyAssigned?: number }>('/admin/students/bulk', {
    method: 'POST',
    body: JSON.stringify({ subjectCode, students }),
  })

export const hodDeleteStudent = (id: string) =>
  request<void>(`/admin/students/${id}`, { method: 'DELETE' })

export const hodGetTickets = () => request<Ticket[]>('/admin/helpdesk')

export const hodReplyTicket = (id: string, message: string) =>
  request<Ticket>(`/admin/helpdesk/${id}/reply`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  })

export const hodResolveTicket = (id: string) =>
  request<Ticket>(`/admin/helpdesk/${id}/resolve`, { method: 'PATCH' })

export const hodGetHolidays = () => request<HolidayEntry[]>('/admin/holidays')

export const hodResetSemester = (payload: {
  semesterName: string
  startDate: string
  endDate: string
  years: number[]
}) =>
  request<{ ok?: boolean; message?: string }>('/admin/semester/reset', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const hodGetActiveSemester = () =>
  request<{ name: string } | null>('/admin/semester/active')

// ── FACULTY ──────────────────────────────────────

export const facultyGetSubjects = () => request<Subject[]>('/faculty/subjects')

export const facultyGetStudents = (subjectCode: string) =>
  request<Student[]>(`/faculty/students/${subjectCode}`)

export const facultySubmitAttendance = (
  records: {
    id: string
    studentId: string
    subjectId: string
    date: string
    status: 'present' | 'absent'
    active: boolean
    facultyEmail: string
    createdAt: string
  }[]
) =>
  request<{ saved: number }>('/attendance/sync', {
    method: 'POST',
    body: JSON.stringify(records),
  })

export const facultyGetTickets = () => request<Ticket[]>('/faculty/helpdesk')

export const facultyReplyTicket = (id: string, message: string) =>
  request<Ticket>(`/faculty/helpdesk/${id}/reply`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  })

export const facultyResolveTicket = (id: string, message?: string) =>
  request<Ticket>(`/faculty/helpdesk/${id}/resolve`, {
    method: 'PATCH',
    body: JSON.stringify({ message }),
  })

export const facultyCreateHoliday = (date: string, reason: string) =>
  request<HolidayEntry>('/faculty/holidays', {
    method: 'POST',
    body: JSON.stringify({ date, reason }),
  })

export const facultyDeleteHoliday = (date: string) =>
  request<void>(`/faculty/holidays/${date}`, { method: 'DELETE' })

export const facultyGetAttendanceSessions = (subjectId: string) =>
  request<{ date: string; presentCount: number; absentCount: number }[]>(
    `/faculty/subjects/${subjectId}/sessions`
  )

// ── STUDENT ──────────────────────────────────────

export const studentGetAttendance = () =>
  request<
    {
      subjectId: string
      subjectName: string
      subjectCode: string
      attended: number
      total: number
    }[]
  >('/student/attendance')

export const studentGetSubjects = () => request<Subject[]>('/student/subjects')

export const studentGetTickets = () => request<Ticket[]>('/student/helpdesk')

export const studentCreateTicket = (data: {
  to: string
  subject: string
  message: string
}) =>
  request<Ticket>('/student/helpdesk', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const studentReplyTicket = (id: string, message: string) =>
  request<Ticket>(`/student/helpdesk/${id}/reply`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  })

export const studentToggleNotifyHod = (id: string) =>
  request<Ticket>(`/student/helpdesk/${id}/notify-hod`, {
    method: 'PATCH',
  })
