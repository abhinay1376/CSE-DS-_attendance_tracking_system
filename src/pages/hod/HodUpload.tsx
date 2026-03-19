import { useState, useCallback, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { useHodSubjects } from '@/hooks/useHodSubjects';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Upload, FileSpreadsheet, CheckCircle2, X, Download } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { notifyError, notifySuccess, notifyWarning } from '@/lib/notify';
import { useQuery } from '@tanstack/react-query';
import { hodGetStudents } from '@/services/api';
import { StepIndicator } from '@/components/shared/StepIndicator';
import * as XLSX from 'xlsx';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';

type SectionCode = 'A' | 'B' | 'C' | 'D';
type PreviewStatus = 'new' | 'existing' | 'invalid';

interface UploadRow {
  name: string;
  email?: string;
  regNo: string;
  year?: number;
  section?: SectionCode;
  subjectCode?: string;
}

interface PreviewRow extends UploadRow {
  status: PreviewStatus;
  valid: boolean;
  error?: string;
}

const validYears = new Set([2, 3, 4]);
const validSections = new Set<SectionCode>(['A', 'B', 'C', 'D']);

function normalizeSection(value?: string): SectionCode | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toUpperCase();
  if (validSections.has(normalized as SectionCode)) return normalized as SectionCode;
  return undefined;
}

function normalizeSubjectCode(value?: string): string {
  return (value ?? '').trim().toUpperCase();
}

function normalizeRegNo(value?: string): string {
  return (value ?? '').trim().toUpperCase();
}

function validateRow(
  row: UploadRow,
  fallbackSubjectCode: string,
  subjectCodeSet: Set<string>,
  existingRegNos: Set<string>
): PreviewRow {
  const regNo = normalizeRegNo(row.regNo);
  const subjectCode = normalizeSubjectCode(row.subjectCode) || normalizeSubjectCode(fallbackSubjectCode);
  const section = normalizeSection(row.section);
  const yearValue = row.year;

  if (!row.name?.trim()) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Name required' };
  }

  if (!regNo) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Reg No required' };
  }

  if (!yearValue || !validYears.has(yearValue)) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Year must be 2, 3, or 4' };
  }

  if (!section) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Section must be A, B, C, or D' };
  }

  if (!subjectCode) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Subject code required' };
  }

  if (!subjectCodeSet.has(subjectCode)) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Subject code not found' };
  }

  if (row.email && !row.email.includes('@')) {
    return { ...row, regNo, subjectCode, section, status: 'invalid', valid: false, error: 'Email is invalid' };
  }

  const status: PreviewStatus = existingRegNos.has(regNo) ? 'existing' : 'new';
  return {
    ...row,
    regNo,
    subjectCode,
    section,
    status,
    valid: true,
  };
}

