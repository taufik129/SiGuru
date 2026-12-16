import {
  BarChart3,
  CheckCheck,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type {
  AttendanceRecord,
  AttendanceStatus,
  SchoolDatabase,
  Student,
  TeachingJournalEntry,
} from '../../types.ts';
import { requestAiGeneration } from '../../utils/aiAssist.ts';
import { downloadCsv, summarizeStudentAttendance } from '../../utils/calculations.ts';
import {
  type ParsedExcelStudent,
  downloadStudentImportTemplateExcel,
  parseStudentExcelFile,
} from '../../utils/excelImport.ts';
import { triggerPrint } from '../../utils/printHelper.ts';
import {
  getFilledTeachingClasses,
  getStudentClassName,
  isSameClassName,
  normalizeClassNameKey,
} from '../../utils/profileHelpers.ts';
import { AiGenerateButton } from '../AiGenerateButton.tsx';

interface ClassExecutionProps {
  section: 'journal' | 'attendance';
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}

export function ClassExecutionModule({ section, db, onUpdate }: ClassExecutionProps) {
  if (section === 'journal') {
    return <TeachingJournalView db={db} onUpdate={onUpdate} />;
  }
  return <DailyAttendanceView db={db} onUpdate={onUpdate} />;
}

/* ============================================================================
 * 2A. JURNAL MENGAJAR / AGENDA GURU
 * ============================================================================ */
function TeachingJournalView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const taughtClasses = getFilledTeachingClasses(db.profile);
  const defaultClass = db.profile.homeroomClass || taughtClasses[0] || db.profile.className;

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedClass, setSelectedClass] = useState(defaultClass);
  const [filterClass, setFilterClass] = useState<string>('Semua');
  const [lessonHour, setLessonHour] = useState('Jam 1 - 2');
  const [tpId, setTpId] = useState(db.tps[0]?.id || '');
  const [topicSummary, setTopicSummary] = useState('');
  const [deepLearningActivity, setDeepLearningActivity] = useState('');
  const [reflection, setReflection] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const handleGenerateAiJournal = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const tp = db.tps.find((t) => t.id === tpId);
      const result = await requestAiGeneration<{
        topicSummary: string;
        deepLearningActivity: string;
        reflection: string;
        followUp: string;
      }>('journal', {
        subject: db.profile.subject,
        className: selectedClass || defaultClass,
        lessonHour,
        tpCode: tp?.code || '-',
        materialTopic: tp?.materialTopic || '-',
        tpDescription: tp?.description || '-',
      });
      setTopicSummary(result.topicSummary || '');
      setDeepLearningActivity(result.deepLearningActivity || '');
      setReflection(result.reflection || '');
      setFollowUp(result.followUp || '');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghasilkan isian jurnal AI.');
    } finally {
      setAiLoading(false);
    }
  };

  // Auto-count attendance if date & class match a recorded attendance sheet
  const activeStudents = db.students.filter(
    (s) =>
      s.status === 'Aktif' &&
      isSameClassName(getStudentClassName(s, db.profile), selectedClass || defaultClass),
  );
  const matchedAttendance = db.attendance.find(
    (a) =>
      a.date === date &&
      isSameClassName(a.className || defaultClass, selectedClass || defaultClass),
  );
  const autoPresent = matchedAttendance
    ? Object.values(matchedAttendance.records).filter((r) => r.status === 'H' || r.status === 'T')
        .length
    : activeStudents.length;
  const autoAbsent = matchedAttendance ? Math.max(0, activeStudents.length - autoPresent) : 0;

  const [presentCount, setPresentCount] = useState<number>(autoPresent);
  const [absentCount, setAbsentCount] = useState<number>(autoAbsent);

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    const sheet = db.attendance.find(
      (a) =>
        a.date === nextDate &&
        isSameClassName(a.className || defaultClass, selectedClass || defaultClass),
    );
    if (sheet) {
      const present = Object.values(sheet.records).filter(
        (r) => r.status === 'H' || r.status === 'T',
      ).length;
      setPresentCount(present);
      setAbsentCount(Math.max(0, activeStudents.length - present));
    }
  };

  const handleAddJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicSummary.trim()) return;
    const entry: TeachingJournalEntry = {
      id: `jrn-${Date.now()}`,
      date,
      lessonHour: lessonHour.trim(),
      className: selectedClass || defaultClass,
      tpId,
      topicSummary: topicSummary.trim(),
      deepLearningActivity: deepLearningActivity.trim() || 'Diskusi terbimbing & aplikasi konsep.',
      presentCount: Number(presentCount) || 0,
      absentCount: Number(absentCount) || 0,
      reflection: reflection.trim() || 'Pembelajaran berjalan sesuai alur yang direncanakan.',
      followUp: followUp.trim() || '-',
    };
    onUpdate((prev) => ({ ...prev, journals: [entry, ...prev.journals] }));
    setTopicSummary('');
    setDeepLearningActivity('');
    setReflection('');
    setFollowUp('');
  };

  const exportCsv = () => {
    downloadCsv(
      `jurnal-mengajar-${db.profile.className}.csv`,
      ['Tanggal', 'Jam Ke', 'Kelas', 'Kode TP', 'Materi', 'Aktivitas Mendalam', 'Hadir', 'Absen', 'Refleksi', 'Tindak Lanjut'],
      db.journals.map((j) => {
        const tp = db.tps.find((t) => t.id === j.tpId);
        return [
          j.date,
          j.lessonHour,
          j.className,
          tp?.code || '-',
          j.topicSummary,
          j.deepLearningActivity,
          j.presentCount,
          j.absentCount,
          j.reflection,
          j.followUp,
        ];
      }),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {db.profile.subject} · {taughtClasses.length} Kelas Diampu · {db.profile.teacherName}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Jurnal Mengajar &amp; Agenda Guru
          </h1>
        </div>
        <div className="flex items-center gap-3 no-print shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('Jurnal Mengajar & Agenda Guru')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Jurnal
          </button>
        </div>
      </div>

      {/* Add Journal Form */}
      <form
        onSubmit={handleAddJournal}
        className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Catat Pertemuan Baru</h2>
            {matchedAttendance && (
              <span className="text-xs font-medium text-teal-700">
                Data presensi tanggal {date} tersinkron otomatis ({autoPresent} Hadir, {autoAbsent}{' '}
                Absen)
              </span>
            )}
          </div>
          <AiGenerateButton
            label="Generate AI Jurnal"
            loading={aiLoading}
            onClick={handleGenerateAiJournal}
          />
        </div>
        {aiError && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {aiError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Kelas Diampu</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              {taughtClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Jam Ke-</label>
            <input
              type="text"
              required
              value={lessonHour}
              onChange={(e) => setLessonHour(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tujuan Pembelajaran (ATP)
            </label>
            <select
              value={tpId}
              onChange={(e) => setTpId(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              {db.tps.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.code} — {tp.materialTopic}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Hadir</label>
              <input
                type="number"
                min={0}
                value={presentCount}
                onChange={(e) => setPresentCount(Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Absen</label>
              <input
                type="number"
                min={0}
                value={absentCount}
                onChange={(e) => setAbsentCount(Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Ringkasan Materi Pembelajaran
            </label>
            <input
              type="text"
              required
              value={topicSummary}
              onChange={(e) => setTopicSummary(e.target.value)}
              placeholder="Materi spesifik yang dibahas pada pertemuan ini..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Aktivitas Pembelajaran Mendalam
            </label>
            <input
              type="text"
              value={deepLearningActivity}
              onChange={(e) => setDeepLearningActivity(e.target.value)}
              placeholder="Mis. Eksplorasi studi kasus & refleksi kelompok..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Catatan Refleksi Guru
            </label>
            <input
              type="text"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="Kendala, antusiasme, atau pemahaman siswa..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tindak Lanjut Pertemuan Berikutnya
            </label>
            <input
              type="text"
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder="Mis. Bimbingan 2 siswa sebelum masuk materi baru..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Simpan ke Jurnal
          </button>
        </div>
      </form>

      {/* Journal Table */}
      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Riwayat Agenda Mengajar (
            {filterClass === 'Semua'
              ? db.journals.length
              : db.journals.filter((j) => j.className === filterClass).length}{' '}
            Pertemuan)
          </h2>
          <div className="flex items-center gap-2 no-print">
            <label className="text-xs text-slate-500">Filter Kelas:</label>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="Semua">Semua Kelas</option>
              {taughtClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-36">Tanggal &amp; Jam</th>
                <th className="px-4 py-3 w-24">Kelas &amp; TP</th>
                <th className="px-4 py-3">Materi &amp; Aktivitas Pembelajaran Mendalam</th>
                <th className="px-4 py-3 w-28 text-right">Kehadiran</th>
                <th className="px-4 py-3">Refleksi &amp; Tindak Lanjut</th>
                <th className="px-4 py-3 w-14 text-right no-print">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.journals
                .filter((j) => filterClass === 'Semua' || j.className === filterClass)
                .map((j) => {
                  const tp = db.tps.find((t) => t.id === j.tpId);
                  return (
                    <tr key={j.id} className="hover:bg-slate-50/70 align-top">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                          {j.date}
                        </p>
                        <p className="text-xs text-slate-500">{j.lessonHour}</p>
                      </td>
                      <td className="px-4 py-3 space-y-0.5">
                        <p className="text-xs font-semibold text-slate-900">{j.className}</p>
                        <p className="font-mono text-xs font-semibold text-teal-700">
                          {tp?.code || '-'}
                        </p>
                      </td>
                    <td className="px-4 py-3 space-y-1">
                      <p className="font-medium text-slate-900">{j.topicSummary}</p>
                      <p className="text-xs text-slate-600">{j.deepLearningActivity}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      <span className="text-teal-700 font-medium">{j.presentCount} Hadir</span>
                      <br />
                      <span className="text-slate-500">{j.absentCount} Absen</span>
                    </td>
                    <td className="px-4 py-3 space-y-1 text-xs">
                      <p className="text-slate-700">
                        <strong className="text-slate-900">Refleksi:</strong> {j.reflection}
                      </p>
                      <p className="text-slate-600">
                        <strong className="text-slate-800">Tindak Lanjut:</strong> {j.followUp}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            journals: prev.journals.filter((item) => item.id !== j.id),
                          }))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus entri"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * 2B. PRESENSI SISWA HARIAN
 * ============================================================================ */
type ExcelImportMode = 'merge' | 'replace-class' | 'replace-all';

function DailyAttendanceView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const identityClasses = getFilledTeachingClasses(db.profile);
  const studentImportedClasses = Array.from(
    new Set(
      db.students
        .map((s) => (s.className || '').trim())
        .filter(
          (c) => c.length > 0 && !identityClasses.some((idCls) => isSameClassName(idCls, c)),
        ),
    ),
  );
  const defaultClass =
    (db.profile.homeroomClass || '').trim() || identityClasses[0] || db.profile.className || 'VII-A';

  const [selectedClassState, setSelectedClassState] = useState(defaultClass);
  const allAvailableClasses = [...identityClasses, ...studentImportedClasses];
  const selectedClass =
    allAvailableClasses.find((c) => isSameClassName(c, selectedClassState)) ||
    allAvailableClasses[0] ||
    defaultClass;

  const classAttendances = db.attendance.filter((a) =>
    isSameClassName(a.className || defaultClass, selectedClass),
  );
  const latestDate =
    classAttendances[0]?.date || db.attendance[0]?.date || new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(latestDate);

  // Excel import & attendance action states
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importMode, setImportMode] = useState<ExcelImportMode>('merge');
  const [importFileName, setImportFileName] = useState('');
  const [parsedPreview, setParsedPreview] = useState<ParsedExcelStudent[]>([]);
  const [detectedClasses, setDetectedClasses] = useState<string[]>([]);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const [isParsingExcel, setIsParsingExcel] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [showRecap, setShowRecap] = useState(false);
  const [recapMonth, setRecapMonth] = useState<string>('Semua');

  const activeStudents = db.students.filter(
    (s) =>
      s.status === 'Aktif' &&
      isSameClassName(getStudentClassName(s, db.profile), selectedClass),
  );

  const currentSheet = db.attendance.find(
    (a) =>
      a.date === selectedDate &&
      isSameClassName(a.className || defaultClass, selectedClass),
  );

  const availableRecapMonths = Array.from(
    new Set(classAttendances.map((a) => a.date.slice(0, 7))),
  ).sort((a, b) => b.localeCompare(a));
  const activeRecapMonth =
    recapMonth === 'Semua' || availableRecapMonths.includes(recapMonth) ? recapMonth : 'Semua';
  const recapMonthPrefix = activeRecapMonth === 'Semua' ? undefined : activeRecapMonth;

  const getStatus = (studentId: string): AttendanceStatus => {
    return currentSheet?.records[studentId]?.status || 'H';
  };

  const getNote = (studentId: string): string => {
    return currentSheet?.records[studentId]?.note || '';
  };

  const updateStudentStatus = (studentId: string, status: AttendanceStatus, note?: string) => {
    onUpdate((prev) => {
      const existing = prev.attendance.find(
        (a) =>
          a.date === selectedDate &&
          isSameClassName(a.className || defaultClass, selectedClass),
      );
      if (!existing) {
        const initialRecords: AttendanceRecord['records'] = {};
        for (const s of prev.students.filter(
          (st) =>
            st.status === 'Aktif' &&
            isSameClassName(getStudentClassName(st, prev.profile), selectedClass),
        )) {
          initialRecords[s.id] = { status: s.id === studentId ? status : 'H' };
        }
        if (note !== undefined && initialRecords[studentId]) {
          initialRecords[studentId].note = note;
        }
        const slug = normalizeClassNameKey(selectedClass) || 'kelas';
        const created: AttendanceRecord = {
          id: `att-${selectedDate}-${slug}`,
          date: selectedDate,
          className: selectedClass,
          records: initialRecords,
        };
        return {
          ...prev,
          attendance: [created, ...prev.attendance].sort((a, b) => b.date.localeCompare(a.date)),
        };
      }
      return {
        ...prev,
        attendance: prev.attendance.map((a) => {
          if (a.id !== existing.id) return a;
          const prevEntry = a.records[studentId] || { status: 'H' };
          return {
            ...a,
            records: {
              ...a.records,
              [studentId]: {
                status,
                note: note !== undefined ? note : prevEntry.note,
              },
            },
          };
        }),
      };
    });
  };

  const markAllPresent = () => {
    if (activeStudents.length === 0) return;
    onUpdate((prev) => {
      const records: AttendanceRecord['records'] = {};
      for (const s of prev.students.filter(
        (st) =>
          st.status === 'Aktif' &&
          isSameClassName(getStudentClassName(st, prev.profile), selectedClass),
      )) {
        records[s.id] = { status: 'H' };
      }
      const existing = prev.attendance.find(
        (a) =>
          a.date === selectedDate &&
          isSameClassName(a.className || defaultClass, selectedClass),
      );
      if (!existing) {
        const slug = normalizeClassNameKey(selectedClass) || 'kelas';
        return {
          ...prev,
          attendance: [
            {
              id: `att-${selectedDate}-${slug}`,
              date: selectedDate,
              className: selectedClass,
              records,
            },
            ...prev.attendance,
          ].sort((a, b) => b.date.localeCompare(a.date)),
        };
      }
      return {
        ...prev,
        attendance: prev.attendance.map((a) =>
          a.id === existing.id ? { ...a, records } : a,
        ),
      };
    });
  };

  const handleSaveDailyAttendance = () => {
    if (activeStudents.length === 0) return;
    onUpdate((prev) => {
      const existing = prev.attendance.find(
        (a) =>
          a.date === selectedDate &&
          isSameClassName(a.className || defaultClass, selectedClass),
      );
      const nextRecords: AttendanceRecord['records'] = {};
      for (const s of prev.students.filter(
        (st) =>
          st.status === 'Aktif' &&
          isSameClassName(getStudentClassName(st, prev.profile), selectedClass),
      )) {
        const prevEntry = existing?.records[s.id];
        nextRecords[s.id] = {
          status: prevEntry?.status || 'H',
          ...(prevEntry?.note ? { note: prevEntry.note } : {}),
        };
      }

      if (!existing) {
        const slug = normalizeClassNameKey(selectedClass) || 'kelas';
        const created: AttendanceRecord = {
          id: `att-${selectedDate}-${slug}`,
          date: selectedDate,
          className: selectedClass,
          records: nextRecords,
        };
        return {
          ...prev,
          attendance: [created, ...prev.attendance].sort((a, b) => b.date.localeCompare(a.date)),
        };
      }

      return {
        ...prev,
        attendance: prev.attendance.map((a) =>
          a.id === existing.id ? { ...a, className: selectedClass, records: nextRecords } : a,
        ),
      };
    });
    setImportSuccess(
      `Daftar hadir kelas ${selectedClass} pada tanggal ${selectedDate} (${activeStudents.length} siswa) berhasil disimpan.`,
    );
  };

  const handleClearAllAttendanceAndStudents = () => {
    onUpdate((prev) => ({
      ...prev,
      students: [],
      attendance: [],
    }));
    setParsedPreview([]);
    setDetectedClasses([]);
    setImportFileName('');
    setConfirmClearAll(false);
    setImportSuccess('Seluruh data nama siswa dan rekaman daftar hadir berhasil dihapus.');
  };

  const handleExportRecapCsv = () => {
    downloadCsv(
      `rekap-presensi-${selectedClass}-${activeRecapMonth}.csv`,
      [
        'Nomor',
        'Nomor Induk Siswa',
        'Nama Siswa',
        'Kelas',
        'Hadir (H)',
        'Terlambat (T)',
        'Sakit (S)',
        'Izin (I)',
        'Alpha (A)',
        'Total Hari',
        'Kehadiran (%)',
      ],
      activeStudents.map((s, idx) => {
        const sum = summarizeStudentAttendance(s.id, classAttendances, recapMonthPrefix);
        return [
          idx + 1,
          s.nis,
          s.name,
          getStudentClassName(s, db.profile),
          sum.H,
          sum.T,
          sum.S,
          sum.I,
          sum.A,
          sum.totalDays,
          `${sum.percentage}%`,
        ];
      }),
    );
  };

  const handleExcelFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingExcel(true);
    setImportError('');
    setImportSuccess('');
    setImportFileName(file.name);
    try {
      const result = await parseStudentExcelFile(file, selectedClass);
      setParsedPreview(result.students);
      setDetectedClasses(result.detectedClasses);
    } catch (err) {
      setParsedPreview([]);
      setDetectedClasses([]);
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file Excel siswa.');
    } finally {
      setIsParsingExcel(false);
    }
  };

  const handleConfirmExcelImport = () => {
    if (parsedPreview.length === 0) return;
    const now = Date.now();
    const firstImportedClass = detectedClasses[0] || selectedClass;

    onUpdate((prev) => {
      const makeStudent = (row: ParsedExcelStudent, idx: number, existing?: Student): Student => {
        // Resolve canonical class spelling from Identity if it matches case-insensitively
        const matchedIdentityCls = getFilledTeachingClasses(prev.profile).find((c) =>
          isSameClassName(c, row.className),
        );
        const resolvedClass = matchedIdentityCls || row.className || selectedClass;
        return {
          id: existing?.id || `std-${now}-${idx + 1}`,
          nis: row.nis,
          nisn: existing?.nisn || '-',
          name: row.name,
          className: resolvedClass,
          gender: row.gender,
          birthPlaceDate: existing?.birthPlaceDate || '-',
          religion: existing?.religion || '-',
          address: existing?.address || '-',
          parentName: existing?.parentName || '-',
          parentPhone: existing?.parentPhone || '-',
          status: 'Aktif',
        };
      };

      let nextStudents: Student[] = [];
      if (importMode === 'replace-all') {
        nextStudents = parsedPreview.map((row, idx) => makeStudent(row, idx));
      } else if (importMode === 'replace-class') {
        const preservedOtherClasses = prev.students.filter(
          (st) =>
            !detectedClasses.some((cls) =>
              isSameClassName(getStudentClassName(st, prev.profile), cls),
            ),
        );
        const importedRows = parsedPreview.map((row, idx) => makeStudent(row, idx));
        nextStudents = [...preservedOtherClasses, ...importedRows];
      } else {
        // merge / upsert by (NIS + class) or (Name + class)
        nextStudents = [...prev.students];
        parsedPreview.forEach((row, idx) => {
          const matchIdx = nextStudents.findIndex(
            (st) =>
              isSameClassName(getStudentClassName(st, prev.profile), row.className) &&
              ((row.nis && st.nis.trim() === row.nis.trim()) ||
                st.name.trim().toLowerCase() === row.name.trim().toLowerCase()),
          );
          if (matchIdx >= 0) {
            nextStudents[matchIdx] = makeStudent(row, idx, nextStudents[matchIdx]);
          } else {
            nextStudents.push(makeStudent(row, idx));
          }
        });
      }

      // Ensure score entries exist for newly imported students
      const existingScoreIds = new Set(prev.scores.map((sc) => sc.studentId));
      const newScores = nextStudents
        .filter((st) => !existingScoreIds.has(st.id))
        .map((st) => ({
          studentId: st.id,
          formatif: 75,
          tugas: 75,
          praktik: 75,
          sumatifUh: 75,
          sts: 75,
          sas: 75,
        }));

      return {
        ...prev,
        students: nextStudents,
        scores: [...prev.scores, ...newScores],
      };
    });

    setSelectedClassState(firstImportedClass);
    setImportSuccess(
      `Berhasil mengimpor ${parsedPreview.length} data siswa ke kelas ${detectedClasses.join(', ')}.`,
    );
    setParsedPreview([]);
    setDetectedClasses([]);
    setImportFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setShowImportPanel(false);
  };

  const handleSyncMissingClassesToIdentity = (classesToAdd: string[]) => {
    onUpdate((prev) => {
      const currentSlots = [...(prev.profile.teachingClasses || [])];
      const existingKeys = new Set(
        currentSlots.map((c) => normalizeClassNameKey(c)).filter(Boolean),
      );
      for (const cls of classesToAdd) {
        const key = normalizeClassNameKey(cls);
        if (!key || existingKeys.has(key)) continue;
        const emptyIdx = currentSlots.findIndex((c) => !c.trim());
        if (emptyIdx >= 0) {
          currentSlots[emptyIdx] = cls;
        } else {
          currentSlots.push(cls);
        }
        existingKeys.add(key);
      }
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingClasses: currentSlots,
        },
      };
    });
    setImportSuccess(
      `Kelas ${classesToAdd.join(', ')} berhasil ditambahkan ke daftar Kelas Diampu pada Identitas Sekolah & Guru.`,
    );
  };

  const summary = activeStudents.reduce(
    (acc, s) => {
      const st = getStatus(s.id);
      acc[st] += 1;
      return acc;
    },
    { H: 0, S: 0, I: 0, A: 0, T: 0 } as Record<AttendanceStatus, number>,
  );

  const STATUS_OPTIONS: { code: AttendanceStatus; label: string }[] = [
    { code: 'H', label: 'Hadir' },
    { code: 'S', label: 'Sakit' },
    { code: 'I', label: 'Izin' },
    { code: 'A', label: 'Alpha' },
    { code: 'T', label: 'Terlambat' },
  ];

  const unmatchedClasses = studentImportedClasses.filter(
    (c) => !identityClasses.some((idCls) => isSameClassName(idCls, c)),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Kelas {selectedClass} ({activeStudents.length} siswa aktif) · Terhubung ke Identitas
            Sekolah &amp; Guru, Rekap Bulanan &amp; Rapor
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Presensi Siswa Harian
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-2.5 no-print shrink-0">
          {/* Kolom Kelas Sesuai Identitas Sekolah & Guru */}
          <div>
            <label
              htmlFor="attendance-class-select"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Kelas
            </label>
            <select
              id="attendance-class-select"
              value={selectedClass}
              onChange={(e) => setSelectedClassState(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none min-w-[130px]"
            >
              <optgroup label="Kelas Sesuai Identitas Sekolah & Guru">
                {identityClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </optgroup>
              {studentImportedClasses.length > 0 && (
                <optgroup label="Kelas Tambahan (Data Impor)">
                  {studentImportedClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="attendance-date-input"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Tanggal
            </label>
            <input
              id="attendance-date-input"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setShowImportPanel((v) => !v);
              setImportError('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Impor Excel Siswa
          </button>

          <button
            type="button"
            onClick={() => setShowRecap((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium whitespace-nowrap ${
              showRecap
                ? 'border-blue-700 bg-blue-700 text-white hover:bg-blue-800'
                : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Rekapitulasi
          </button>

          <button
            type="button"
            onClick={markAllPresent}
            disabled={activeStudents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
          >
            <CheckCheck className="h-4 w-4" />
            Tandai Hadir Semua
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmClearAll(true);
              setImportError('');
            }}
            disabled={db.students.length === 0 && db.attendance.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" />
            Hapus Data Presensi
          </button>

          <button
            type="button"
            onClick={() => triggerPrint(`Presensi Siswa Kelas ${selectedClass} (${selectedDate})`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      {confirmClearAll && (
        <div className="no-print flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Konfirmasi Hapus Seluruh Data Presensi</p>
            <p className="text-red-800">
              Tindakan ini akan menghapus seluruh daftar nama siswa ({db.students.length} siswa)
              dan seluruh rekaman daftar hadir ({db.attendance.length} pertemuan) secara permanen.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleClearAllAttendanceAndStudents}
              className="rounded-md bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700"
            >
              Ya, Hapus Semua
            </button>
          </div>
        </div>
      )}

      {importSuccess && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
          <span>{importSuccess}</span>
          <button
            type="button"
            onClick={() => setImportSuccess('')}
            className="text-teal-700 hover:text-teal-900"
            aria-label="Tutup pemberitahuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {unmatchedClasses.length > 0 && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <span>
            Terdapat data siswa pada kelas <strong>{unmatchedClasses.join(', ')}</strong> yang belum
            tercatat di kolom <em>Kelas Diampu</em> pada menu Identitas Sekolah &amp; Guru.
          </span>
          <button
            type="button"
            onClick={() => handleSyncMissingClassesToIdentity(unmatchedClasses)}
            className="rounded-md border border-amber-300 bg-white px-3 py-1 font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
          >
            Tambahkan ke Identitas Sekolah &amp; Guru
          </button>
        </div>
      )}

      {/* Panel Impor Data Siswa dari File Excel */}
      {showImportPanel && (
        <section className="no-print rounded-lg border border-teal-200 bg-white p-5 space-y-4">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-teal-700 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Impor Data Siswa dari File Excel (.xlsx / .xls / .csv)
                </h2>
                <p className="text-xs text-slate-500">
                  Siapkan 5 kolom isian: <strong>1. Nomor</strong> · <strong>2. Nama Siswa</strong>{' '}
                  · <strong>3. Nomor Induk Siswa</strong> · <strong>4. Kelas</strong> ·{' '}
                  <strong>5. Jenis Kelamin</strong> (L / P).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => downloadStudentImportTemplateExcel(identityClasses)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-teal-700" />
                Unduh Template Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => setShowImportPanel(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup panel impor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Pilih File Excel Daftar Siswa
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelFileSelected}
                className="block w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded file:border-0 file:bg-teal-700 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-teal-800"
              />
              {importFileName && (
                <p className="mt-1 text-[11px] text-slate-500">
                  File dipilih: <span className="font-medium text-slate-700">{importFileName}</span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Mode Penggabungan Data Siswa
              </label>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as ExcelImportMode)}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="merge">
                  Gabung &amp; Perbarui Siswa (tetap pertahankan kelas lain)
                </option>
                <option value="replace-class">
                  Ganti Daftar Siswa Khusus pada Kelas yang Ada di File Excel
                </option>
                <option value="replace-all">Ganti Seluruh Data Siswa</option>
              </select>
            </div>
          </div>

          {isParsingExcel && (
            <p className="text-xs text-slate-500">Membaca file Excel...</p>
          )}

          {importError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {importError}
            </p>
          )}

          {parsedPreview.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-700">
                  Pratinjau Data Terbaca: <strong>{parsedPreview.length} siswa</strong> · Kelas
                  terdeteksi: <strong>{detectedClasses.join(', ')}</strong>
                </p>
                <button
                  type="button"
                  onClick={handleConfirmExcelImport}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Simpan &amp; Impor {parsedPreview.length} Siswa
                </button>
              </div>
              <div className="max-h-60 overflow-auto rounded-md border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 w-16">Nomor</th>
                      <th className="px-3 py-2">Nama Siswa</th>
                      <th className="px-3 py-2">Nomor Induk Siswa</th>
                      <th className="px-3 py-2">Kelas</th>
                      <th className="px-3 py-2 w-28">Jenis Kelamin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedPreview.map((row, idx) => (
                      <tr key={`${row.nis}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2 font-mono text-slate-500">{row.number}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.name}</td>
                        <td className="px-3 py-2 font-mono text-slate-700">{row.nis}</td>
                        <td className="px-3 py-2 font-medium text-teal-800">{row.className}</td>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {row.gender === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Live Daily Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Hadir (H)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-teal-700 tabular-nums">
            {summary.H}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Terlambat (T)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-800 tabular-nums">
            {summary.T}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Sakit (S)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums">
            {summary.S}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Izin (I)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-700 tabular-nums">
            {summary.I}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Alpha (A)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
            {summary.A}
          </p>
        </div>
      </div>

      {/* Date quick history per class */}
      {classAttendances.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs no-print">
          <span className="font-medium text-slate-500">
            Tanggal tercatat kelas {selectedClass}:
          </span>
          {classAttendances.map((att) => (
            <button
              key={att.id}
              type="button"
              onClick={() => setSelectedDate(att.date)}
              className={`rounded-md border px-2.5 py-1 font-mono transition-colors ${
                selectedDate === att.date
                  ? 'border-teal-700 bg-teal-50 text-teal-800 font-semibold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {att.date}
            </button>
          ))}
        </div>
      )}

      {/* Attendance Table */}
      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar Presensi Siswa — Kelas {selectedClass}
            </h2>
            <p className="text-xs text-slate-500 font-mono">
              Tanggal: {selectedDate} · Total Siswa: {activeStudents.length}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-14">Nomor</th>
                <th className="px-4 py-3 w-32">Nomor Induk Siswa</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3 w-24">Kelas</th>
                <th className="px-4 py-3 w-16">L/P</th>
                <th className="px-4 py-3">Status Kehadiran</th>
                <th className="px-4 py-3">Keterangan / Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeStudents.length > 0 ? (
                activeStudents.map((s, idx) => {
                  const currentStatus = getStatus(s.id);
                  const studentCls = getStudentClassName(s, db.profile);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {s.nis}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                      <td className="px-4 py-3 text-xs font-medium text-teal-800">{studentCls}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.gender}</td>
                      <td className="px-4 py-3">
                        <div className="inline-flex rounded-lg bg-slate-100 p-1 gap-1">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = currentStatus === opt.code;
                            const activeTone =
                              opt.code === 'H'
                                ? 'bg-teal-700 text-white'
                                : opt.code === 'A'
                                  ? 'bg-red-600 text-white'
                                  : opt.code === 'S'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-slate-800 text-white';
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                onClick={() => updateStudentStatus(s.id, opt.code)}
                                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                                  active ? activeTone : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={getNote(s.id)}
                          onChange={(e) => updateStudentStatus(s.id, currentStatus, e.target.value)}
                          placeholder="Catatan izin/sakit/terlambat..."
                          className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    <p className="font-medium text-slate-700">
                      Belum ada data siswa untuk kelas {selectedClass}.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Klik tombol <strong>Impor Excel Siswa</strong> di atas untuk mengunggah daftar
                      siswa kelas {selectedClass} (kolom: Nomor, Nama Siswa, Nomor Induk Siswa,
                      Kelas, Jenis Kelamin).
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Save & Recapitulation Action Bar */}
        <div className="no-print flex flex-col gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-600">
            {currentSheet ? (
              <span className="font-medium text-teal-700">
                Status: Daftar hadir kelas {selectedClass} tanggal {selectedDate} sudah tersimpan (
                {Object.keys(currentSheet.records).length} siswa tercatat).
              </span>
            ) : (
              <span>
                Status: Daftar hadir tanggal {selectedDate} belum disimpan secara resmi. Klik{' '}
                <strong>Simpan</strong> setelah mengisi status kehadiran.
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowRecap((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-50 whitespace-nowrap"
            >
              <BarChart3 className="h-4 w-4" />
              {showRecap ? 'Tutup Rekapitulasi' : 'Rekapitulasi'}
            </button>
            <button
              type="button"
              onClick={handleSaveDailyAttendance}
              disabled={activeStudents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              Simpan
            </button>
          </div>
        </div>
      </section>

      {/* Rekapitulasi Daftar Hadir Sesuai Kelas yang Dipilih */}
      {showRecap && (
        <section className="print-container rounded-lg border border-blue-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-blue-50/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rekapitulasi Daftar Hadir — Kelas {selectedClass}
              </h2>
              <p className="text-xs text-slate-500">
                Rekap kehadiran {activeStudents.length} siswa berdasarkan {classAttendances.length}{' '}
                hari presensi tercatat pada kelas {selectedClass}.
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={activeRecapMonth}
                onChange={(e) => setRecapMonth(e.target.value)}
                aria-label="Filter bulan rekapitulasi"
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700"
              >
                <option value="Semua">Semua Bulan Tercatat</option>
                {availableRecapMonths.map((m) => (
                  <option key={m} value={m}>
                    Bulan {m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportRecapCsv}
                disabled={activeStudents.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh CSV
              </button>
              <button
                type="button"
                onClick={() => triggerPrint(`Rekapitulasi Daftar Hadir - Kelas ${selectedClass}`)}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak Rekap
              </button>
              <button
                type="button"
                onClick={() => setShowRecap(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup rekapitulasi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3 w-14">Nomor</th>
                  <th className="px-4 py-3 w-32">Nomor Induk Siswa</th>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="px-4 py-3 w-20">Kelas</th>
                  <th className="px-4 py-3 text-right w-20">Hadir</th>
                  <th className="px-4 py-3 text-right w-24">Terlambat</th>
                  <th className="px-4 py-3 text-right w-20">Sakit</th>
                  <th className="px-4 py-3 text-right w-20">Izin</th>
                  <th className="px-4 py-3 text-right w-20">Alpha</th>
                  <th className="px-4 py-3 text-right w-24">Total Hari</th>
                  <th className="px-4 py-3 text-right w-28">Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeStudents.length > 0 ? (
                  activeStudents.map((s, idx) => {
                    const sum = summarizeStudentAttendance(s.id, classAttendances, recapMonthPrefix);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                          {s.nis}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                        <td className="px-4 py-3 text-xs font-medium text-teal-800">
                          {getStudentClassName(s, db.profile)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-teal-700 tabular-nums">
                          {sum.H}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {sum.T}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-amber-700 tabular-nums">
                          {sum.S}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {sum.I}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-700 tabular-nums">
                          {sum.A}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                          {sum.totalDays}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                            sum.percentage >= 90 ? 'text-teal-700' : 'text-amber-700'
                          }`}
                        >
                          {sum.percentage}%
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={11} className="px-4 py-8 text-center text-xs text-slate-500">
                      Belum ada data siswa pada kelas {selectedClass} untuk direkapitulasi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
