import { Award, CheckCircle2, Plus, Printer, Trash2, Wand2 } from 'lucide-react';
import { useState } from 'react';
import type {
  RemedialEnrichmentRecord,
  ReportCardExtra,
  SchoolDatabase,
  StudentAchievement,
} from '../../types.ts';
import { requestAiGeneration } from '../../utils/aiAssist.ts';
import {
  calculateFinalScore,
  generateAutoReportDescription,
  getScorePredicate,
  summarizeStudentAttendance,
} from '../../utils/calculations.ts';
import { triggerPrint } from '../../utils/printHelper.ts';
import {
  getFilledTeachingClasses,
  getStudentClassName,
  isSameClassName,
} from '../../utils/profileHelpers.ts';
import { AiGenerateButton } from '../AiGenerateButton.tsx';

interface EvaluationReportProps {
  section: 'analysis' | 'remedial' | 'report-card';
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}

export function EvaluationReportModule({ section, db, onUpdate }: EvaluationReportProps) {
  if (section === 'analysis') {
    return <AnalysisView db={db} />;
  }
  if (section === 'remedial') {
    return <RemedialEnrichmentView db={db} onUpdate={onUpdate} />;
  }
  return <ReportCardView db={db} onUpdate={onUpdate} />;
}

/* ============================================================================
 * 3D. ANALISIS HASIL PENILAIAN
 * ============================================================================ */