export default function HodUpload() {
  const { subjects, parseExcelFile, bulkUpload, isBulkUploading } = useHodSubjects();
  const studentsQuery = useQuery({
    queryKey: ['hod-students'],
    queryFn: hodGetStudents,
    staleTime: 1000 * 60 * 5,
  });
  const { data: students = [] } = studentsQuery;
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [uploaded, setUploaded] = useState(false);
  const [lastSummary, setLastSummary] = useState<{ newCount: number; existingCount: number; total: number } | null>(null);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const subjectCodeSet = useMemo(() => {
    return new Set(subjects.map((subject) => normalizeSubjectCode(subject.code)));
  }, [subjects]);

  const existingRegNos = useMemo(() => {
    return new Set(students.map((student) => normalizeRegNo(student.regNo)));
  }, [students]);

  const previewStats = useMemo(() => {
    const rows = preview ?? [];
    return {
      valid: rows.filter((r) => r.valid).length,
      invalid: rows.filter((r) => !r.valid).length,
      existing: rows.filter((r) => r.status === 'existing').length,
      fresh: rows.filter((r) => r.status === 'new').length,
    };
  }, [preview]);

  const stepIndex = uploaded ? 2 : preview ? 1 : 0;

  const processFile = useCallback(async (file: File) => {
    try {
      const rows = await parseExcelFile(file);
      if (rows.length === 0) { notifyWarning('No rows found', 'The file was read successfully, but no valid student rows were detected.'); return; }
      setPreview(rows.map((row) => validateRow(row, selectedSubjectCode, subjectCodeSet, existingRegNos)));
      notifySuccess('File parsed', `${rows.length} rows loaded. Review the preview before importing.`);
    } catch {
      notifyError('Could not parse file', 'Ensure the file is a valid CSV or Excel sheet with the required columns.');
    }
  }, [parseExcelFile, selectedSubjectCode, subjectCodeSet, existingRegNos]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) void processFile(file);
  }, [processFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  }, [processFile]);

  const handleConfirm = useCallback(() => {
    if (!preview) return;
    const validRows = preview.filter((row) => row.valid);
    const newRows = validRows.filter((row) => row.status === 'new');
    const existingRows = validRows.filter((row) => row.status === 'existing');
    const validStudents = [...newRows, ...existingRows].map(({ name, email, regNo, year, section, subjectCode }) => ({
      name: name.trim(),
      email: email?.trim() || undefined,
      regNo,
      year,
      section,
      subjectCode,
    }));
    if (validStudents.length === 0) { notifyWarning('Nothing to import', 'Fix the invalid rows in the preview before continuing.'); return; }
    if (preview.some((row) => !row.valid)) { notifyWarning('Fix invalid rows', 'Resolve all errors before confirming import.'); return; }
    bulkUpload({ subjectCode: selectedSubjectCode || undefined, students: validStudents }, {
      onSuccess: () => {
        setLastSummary({ newCount: newRows.length, existingCount: existingRows.length, total: validStudents.length });
        setUploaded(true);
        setPreview(null);
      },
    });
  }, [preview, selectedSubjectCode, bulkUpload]);

  const handleDownloadSample = () => {
    const sample = [
      {
        name: 'Sample Student',
        email: 'student@college.edu',
        regNo: '22A91A0501',
        year: 2,
        section: 'A',
        subjectCode: selectedSubjectCode || 'CS201',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'students');
    XLSX.writeFile(wb, 'student_upload_sample.xlsx');
  };

  if (uploaded) {
    return (
      <div className="space-y-4">
        <PageHeader
          breadcrumb="Dashboard > Bulk Upload"
          title="Bulk Upload"
          description="Import students from CSV or Excel files"
        />
        <StepIndicator steps={['Upload File', 'Preview Data', 'Confirm Import']} currentStep={2} />
        <Card>
          <CardContent className="p-12 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }}>
              <CheckCircle2 className="h-16 w-16 text-success mx-auto mb-4" />
            </motion.div>
            <h2 className="text-xl font-bold mb-2">Upload Successful!</h2>
            <p className="text-muted-foreground mb-6">Students have been imported into the system.</p>
            {lastSummary && (
              <div className="mb-6 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
                Imported {lastSummary.total} rows: {lastSummary.newCount} new, {lastSummary.existingCount} existing updated.
              </div>
            )}
            <Button onClick={() => { setUploaded(false); setSelectedSubjectCode(''); }}>Upload More</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumb="Dashboard > Bulk Upload"
        title="Bulk Upload"
        description="Import students from CSV or Excel files"
      />

      {studentsQuery.isError && (
        <Card>
          <CardContent>
            <ErrorState
              title="Unable to load student registry"
              description={(studentsQuery.error as Error | null)?.message ?? 'Please retry.'}
              onRetry={() => {
                void studentsQuery.refetch();
              }}
            />
          </CardContent>
        </Card>
      )}

      {!studentsQuery.isError && (
        <>

      <StepIndicator steps={['Upload File', 'Preview Data', 'Confirm Import']} currentStep={stepIndex} />

      {/* Subject selector */}
      <Card>
        <CardContent className="p-4">
          <label className="text-sm font-medium mb-2 block">Fallback Subject Code (Optional)</label>
          <Select value={selectedSubjectCode} onValueChange={setSelectedSubjectCode}>
            <SelectTrigger>
              <SelectValue placeholder="Used only if subjectCode column is blank" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map(s => (
                <SelectItem key={s._id} value={s.code}>{s.name} ({s.code})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground mt-2">
            File rows should include: name, regNo, year, section, subjectCode. Optional: email.
          </p>
          <div className="mt-3">
            <Button variant="outline" size="sm" onClick={handleDownloadSample}>
              <Download className="h-4 w-4 mr-1" /> Download Sample File
            </Button>
          </div>
        </CardContent>
      </Card>

      {!preview && (
        <Card>
          <CardContent className="p-4">
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors ${dragOver ? 'border-primary bg-primary/5' : 'border-border'}`}
            >
              <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Drop your file here</h3>
              <p className="text-sm text-muted-foreground mb-1">Supports .csv, .xlsx, .xls</p>
              <p className="text-xs text-muted-foreground mb-4">Required: <code className="bg-secondary px-1 rounded">name</code>, <code className="bg-secondary px-1 rounded">regNo</code>, <code className="bg-secondary px-1 rounded">year</code>, <code className="bg-secondary px-1 rounded">section</code>, <code className="bg-secondary px-1 rounded">subjectCode</code></p>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Browse Files
              </Button>
              <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleFileInput} />
            </div>
          </CardContent>
        </Card>
      )}

      {preview && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold">Preview</h3>
                  <p className="text-xs text-muted-foreground">
                    {previewStats.valid} valid · {previewStats.invalid} errors · {previewStats.fresh} new · {previewStats.existing} existing
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPreview(null)}>
                    <X className="h-3 w-3 mr-1" /> Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleConfirm}
                    disabled={isBulkUploading || !preview.some(r => r.valid) || preview.some((r) => !r.valid)}
                  >
                    <CheckCircle2 className="h-3 w-3 mr-1" /> {isBulkUploading ? 'Uploading...' : 'Confirm Import'}
                  </Button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left p-2 font-semibold">Status</th>
                      <th className="text-left p-2 font-semibold">Reg No</th>
                      <th className="text-left p-2 font-semibold">Name</th>
                      <th className="text-left p-2 font-semibold">Year</th>
                      <th className="text-left p-2 font-semibold">Section</th>
                      <th className="text-left p-2 font-semibold">Subject</th>
                      <th className="text-left p-2 font-semibold">Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, i) => (
                      <tr key={i} className="border-b border-border/50">
                        <td className="p-2">
                          {row.valid ? (
                            <Badge variant="outline" className={row.status === 'existing' ? 'text-accent border-accent/30' : 'text-success border-success/30'}>
                              {row.status === 'existing' ? 'Existing' : 'New'}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-destructive border-destructive/30">
                              Invalid
                            </Badge>
                          )}
                        </td>
                        <td className="p-2 font-mono text-xs">{row.regNo || '-'}</td>
                        <td className="p-2">{row.name || '-'}</td>
                        <td className="p-2">{row.year ?? '-'}</td>
                        <td className="p-2">{row.section ?? '-'}</td>
                        <td className="p-2 text-xs">{row.subjectCode || '-'}</td>
                        <td className="p-2 text-xs text-destructive">{row.error ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
      </>
      )}
    </div>
  );
}
