export type Role = 'hod' | 'faculty' | 'student'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: Role
}

export const ROLE_HOME: Record<Role, string> = {
  hod: '/hod',
  faculty: '/faculty',
  student: '/student',
}

export interface Student {
  _id: string
  name: string
  email: string
  regNo: string
  rollNo?: string
  section?: 'A' | 'B' | 'C' | 'D'
  subjects: string[]
  admissionYear?: number | null
  currentYear?: number | null
  currentYearLabel?: string
  batchLabel?: string
}

export interface Faculty {
  _id: string
  name: string
  email: string
  subjects: string[]
}

export interface Subject {
  _id: string
  code: string
  name: string
  year?: number | null
  section?: 'A' | 'B' | 'C' | 'D'
  faculty: { name: string; email: string }[]
  avgAttendance?: number
  totalSessions?: number
  enrolledCount?: number
}

export interface YearBucketStats {
  totalStudents: number
  atRiskStudents: number
}

export interface AttendanceRecord {
  id: string
  studentId: string
  subjectId: string
  date: string
  status: 'present' | 'absent'
  active: boolean
  createdAt: string
}

export type RiskLevel = 'safe' | 'warning' | 'critical'

export interface SubjectAttendance {
  subjectId: string
  subjectName: string
  subjectCode: string
  attended: number
  total: number
  percentage: number
  riskLevel: RiskLevel
  classesNeeded: number
  canSkip: number
}

export interface Ticket {
  _id: string
  from: string
  to: string
  subject: string
  message: string
  status: 'open' | 'in-progress' | 'resolved' | 'closed'
  priority?: 'low' | 'medium' | 'high'
  thread?: TicketMessage[]
  messages?: TicketMessage[]
  notifyHod?: boolean
  awaitingResponse?: boolean
  createdAt: string
  updatedAt?: string
  senderName?: string
  senderRole?: string
}

export interface TicketMessage {
  from?: string
  senderName?: string
  senderRole?: string
  body?: string
  message?: string
  sentAt?: string
  createdAt?: string
}

export interface HolidayEntry {
  date: string
  reason: string
  markedBy: string
}

export interface DashboardStats {
  totalFaculty: number
  totalStudents: number
  totalSubjects: number
  openTickets: number
  pendingRequests: number
  atRiskStudents?: number
  avgAttendance?: number
  yearBuckets?: Record<'1' | '2' | '3' | '4' | 'unknown', YearBucketStats>
}
