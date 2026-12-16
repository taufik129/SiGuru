import { ArrowRight, BookOpen, CalendarCheck2, ClipboardCheck, Users } from 'lucide-react';
import type { SchoolDatabase } from '../types.ts';
import { calculateFinalScore, summarizeStudentAttendance } from '../utils/calculations.ts';
import { getFilledTeachingClasses } from '../utils/profileHelpers.ts';

export type NavSectionId =
  | 'overview'
  | 'identity'
  | 'cp-tp-atp'
  | 'prota-promes'
  | 'rpp'
  | 'kokurikuler'
  | 'journal'
  | 'attendance'
  | 'kktp'
  | 'question-bank'
  | 'gradebook'
  | 'analysis'
  | 'remedial'
  | 'report-card'
  | 'students'
  | 'inventory'
  | 'monthly-attendance'
  | 'parent-logs'
  | 'settings-xampp';

interface OverviewDashboardProps {
  db: SchoolDatabase;
  onNavigate: (section: NavSectionId) => void;
}

export function OverviewDashboard({ db, onNavigate }: OverviewDashboardProps) {
  const activeStudents = db.students.filter((s) => s.status === 'Aktif');
  const semesterTps = db.tps.filter((t) => t.semester === db.profile.semester);
  const totalJpSemester = semesterTps.reduce((sum, tp) => sum + tp.jpAllocation, 0);

  const studentFinals = activeStudents.map((s) => {
    const row = db.scores.find((sc) => sc.studentId === s.id);
    return {
      student: s,
      finalScore: calculateFinalScore(row, db.profile.scoreWeights),
    };
  });

  const tuntasCount = studentFinals.filter((x) => x.finalScore >= db.profile.kktpThreshold).length;
  const classAvg =
    studentFinals.length > 0
      ? Math.round(
          (studentFinals.reduce((sum, x) => sum + x.finalScore, 0) / studentFinals.length) * 10,
        ) / 10
      : 0;
  const masteryRate =
    studentFinals.length > 0 ? Math.round((tuntasCount / studentFinals.length) * 100) : 0;

  const avgAttendancePct =
    activeStudents.length > 0
      ? Math.round(
          activeStudents.reduce(
            (sum, s) => sum + summarizeStudentAttendance(s.id, db.attendance).percentage,
            0,
          ) / activeStudents.length,
        )
      : 100;

  const pendingRemedials = db.remedials.filter((r) => !r.completed).length;
  const brokenInventory = db.inventory.filter((i) => i.condition !== 'Baik').length;

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {db.profile.schoolName} · Tahun Ajaran {db.profile.academicYear} · Semester{' '}
            {db.profile.semester}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Ikhtisar Administrasi Guru &amp; Wali Kelas
          </h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Seluruh dokumen perencanaan Kurikulum Merdeka untuk{' '}
            {getFilledTeachingClasses(db.profile).length} kelas diampu, jurnal mengajar, presensi,
            penilaian hasil belajar, hingga administrasi wali kelas{' '}
            {db.profile.homeroomClass || db.profile.className} terhubung dalam satu basis data
            terpadu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('identity')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Identitas Sekolah &amp; Guru
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rpp')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Buka RPP Mendalam
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gradebook')}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            Input Daftar Nilai
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4-Column Key Metric Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Perencanaan Semester {db.profile.semester}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {semesterTps.length} TP · {totalJpSemester} JP
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {db.rpps.length} RPP Mendalam · {db.kokurikuler.length} Modul Kokurikuler
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pelaksanaan &amp; Kehadiran</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {avgAttendancePct}% Hadir
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {db.journals.length} Jurnal Mengajar · {db.attendance.length} Pertemuan tercatat
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Ketuntasan KKTP ({db.profile.kktpThreshold})</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {masteryRate}% Tuntas
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rata-rata kelas <span className="font-mono tabular-nums">{classAvg}</span> ·{' '}
            {pendingRemedials} remedial berjalan
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Administrasi Wali Kelas {db.profile.className}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {activeStudents.length} Siswa Aktif
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {db.inventory.length} aset ({brokenInventory} perlu perbaikan) · {db.parentLogs.length} log ortu
          </p>
        </div>
      </div>

      {/* 4 Integrated Pillars Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pillar 1 */}
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <BookOpen className="h-4 w-4" />
                <span>01. Administrasi Pembelajaran</span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Kurikulum Merdeka &amp; Pembelajaran Mendalam
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cp-tp-atp')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Kelola ATP →
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('cp-tp-atp')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">CP, TP, dan Alur Tujuan Pembelajaran</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.cps.length} CP · {db.tps.length} TP
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('prota-promes')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Program Tahunan &amp; Program Semester</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.promes.length} jadwal TP
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rpp')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">RPP Pembelajaran Mendalam</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.rpps.length} dokumen
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kokurikuler')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Modul Kokurikuler Lintas Disiplin</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.kokurikuler.length} modul
              </span>
            </button>
          </div>
        </section>

        {/* Pillar 2 */}
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <CalendarCheck2 className="h-4 w-4" />
                <span>02. Pelaksanaan Pembelajaran</span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Agenda Mengajar &amp; Presensi Harian
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Catat Jurnal →
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {db.journals.slice(0, 3).map((j) => {
              const tp = db.tps.find((t) => t.id === j.tpId);
              return (
                <div
                  key={j.id}
                  className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{j.date}</span> · {j.lessonHour} ·{' '}
                      {tp?.code || 'Umum'}
                    </p>
                    <p className="text-sm font-medium text-slate-800">{j.topicSummary}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                    {j.presentCount} Hadir / {j.absentCount} Absen
                  </span>
                </div>
              );
            })}
            <div className="pt-2 flex gap-4">
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-medium text-slate-700 underline underline-offset-4 hover:text-teal-700"
              >
                Isi Presensi Hari Ini
              </button>
              <button
                type="button"
                onClick={() => onNavigate('monthly-attendance')}
                className="text-xs font-medium text-slate-700 underline underline-offset-4 hover:text-teal-700"
              >
                Lihat Rekap Bulanan
              </button>
            </div>
          </div>
        </section>

        {/* Pillar 3 */}
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <ClipboardCheck className="h-4 w-4" />
                <span>03. Penilaian &amp; Evaluasi Hasil Belajar</span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                KKTP, Bank Soal, Analisis &amp; Rapor Terintegrasi
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('report-card')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Cetak Rapor →
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('kktp')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">KKTP / KKM / KBM per TP</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Ambang {db.profile.kktpThreshold} · {db.kktps.length} rubrik
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('question-bank')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Kisi-Kisi &amp; Bank Soal Penilaian</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.questions.length} butir soal
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Analisis Hasil Penilaian</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.scores.length} nilai siswa tercatat
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('remedial')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Program Remedial &amp; Pengayaan</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.remedials.length} catatan tindak lanjut
              </span>
            </button>
          </div>
        </section>

        {/* Pillar 4 */}
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <Users className="h-4 w-4" />
                <span>04. Administrasi Wali Kelas</span>
              </div>
              <h2 className="text-base font-semibold text-slate-900">
                Peserta Didik, Inventaris &amp; Koordinasi Orang Tua
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Data Siswa →
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Buku Induk &amp; Data Peserta Didik</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {activeStudents.length} siswa aktif
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Buku Inventaris Sarana Kelas</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.inventory.length} jenis barang
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('parent-logs')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Log Koordinasi Orang Tua / Wali</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {db.parentLogs.filter((l) => l.status === 'Dalam Pemantauan').length} dalam pantauan
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings-xampp')}
              className="flex w-full items-center justify-between py-2.5 text-left hover:text-teal-700"
            >
              <span className="font-medium text-slate-800">Pengaturan &amp; Ekspor SQL XAMPP</span>
              <span className="font-mono text-xs text-slate-500">Siap phpMyAdmin</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
