import { useState, useCallback, useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { facultyGetStudents, facultySubmitAttendance } from '@/services/api'
import { toast } from '@/components/ui/sonner'
import { notifyError, notifySuccess, notifyWarning } from '@/lib/notify'
import { format } from 'date-fns'

type AttendanceStatus = 'present' | 'absent' | 'unmarked'
type AttendanceEntry = { status: AttendanceStatus; active: boolean }
const TODAY = format(new Date(), 'yyyy-MM-dd')

export function useMarkAttendance(
  subjectId: string,
  subjectCode: string,
  date: string,
  section?: 'A' | 'B' | 'C' | 'D',
  facultyEmail?: string
) {
  const [attendance, setAttendance] = useState<Record<string, AttendanceEntry>>(
    {}
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    data: students = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['students', subjectCode],
    queryFn: () => facultyGetStudents(subjectCode),
    enabled: !!subjectCode,
  })

  const visibleStudents = useMemo(() => {
    if (!section) return students
    return students.filter((student) => student.section === section)
  }, [students, section])

  useEffect(() => {
    if (visibleStudents.length > 0) {
      const initial: Record<string, AttendanceEntry> = {}
      visibleStudents.forEach((s) => {
        initial[s._id] = { status: 'unmarked', active: false }
      })
      setAttendance(initial)
    } else {
      setAttendance({})
    }
  }, [visibleStudents])

  const setStatus = useCallback((studentId: string, status: AttendanceStatus) => {
    setAttendance((prev) => {
      const current = prev[studentId]
      if (!current) return prev
      return {
        ...prev,
        [studentId]: {
          status,
          active: status === 'present' ? current.active : false,
        },
      }
    })
  }, [])

  const toggleStatus = useCallback((studentId: string) => {
    setAttendance((prev) => {
      const current = prev[studentId]
      if (!current) return prev
      const nextStatus: AttendanceStatus =
        current.status === 'unmarked'
          ? 'present'
          : current.status === 'present'
            ? 'absent'
            : 'present'
      return {
        ...prev,
        [studentId]: {
          status: nextStatus,
          active: nextStatus === 'absent' ? false : current.active,
        },
      }
    })
  }, [])

  const toggleActive = useCallback((studentId: string) => {
    setAttendance((prev) => {
      const current = prev[studentId]
      if (!current || current.status !== 'present') return prev
      return {
        ...prev,
        [studentId]: { ...current, active: !current.active },
      }
    })
  }, [])

  const markAll = useCallback((status: 'present' | 'absent') => {
    setAttendance((prev) => {
      const updated = { ...prev }
      Object.keys(updated).forEach((id) => {
        updated[id] = {
          status,
          active: false,
        }
      })
      return updated
    })
  }, [])

  // DERIVED — never stored as separate state
  const presentCount = Object.values(attendance).filter(
    (a) => a.status === 'present'
  ).length
  const absentCount = Object.values(attendance).filter(
    (a) => a.status === 'absent'
  ).length
  const unmarkedCount = Object.values(attendance).filter(
    (a) => a.status === 'unmarked'
  ).length
  const markedCount = presentCount + absentCount

  const submit = useCallback(async () => {
    if (visibleStudents.length === 0) return

    if (date > TODAY) {
      notifyWarning('Future date blocked', 'Please choose today or an earlier date.')
      return
    }

    if (unmarkedCount > 0) {
      notifyWarning('Students unmarked', `Please mark all students before submitting. ${unmarkedCount} still unmarked.`)
      return
    }

    setIsSubmitting(true)

    const records = visibleStudents.map((s) => ({
      id: `${s._id}#${subjectId}#${date}`,
      studentId: s._id,
      subjectId,
      date,
      status: (attendance[s._id]?.status === 'absent' ? 'absent' : 'present') as 'present' | 'absent',
      active: attendance[s._id]?.active ?? false,
      facultyEmail: facultyEmail ?? '',
      createdAt: new Date().toISOString(),
    }))

    const toastId = toast.loading('Saving attendance...')

    try {
      if (!navigator.onLine) {
        notifyWarning('No internet connection', 'Reconnect and try saving attendance again.')
        toast.dismiss(toastId)
        return
      }

      await facultySubmitAttendance(records)
      notifySuccess('Attendance saved', `${presentCount} students marked present for ${date}.`)
    } catch (error) {
      notifyError('Failed to save attendance', (error as Error)?.message || 'Try again in a moment.')
    } finally {
      setIsSubmitting(false)
      toast.dismiss(toastId)
    }
  }, [visibleStudents, attendance, subjectId, date, presentCount, facultyEmail, unmarkedCount])

  return {
    students: visibleStudents,
    attendance,
    setStatus,
    toggleStatus,
    toggleActive,
    markAll,
    presentCount,
    absentCount,
    unmarkedCount,
    markedCount,
    isLoading,
    error,
    isSubmitting,
    submit,
  }
}
