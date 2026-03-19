import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  hodGetSubjects,
  hodCreateSubject,
  hodDeleteSubject,
  hodAssignFaculty,
  hodBulkAddStudents,
  hodGetFaculty,
} from '@/services/api'
import * as XLSX from 'xlsx'
import { notifyError, notifySuccess } from '@/lib/notify'

export function useHodSubjects() {
  const qc = useQueryClient()

  const subjectsQuery = useQuery({
    queryKey: ['hod-subjects'],
    queryFn: hodGetSubjects,
  })

  const { data: subjects = [], isLoading } = subjectsQuery

  const facultyQuery = useQuery({
    queryKey: ['hod-faculty'],
    queryFn: hodGetFaculty,
  })

  const { data: faculty = [] } = facultyQuery

  const createMutation = useMutation({
    mutationFn: hodCreateSubject,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hod-subjects'] })
      notifySuccess('Subject created', 'The subject is now available for assignment and timetable planning.')
    },
    onError: (err: Error) => notifyError('Could not create subject', err.message),
  })

  const deleteMutation = useMutation({
    mutationFn: hodDeleteSubject,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hod-subjects'] })
      notifySuccess('Subject deleted', 'The subject and its related mappings were removed.')
    },
    onError: (err: Error) => notifyError('Could not delete subject', err.message),
  })

  const assignMutation = useMutation({
    mutationFn: ({
      subjectId,
      facultyEmail,
    }: {
      subjectId: string
      facultyEmail: string
    }) => hodAssignFaculty(subjectId, facultyEmail),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['hod-subjects'] })
      notifySuccess('Faculty assigned', 'The subject now appears in the selected faculty dashboard.')
    },
    onError: (err: Error) => notifyError('Could not assign faculty', err.message),
  })

  const bulkUploadMutation = useMutation({
    mutationFn: ({
      students,
      subjectCode,
    }: {
      students: {
        name: string
        email?: string
        regNo: string
        year?: number
        section?: 'A' | 'B' | 'C' | 'D'
        subjectCode?: string
      }[]
      subjectCode?: string
    }) => hodBulkAddStudents(students, subjectCode),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['hod-students'] })
      if ((res.facultyAssigned ?? 0) > 0) {
        notifySuccess('Bulk upload completed', `Added ${res.added} students, skipped ${res.skipped}, faculty mapped ${res.facultyAssigned}.`)
      } else {
        notifySuccess('Bulk upload completed', `Added ${res.added} students and skipped ${res.skipped}.`)
      }
    },
    onError: (err: Error) => notifyError('Bulk upload failed', err.message),
  })

  function parseExcelFile(
    file: File
  ): Promise<{
    name: string
    email?: string
    regNo: string
    year?: number
    section?: 'A' | 'B' | 'C' | 'D'
    subjectCode?: string
  }[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = e.target?.result
          const workbook = XLSX.read(data, { type: 'binary' })
          const sheet = workbook.Sheets[workbook.SheetNames[0]]
          const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet)
          const students = rows.map((row) => {
            const sectionValue = String(
              row['section'] ?? row['Section'] ?? row['sec'] ?? row['Sec'] ?? ''
            ).trim().toUpperCase()

            return {
              name: String(row['name'] ?? row['Name'] ?? '').trim(),
              email: String(row['email'] ?? row['Email'] ?? '').trim(),
              regNo: String(row['regNo'] ?? row['RegNo'] ?? row['reg_no'] ?? row['Reg No'] ?? '').trim(),
              year: Number(String(row['year'] ?? row['Year'] ?? row['currentYear'] ?? '').trim()) || undefined,
              section: (sectionValue || undefined) as 'A' | 'B' | 'C' | 'D' | undefined,
              subjectCode: String(
                row['subjectCode'] ?? row['SubjectCode'] ?? row['subject_code'] ?? row['Subject Code'] ?? row['Subject'] ?? ''
              ).trim(),
            }
          })
          resolve(students)
        } catch (err) {
          reject(err)
        }
      }
      reader.onerror = () => reject(reader.error)
      reader.readAsBinaryString(file)
    })
  }

  return {
    subjects,
    faculty,
    isLoading,
    isError: subjectsQuery.isError || facultyQuery.isError,
    errorMessage:
      (subjectsQuery.error as Error | null)?.message ||
      (facultyQuery.error as Error | null)?.message ||
      null,
    refetchAll: async () => {
      await Promise.all([subjectsQuery.refetch(), facultyQuery.refetch()])
    },
    createSubject: createMutation.mutate,
    deleteSubject: deleteMutation.mutate,
    assignFaculty: assignMutation.mutate,
    bulkUpload: bulkUploadMutation.mutate,
    parseExcelFile,
    isCreating: createMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isAssigning: assignMutation.isPending,
    isBulkUploading: bulkUploadMutation.isPending,
  }
}