function AnalysisView({ db }: { db: SchoolDatabase }) {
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

  const [selectedClassState, setSelectedClassState] = useState<string>(defaultClass);
  const allAvailableClasses = [...identityClasses, ...studentImportedClasses];
  const selectedClass =
    selectedClassState === 'Semua'
      ? 'Semua'
      : allAvailableClasses.find((c) => isSameClassName(c, selectedClassState)) ||
        allAvailableClasses[0] ||
        defaultClass;

  const activeStudents = db.students.filter((s) => {
    if (s.status !== 'Aktif') return false;
    if (selectedClass === 'Semua') return true;
    return isSameClassName(getStudentClassName(s, db.profile), selectedClass);
  });

  const computedScores = activeStudents.map((s) => {
    const row = db.scores.find((sc) => sc.studentId === s.id) || {
      studentId: s.id,
      formatif: 0,
      tugas: 0,
      praktik: 0,
      sumatifUh: 0,
      sts: 0,
      sas: 0,
    };
    const finalScore = calculateFinalScore(row, db.profile.scoreWeights);
    const predicate = getScorePredicate(finalScore, db.profile.kktpThreshold);
    const studentClass = getStudentClassName(s, db.profile);
    return { student: s, studentClass, row, finalScore, predicate };
  });

  const total = computedScores.length;
  const tuntasList = computedScores.filter((x) => x.finalScore >= db.profile.kktpThreshold);
  const remedialList = computedScores.filter((x) => x.finalScore < db.profile.kktpThreshold);
  const avg =
    total > 0
      ? Math.round((computedScores.reduce((a, b) => a + b.finalScore, 0) / total) * 10) / 10
      : 0;
  const maxVal = total > 0 ? Math.max(...computedScores.map((x) => x.finalScore)) : 0;
  const minVal = total > 0 ? Math.min(...computedScores.map((x) => x.finalScore)) : 0;
  const classicalMastery = total > 0 ? Math.round((tuntasList.length / total) * 100) : 0;

  const intervals = [
    { label: '0 – 54', count: computedScores.filter((x) => x.finalScore < 55).length },
    {
      label: `55 – ${db.profile.kktpThreshold - 1}`,
      count: computedScores.filter(
        (x) => x.finalScore >= 55 && x.finalScore < db.profile.kktpThreshold,
      ).length,
    },
    {
      label: `${db.profile.kktpThreshold} – 87`,
      count: computedScores.filter(
        (x) => x.finalScore >= db.profile.kktpThreshold && x.finalScore < 88,
      ).length,
    },
    { label: '88 – 100', count: computedScores.filter((x) => x.finalScore >= 88).length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {db.profile.subject} · {selectedClass === 'Semua' ? 'Semua Kelas' : `Kelas ${selectedClass}`}{' '}
            · Tersinkron Langsung dengan Daftar Nilai Siswa
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Analisis Hasil Penilaian
          </h1>
        </div>
        <div className="flex flex-wrap items-end gap-2.5 no-print shrink-0">
          <div>
            <label
              htmlFor="analysis-class-select"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              Kelas
            </label>
            <select
              id="analysis-class-select"
              value={selectedClass}
              onChange={(e) => setSelectedClassState(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-teal-600 focus:outline-none min-w-[140px]"
            >
              <optgroup label="Kelas Sesuai Identitas Sekolah & Guru">
                {identityClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </optgroup>
              {studentImportedClasses.length > 0 && (
                <optgroup label="Kelas Tambahan (Data Presensi / Impor)">
                  {studentImportedClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="Semua">Semua Kelas</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => triggerPrint(`Analisis Hasil Penilaian - ${selectedClass}`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Daya Serap Klasikal</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
              {classicalMastery}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {tuntasList.length} dari {total} siswa tuntas
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Rata-Rata Kelas</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {avg.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Ambang KKTP: {db.profile.kktpThreshold}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Rentang Nilai</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {minVal.toFixed(1)} – {maxVal.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Terendah hingga tertinggi</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Perlu Remedial</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {remedialList.length} Siswa
            </p>
            <p className="mt-1 text-xs text-slate-500">Di bawah KKTP {db.profile.kktpThreshold}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Distribution Chart */}
          <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Distribusi Capaian Interval Nilai
            </h2>
            <div className="space-y-3">
              {intervals.map((iv) => {
                const pct = total > 0 ? Math.round((iv.count / total) * 100) : 0;
                return (
                  <div key={iv.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono font-medium text-slate-700">{iv.label}</span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {iv.count} siswa ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded bg-slate-100">
                      <div
                        className="h-full rounded bg-teal-700 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tindak Lanjut */}
          <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Pemetaan Tindak Lanjut Otomatis
            </h2>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs font-semibold text-amber-700 mb-1">
                  Daftar Siswa Perlu Remedial ({remedialList.length})
                </p>
                {remedialList.length > 0 ? (
                  <ul className="divide-y divide-slate-100">
                    {remedialList.map((item) => (
                      <li key={item.student.id} className="flex justify-between py-1.5">
                        <span className="text-slate-800">
                          {item.student.name}{' '}
                          <span className="font-mono text-xs text-slate-400">
                            ({item.studentClass})
                          </span>
                        </span>
                        <span className="font-mono font-semibold text-amber-700 tabular-nums">
                          {item.finalScore.toFixed(1)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    {total > 0
                      ? 'Seluruh siswa telah mencapai KKTP.'
                      : 'Belum ada data siswa pada kelas ini.'}
                  </p>
                )}
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-semibold text-teal-700 mb-1">
                  Kandidat Pengayaan (&ge; 88)
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {computedScores
                    .filter((x) => x.finalScore >= 88)
                    .map((x) => `${x.student.name} (${x.finalScore.toFixed(1)})`)
                    .join(', ') || 'Belum ada siswa mencapai rentang 88–100.'}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Rincian Nilai Siswa Tersinkron dari Daftar Nilai Siswa */}
        <section className="print-container rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rekap Analisis Nilai Siswa (Sumber: Daftar Nilai Siswa)
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan nilai komponen dan capaian KKTP berdasarkan input pada menu Daftar Nilai
                Siswa.
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-600">
              Total: {total} siswa
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-3 py-3 w-10">No</th>
                  <th className="px-3 py-3 min-w-[180px]">Nama Peserta Didik</th>
                  <th className="px-3 py-3 w-24">Kelas</th>
                  <th className="px-2 py-3 text-right">Formatif</th>
                  <th className="px-2 py-3 text-right">Tugas</th>
                  <th className="px-2 py-3 text-right">Praktik</th>
                  <th className="px-2 py-3 text-right">Sumatif UH</th>
                  <th className="px-2 py-3 text-right">STS</th>
                  <th className="px-2 py-3 text-right">SAS</th>
                  <th className="px-3 py-3 text-right">Nilai Akhir</th>
                  <th className="px-3 py-3 min-w-[160px]">Status KKTP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {computedScores.map((item, idx) => {
                  const toneClass =
                    item.predicate.tone === 'emerald'
                      ? 'text-teal-700'
                      : item.predicate.tone === 'amber'
                        ? 'text-amber-700'
                        : 'text-red-700';
                  return (
                    <tr key={item.student.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-900">{item.student.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">{item.student.nis}</p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-medium text-slate-700">
                        {item.studentClass}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.row.formatif}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.row.tugas}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.row.praktik}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.row.sumatifUh}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.row.sts}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {item.row.sas}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.finalScore.toFixed(1)}
                      </td>
                      <td className={`px-3 py-2.5 text-xs font-medium ${toneClass}`}>
                        {item.predicate.label}
                      </td>
                    </tr>
                  );
                })}
                {computedScores.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-4 py-10 text-center text-xs text-slate-500">
                      Belum ada data siswa aktif pada kelas ini. Pastikan data siswa tersedia di
                      Presensi Siswa dan nilainya telah diinput pada Daftar Nilai Siswa.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3E. PROGRAM & CATATAN REMEDIAL SERTA PENGAYAAN
 * ============================================================================ */
function RemedialEnrichmentView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const activeStudents = db.students.filter((s) => s.status === 'Aktif');
  const [studentId, setStudentId] = useState(activeStudents[0]?.id || '');
  const [tpId, setTpId] = useState(db.tps[0]?.id || '');
  const [type, setType] = useState<'Remedial' | 'Pengayaan'>('Remedial');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState('Bimbingan Individu & Latihan Terbimbing');
  const [initialScore, setInitialScore] = useState(65);
  const [finalScore, setFinalScore] = useState(76);
  const [notes, setNotes] = useState('');

  const belowKktpStudents = activeStudents
    .map((s) => {
      const row = db.scores.find((sc) => sc.studentId === s.id);
      const na = calculateFinalScore(row, db.profile.scoreWeights);
      return { student: s, score: na };
    })
    .filter((x) => x.score < db.profile.kktpThreshold);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const rec: RemedialEnrichmentRecord = {
      id: `rem-${Date.now()}`,
      studentId,
      tpId,
      type,
      date,
      method: method.trim(),
      initialScore: Number(initialScore) || 0,
      finalScore: Number(finalScore) || 0,
      notes: notes.trim() || '-',
      completed: Number(finalScore) >= db.profile.kktpThreshold,
    };
    onUpdate((prev) => ({ ...prev, remedials: [rec, ...prev.remedials] }));
    setNotes('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Tindak Lanjut Evaluasi · Ambang KKTP {db.profile.kktpThreshold}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Program &amp; Catatan Remedial serta Pengayaan
          </h1>
        </div>
        <button
          type="button"
          onClick={() => triggerPrint('Program Remedial & Pengayaan')}
          className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" />
          Cetak Program
        </button>
      </div>

      {/* Auto-Detected Students Needing Remedial */}
      {belowKktpStudents.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-amber-800">
              Deteksi Otomatis dari Daftar Nilai: {belowKktpStudents.length} Siswa di Bawah KKTP (
              {db.profile.kktpThreshold})
            </p>
            <p className="text-xs text-slate-700">
              {belowKktpStudents.map((x) => `${x.student.name} (${x.score})`).join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const first = belowKktpStudents[0];
              if (first) {
                setStudentId(first.student.id);
                setType('Remedial');
                setInitialScore(first.score);
                setFinalScore(db.profile.kktpThreshold);
              }
            }}
            className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50 whitespace-nowrap"
          >
            Isi Form untuk Siswa Pertama
          </button>
        </div>
      )}

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 no-print"
      >
        <h2 className="text-sm font-semibold text-slate-900">Catat Layanan Remedial / Pengayaan</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Peserta Didik</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              {activeStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Program</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'Remedial' | 'Pengayaan')}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="Remedial">Remedial</option>
              <option value="Pengayaan">Pengayaan</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">TP Terkait</label>
            <select
              value={tpId}
              onChange={(e) => setTpId(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              {db.tps.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Awal</label>
              <input
                type="number"
                value={initialScore}
                onChange={(e) => setInitialScore(Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 px-2 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Akhir</label>
              <input
                type="number"
                value={finalScore}
                onChange={(e) => setFinalScore(Number(e.target.value))}
                className="w-full rounded-md border border-slate-200 px-2 py-2 font-mono text-sm"
              />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Bentuk / Metode Pelaksanaan
            </label>
            <input
              type="text"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Catatan Perkembangan Guru
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hasil observasi & rekomendasi..."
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
            Simpan Catatan
          </button>
        </div>
      </form>

      {/* Records Table */}
      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">Jenis &amp; TP</th>
                <th className="px-4 py-3">Bentuk Layanan &amp; Catatan</th>
                <th className="px-4 py-3 text-right">Awal → Akhir</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 w-12 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.remedials.map((r) => {
                const st = db.students.find((s) => s.id === r.studentId);
                const tp = db.tps.find((t) => t.id === r.tpId);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.date}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{st?.name || '-'}</td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`font-semibold ${
                          r.type === 'Remedial' ? 'text-amber-700' : 'text-teal-700'
                        }`}
                      >
                        {r.type}
                      </span>{' '}
                      · <span className="font-mono text-slate-600">{tp?.code || '-'}</span>
                    </td>
                    <td className="px-4 py-3 space-y-0.5 text-xs">
                      <p className="font-medium text-slate-800">{r.method}</p>
                      <p className="text-slate-600">{r.notes}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {r.initialScore} → <strong className="text-slate-900">{r.finalScore}</strong>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            remedials: prev.remedials.map((item) =>
                              item.id === r.id ? { ...item, completed: !item.completed } : item,
                            ),
                          }))
                        }
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          r.completed ? 'text-teal-700' : 'text-amber-700'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {r.completed ? 'Selesai' : 'Proses'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            remedials: prev.remedials.filter((item) => item.id !== r.id),
                          }))
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
 * 3F. PENGISIAN BUKU RAPOR & REKAPITULASI PRESTASI SISWA
 * ============================================================================ */
function ReportCardView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [tab, setTab] = useState<'rapor' | 'prestasi'>('rapor');
  const activeStudents = db.students.filter((s) => s.status === 'Aktif');
  const [selectedStudentId, setSelectedStudentId] = useState(activeStudents[0]?.id || '');

  const student = activeStudents.find((s) => s.id === selectedStudentId) || activeStudents[0];
  const scoreRow = student ? db.scores.find((sc) => sc.studentId === student.id) : undefined;
  const finalScore = calculateFinalScore(scoreRow, db.profile.scoreWeights);
  const pred = getScorePredicate(finalScore, db.profile.kktpThreshold);
  const attSummary = student
    ? summarizeStudentAttendance(student.id, db.attendance)
    : { H: 0, S: 0, I: 0, A: 0, T: 0, totalDays: 0, percentage: 100 };

  const existingExtra = student
    ? db.reportExtras.find((re) => re.studentId === student.id)
    : undefined;

  const autoDescription = student
    ? generateAutoReportDescription(
        student.name,
        finalScore,
        db.profile.kktpThreshold,
        db.tps,
        db.profile.semester,
      )
    : '';

  const effectiveExtra: ReportCardExtra = existingExtra || {
    studentId: student?.id || '',
    customDescription: autoDescription,
    kokurikulerNote:
      'Menunjukkan perkembangan baik pada dimensi Kolaborasi dan Penalaran Kritis.',
    homeroomNote: 'Terus tingkatkan semangat belajar dan kedisiplinan di sekolah.',
    extracurriculars: [{ name: 'Pramuka', predicate: 'Baik', description: 'Aktif mengikuti latihan rutin.' }],
  };

  const upsertReportExtra = (patch: Partial<ReportCardExtra>) => {
    if (!student) return;
    onUpdate((prev) => {
      const exists = prev.reportExtras.some((r) => r.studentId === student.id);
      if (!exists) {
        return {
          ...prev,
          reportExtras: [...prev.reportExtras, { ...effectiveExtra, studentId: student.id, ...patch }],
        };
      }
      return {
        ...prev,
        reportExtras: prev.reportExtras.map((r) =>
          r.studentId === student.id ? { ...r, ...patch } : r,
        ),
      };
    });
  };

  const [aiRaporLoading, setAiRaporLoading] = useState(false);
  const [aiRaporError, setAiRaporError] = useState('');

  const handleGenerateAiRapor = async () => {
    if (!student) return;
    setAiRaporLoading(true);
    setAiRaporError('');
    try {
      const semTps = db.tps
        .filter((t) => t.semester === db.profile.semester)
        .map((t) => `${t.code}: ${t.materialTopic}`);
      const res = await requestAiGeneration<{
        customDescription: string;
        kokurikulerNote: string;
        homeroomNote: string;
      }>('rapor_description', {
        studentName: student.name,
        subject: db.profile.subject,
        gradeLevel: db.profile.gradeLevel,
        semester: db.profile.semester,
        finalScore,
        kktpThreshold: db.profile.kktpThreshold,
        attendance: attSummary,
        topics: semTps,
      });
      upsertReportExtra({
        customDescription: res.customDescription,
        kokurikulerNote: res.kokurikulerNote,
        homeroomNote: res.homeroomNote,
      });
    } catch (err) {
      setAiRaporError(err instanceof Error ? err.message : 'Gagal menghasilkan deskripsi rapor AI.');
    } finally {
      setAiRaporLoading(false);
    }
  };

  // Prestasi form state
  const [achStudentId, setAchStudentId] = useState(activeStudents[0]?.id || '');
  const [achTitle, setAchTitle] = useState('');
  const [achCat, setAchCat] = useState<StudentAchievement['category']>('Akademik');
  const [achLevel, setAchLevel] = useState<StudentAchievement['level']>('Kabupaten/Kota');
  const [achRank, setAchRank] = useState('Juara 1');
  const [achOrganizer, setAchOrganizer] = useState('');

  const handleAddAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!achTitle.trim()) return;
    const ach: StudentAchievement = {
      id: `ach-${Date.now()}`,
      studentId: achStudentId,
      category: achCat,
      title: achTitle.trim(),
      level: achLevel,
      rank: achRank.trim(),
      date: new Date().toISOString().slice(0, 10),
      organizer: achOrganizer.trim() || db.profile.schoolName,
    };
    onUpdate((prev) => ({ ...prev, achievements: [ach, ...prev.achievements] }));
    setAchTitle('');
    setAchOrganizer('');
  };

  const rankingList = [...activeStudents]
    .map((s) => {
      const sc = db.scores.find((row) => row.studentId === s.id);
      return {
        student: s,
        finalScore: calculateFinalScore(sc, db.profile.scoreWeights),
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Integrasi Nilai Akhir, Deskripsi TP, Kokurikuler &amp; Kehadiran
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Buku Rapor / Laporan Hasil Belajar &amp; Rekap Prestasi
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('rapor')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'rapor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Pengisian &amp; Cetak Rapor
            </button>
            <button
              type="button"
              onClick={() => setTab('prestasi')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'prestasi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Rekapitulasi Prestasi
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              triggerPrint(
                tab === 'rapor' && student
                  ? `Buku Rapor - ${student.name}`
                  : 'Rekapitulasi Prestasi Siswa',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      {tab === 'rapor' && student && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Left Editor Panel */}
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 no-print">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Pilih Peserta Didik
              </label>
              <select
                value={student.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-medium"
              >
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nis} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs font-medium text-slate-600">
                  Deskripsi Capaian Kompetensi
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => upsertReportExtra({ customDescription: autoDescription })}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    <Wand2 className="h-3 w-3" />
                    Template
                  </button>
                  <AiGenerateButton
                    size="xs"
                    label="Generate AI"
                    loading={aiRaporLoading}
                    onClick={handleGenerateAiRapor}
                  />
                </div>
              </div>
              {aiRaporError && (
                <p className="mb-2 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                  {aiRaporError}
                </p>
              )}
              <textarea
                rows={4}
                value={effectiveExtra.customDescription || autoDescription}
                onChange={(e) => upsertReportExtra({ customDescription: e.target.value })}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-xs leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Catatan Capaian Kokurikuler
              </label>
              <textarea
                rows={2}
                value={effectiveExtra.kokurikulerNote}
                onChange={(e) => upsertReportExtra({ kokurikulerNote: e.target.value })}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Catatan Wali Kelas
              </label>
              <textarea
                rows={2}
                value={effectiveExtra.homeroomNote}
                onChange={(e) => upsertReportExtra({ homeroomNote: e.target.value })}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Right Formal Printable Report Card */}
          <article className="xl:col-span-2 print-container rounded-lg border border-slate-200 bg-white p-8 space-y-6">
            <div className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                {db.profile.schoolName} · NPSN {db.profile.npsn}
              </p>
              <h2 className="text-lg font-bold text-slate-900">
                LAPORAN HASIL BELAJAR PESERTA DIDIK (RAPOR)
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Peserta Didik</span>
                <span className="font-semibold text-slate-900">{student.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kelas / Fase</span>
                <span className="font-semibold text-slate-900">
                  {db.profile.className} ({db.profile.phase})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">NIS / NISN</span>
                <span className="font-mono text-slate-900">
                  {student.nis} / {student.nisn}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Semester / Tahun Ajaran</span>
                <span className="text-slate-900">
                  {db.profile.semester} · {db.profile.academicYear}
                </span>
              </div>
            </div>

            {/* Nilai Intrakurikuler */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                A. Capaian Intrakurikuler
              </h3>
              <table className="w-full border border-slate-300 text-xs">
                <thead className="bg-slate-50 text-slate-700 border-b border-slate-300">
                  <tr>
                    <th className="border-r border-slate-300 px-3 py-2 text-left w-36">
                      Mata Pelajaran
                    </th>
                    <th className="border-r border-slate-300 px-3 py-2 text-right w-20">
                      Nilai Akhir
                    </th>
                    <th className="px-3 py-2 text-left">Capaian Kompetensi</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border-r border-slate-300 px-3 py-3 font-medium text-slate-900 align-top">
                      {db.profile.subject}
                    </td>
                    <td className="border-r border-slate-300 px-3 py-3 text-right font-mono text-sm font-bold text-slate-900 tabular-nums align-top">
                      {finalScore.toFixed(0)}
                      <div className="text-[10px] font-normal text-slate-500">{pred.label}</div>
                    </td>
                    <td className="px-3 py-3 text-slate-800 leading-relaxed align-top">
                      {effectiveExtra.customDescription || autoDescription}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Kokurikuler & Ekstrakurikuler */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  B. Projek Kokurikuler
                </h3>
                <div className="rounded border border-slate-300 p-3 text-xs text-slate-800 leading-relaxed">
                  {effectiveExtra.kokurikulerNote}
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  C. Ketidakhadiran (Terekap Otomatis)
                </h3>
                <table className="w-full border border-slate-300 text-xs">
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="px-3 py-1.5">Sakit</td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {attSummary.S} hari
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="px-3 py-1.5">Izin</td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {attSummary.I} hari
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5">Tanpa Keterangan (Alpha)</td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {attSummary.A} hari
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Catatan Wali Kelas */}
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                D. Catatan Wali Kelas
              </h3>
              <div className="rounded border border-slate-300 p-3 text-xs text-slate-800">
                {effectiveExtra.homeroomNote}
              </div>
            </div>

            {/* Tanda Tangan */}
            <div className="grid grid-cols-3 gap-4 pt-6 text-xs print-break-inside-avoid">
              <div className="space-y-10">
                <p className="text-slate-700">Orang Tua / Wali</p>
                <p className="font-semibold underline text-slate-900">{student.parentName}</p>
              </div>
              <div className="space-y-10 text-center">
                <p className="text-slate-700">Mengetahui, Kepala Sekolah</p>
                <div>
                  <p className="font-semibold underline text-slate-900">{db.profile.principalName}</p>
                  <p className="font-mono text-[11px] text-slate-500">NIP. {db.profile.principalNip}</p>
                </div>
              </div>
              <div className="space-y-10 text-right">
                <p className="text-slate-700">Wali Kelas {db.profile.className}</p>
                <div>
                  <p className="font-semibold underline text-slate-900">{db.profile.teacherName}</p>
                  <p className="font-mono text-[11px] text-slate-500">NIP. {db.profile.teacherNip}</p>
                </div>
              </div>
            </div>
          </article>
        </div>
      )}

      {tab === 'prestasi' && (
        <div className="space-y-6">
          {/* Academic Rank Summary */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Rekapitulasi Peringkat Akademik Kelas {db.profile.className}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-3 w-20">Peringkat</th>
                    <th className="px-4 py-3 w-28">NIS</th>
                    <th className="px-4 py-3">Nama Peserta Didik</th>
                    <th className="px-4 py-3 text-right">Nilai Akhir</th>
                    <th className="px-4 py-3">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rankingList.map((item, idx) => {
                    const p = getScorePredicate(item.finalScore, db.profile.kktpThreshold);
                    return (
                      <tr key={item.student.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-teal-700 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                          {item.student.nis}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {item.student.name}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {item.finalScore.toFixed(1)}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">{p.label}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Add Achievement */}
          <form
            onSubmit={handleAddAchievement}
            className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 no-print"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Catat Prestasi Lomba / Penghargaan Siswa
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
              <select
                value={achStudentId}
                onChange={(e) => setAchStudentId(e.target.value)}
                className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={achCat}
                onChange={(e) => setAchCat(e.target.value as StudentAchievement['category'])}
                className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Akademik">Akademik</option>
                <option value="Non-Akademik">Non-Akademik</option>
                <option value="Kokurikuler">Kokurikuler</option>
              </select>
              <select
                value={achLevel}
                onChange={(e) => setAchLevel(e.target.value as StudentAchievement['level'])}
                className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Sekolah">Sekolah</option>
                <option value="Kecamatan">Kecamatan</option>
                <option value="Kabupaten/Kota">Kabupaten/Kota</option>
                <option value="Provinsi">Provinsi</option>
                <option value="Nasional">Nasional</option>
              </select>
              <input
                type="text"
                value={achRank}
                onChange={(e) => setAchRank(e.target.value)}
                placeholder="Juara / Peringkat"
                className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={achOrganizer}
                onChange={(e) => setAchOrganizer(e.target.value)}
                placeholder="Penyelenggara"
                className="rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-3">
              <input
                type="text"
                required
                value={achTitle}
                onChange={(e) => setAchTitle(e.target.value)}
                placeholder="Nama Kejuaraan / Penghargaan..."
                className="flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Simpan Prestasi
              </button>
            </div>
          </form>

          {/* Achievements List */}
          <section className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
            {db.achievements.map((ach) => {
              const st = db.students.find((s) => s.id === ach.studentId);
              return (
                <div key={ach.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="flex items-start gap-3">
                    <Award className="h-5 w-5 text-teal-700 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-slate-900">
                        {ach.title} — <span className="text-teal-700">{ach.rank}</span>
                      </p>
                      <p className="text-xs text-slate-600">
                        {st?.name || '-'} · {ach.category} · Tingkat {ach.level} ·{' '}
                        {ach.organizer} (<span className="font-mono">{ach.date}</span>)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        achievements: prev.achievements.filter((a) => a.id !== ach.id),
                      }))
                    }
                    className="no-print text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
