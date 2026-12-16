import { Database, Download, RotateCcw, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { SchoolDatabase, SchoolProfile, Semester } from '../../types.ts';
import { downloadTextFile } from '../../utils/calculations.ts';
import {
  TEACHING_CLASS_SLOTS,
  TEACHING_GRADE_LEVEL_SLOTS,
  TEACHING_SUBJECT_SLOTS,
  normalizeFixedSlots,
  normalizeTeachingClasses,
} from '../../utils/profileHelpers.ts';
import { generateMysqlDump } from '../../utils/sqlExport.ts';

interface SettingsXamppProps {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
  onResetAll: () => void;
  onRestoreAll: (nextDb: SchoolDatabase) => void;
}

export function SettingsXamppModule({
  db,
  onUpdate,
  onResetAll,
  onRestoreAll,
}: SettingsXamppProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<string>('');

  const updateProfile = <K extends keyof SchoolProfile>(field: K, value: SchoolProfile[K]) => {
    onUpdate((prev) => ({
      ...prev,
      profile: { ...prev.profile, [field]: value },
    }));
  };

  const teachingSubjects = normalizeFixedSlots(
    db.profile.teachingSubjects,
    TEACHING_SUBJECT_SLOTS,
    db.profile.subject,
  );
  const teachingGradeLevels = normalizeFixedSlots(
    db.profile.teachingGradeLevels,
    TEACHING_GRADE_LEVEL_SLOTS,
    db.profile.gradeLevel,
  );
  const teachingClasses = normalizeTeachingClasses(
    db.profile.teachingClasses,
    db.profile.homeroomClass || db.profile.className,
  );

  const updateSubjectSlot = (idx: number, val: string) => {
    onUpdate((prev) => {
      const next = normalizeFixedSlots(
        prev.profile.teachingSubjects,
        TEACHING_SUBJECT_SLOTS,
        prev.profile.subject,
      );
      next[idx] = val;
      const firstFilled = next.find((s) => s.trim().length > 0)?.trim() || '';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingSubjects: next,
          subject: firstFilled || prev.profile.subject,
        },
      };
    });
  };

  const updateGradeSlot = (idx: number, val: string) => {
    onUpdate((prev) => {
      const next = normalizeFixedSlots(
        prev.profile.teachingGradeLevels,
        TEACHING_GRADE_LEVEL_SLOTS,
        prev.profile.gradeLevel,
      );
      next[idx] = val;
      const firstFilled = next.find((g) => g.trim().length > 0)?.trim() || '';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingGradeLevels: next,
          gradeLevel: firstFilled || prev.profile.gradeLevel,
        },
      };
    });
  };

  const updateHomeroom = (val: string) => {
    onUpdate((prev) => {
      const normalizedList = normalizeTeachingClasses(
        prev.profile.teachingClasses,
        prev.profile.className,
      );
      const firstFilled = normalizedList.find((c) => c.trim().length > 0)?.trim() || '';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          homeroomClass: val,
          className: val.trim() || firstFilled || prev.profile.className || 'VII-A',
        },
      };
    });
  };

  const updateClassSlot = (idx: number, val: string) => {
    onUpdate((prev) => {
      const next = normalizeTeachingClasses(
        prev.profile.teachingClasses,
        prev.profile.homeroomClass || prev.profile.className,
      );
      next[idx] = val;
      const firstFilled = next.find((c) => c.trim().length > 0)?.trim() || '';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingClasses: next,
          className: (prev.profile.homeroomClass || '').trim() || firstFilled || prev.profile.className,
        },
      };
    });
  };

  const handleDownloadSql = () => {
    const sql = generateMysqlDump(db);
    downloadTextFile('siguru_terpadu_xampp.sql', sql, 'application/sql;charset=utf-8;');
    setFeedback('File SQL XAMPP berhasil diunduh. Siap diimpor ke phpMyAdmin.');
  };

  const handleDownloadJson = () => {
    downloadTextFile(
      `backup-siguru-${db.profile.className}-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(db, null, 2),
      'application/json;charset=utf-8;',
    );
    setFeedback('Cadangan penuh (JSON) berhasil diunduh.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as SchoolDatabase;
      if (!parsed.profile || !Array.isArray(parsed.students) || !Array.isArray(parsed.tps)) {
        setFeedback('Format file JSON tidak sesuai dengan struktur SiGuru Terpadu.');
        return;
      }
      onRestoreAll(parsed);
      setFeedback('Data berhasil dipulihkan dari file cadangan.');
    } catch {
      setFeedback('Gagal membaca file JSON cadangan.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          Identitas Kop Dokumen, Tahun Ajaran &amp; Integrasi Database XAMPP / MySQL
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Pengaturan Sekolah &amp; Ekspor XAMPP
        </h1>
      </div>

      {feedback && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {feedback}
        </div>
      )}

      {/* Identitas Sekolah & Guru */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
          Identitas Sekolah, Mata Pelajaran &amp; Wali Kelas
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama Sekolah</label>
            <input
              type="text"
              value={db.profile.schoolName}
              onChange={(e) => updateProfile('schoolName', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">NPSN</label>
            <input
              type="text"
              value={db.profile.npsn}
              onChange={(e) => updateProfile('npsn', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Alamat Sekolah</label>
            <input
              type="text"
              value={db.profile.address}
              onChange={(e) => updateProfile('address', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tahun Ajaran</label>
            <input
              type="text"
              value={db.profile.academicYear}
              onChange={(e) => updateProfile('academicYear', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Semester Aktif</label>
            <select
              value={db.profile.semester}
              onChange={(e) => updateProfile('semester', e.target.value as Semester)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Fase</label>
            <input
              type="text"
              value={db.profile.phase}
              onChange={(e) => updateProfile('phase', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kelas Sebagai Wali Kelas
            </label>
            <input
              type="text"
              value={db.profile.homeroomClass ?? db.profile.className}
              onChange={(e) => updateHomeroom(e.target.value)}
              placeholder="Mis. VII-A"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Guru / Wali Kelas
            </label>
            <input
              type="text"
              value={db.profile.teacherName}
              onChange={(e) => updateProfile('teacherName', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">NIP Guru</label>
            <input
              type="text"
              value={db.profile.teacherNip}
              onChange={(e) => updateProfile('teacherNip', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Kepala Sekolah
            </label>
            <input
              type="text"
              value={db.profile.principalName}
              onChange={(e) => updateProfile('principalName', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {teachingSubjects.map((subj, idx) => (
              <div key={`settings-subj-${idx + 1}`}>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  Mata Pelajaran {idx + 1}
                </label>
                <input
                  type="text"
                  value={subj}
                  onChange={(e) => updateSubjectSlot(idx, e.target.value)}
                  placeholder={`Mata Pelajaran ${idx + 1}`}
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {teachingGradeLevels.map((grade, idx) => (
              <div key={`settings-grade-${idx + 1}`}>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  Jenjang / Kelas {idx + 1}
                </label>
                <input
                  type="text"
                  value={grade}
                  onChange={(e) => updateGradeSlot(idx, e.target.value)}
                  placeholder={`Jenjang / Kelas ${idx + 1}`}
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-slate-100 pt-4 space-y-2.5">
          <p className="text-xs font-medium text-slate-700">
            Kelas yang Diampu ({TEACHING_CLASS_SLOTS} Kolom — Mengajar Banyak Kelas)
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
            {teachingClasses.map((cls, idx) => (
              <div key={`settings-cls-${idx + 1}`}>
                <label className="block text-[11px] text-slate-500 mb-0.5">Kelas {idx + 1}</label>
                <input
                  type="text"
                  value={cls}
                  onChange={(e) => updateClassSlot(idx, e.target.value)}
                  placeholder={`Kelas ${idx + 1}`}
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* XAMPP / MySQL Integration & Backup */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-1 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
            <Database className="h-4 w-4" />
            <span>Dukungan Web Server Lokal (XAMPP / MySQL)</span>
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            Ekspor Skema MySQL (.sql) &amp; Cadangan Data Sekolah
          </h2>
          <p className="text-xs text-slate-600">
            Unduh skema relasional MySQL beserta seluruh data aktif untuk langsung diimpor ke
            phpMyAdmin pada server XAMPP sekolah, atau ekspor hasil build statis ke folder{' '}
            <code className="font-mono text-slate-800">htdocs</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadSql}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
          >
            <Download className="h-4 w-4" />
            Unduh SQL MySQL untuk XAMPP (.sql)
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Cadangkan Data (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Pulihkan dari JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset ke Data Contoh
          </button>
        </div>

        <div className="rounded-md bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 space-y-1.5">
          <p className="font-semibold text-slate-900">
            Langkah Ringkas Instalasi di Server Lokal / XAMPP Sekolah:
          </p>
          <ol className="list-decimal pl-4 space-y-1">
            <li>
              Klik <strong>Unduh SQL MySQL untuk XAMPP</strong> lalu buka{' '}
              <code className="font-mono">http://localhost/phpmyadmin</code> dan impor file{' '}
              <code className="font-mono">siguru_terpadu_xampp.sql</code>.
            </li>
            <li>
              Untuk menjalankan antarmuka web di Apache XAMPP, jalankan{' '}
              <code className="font-mono">npm run build</code> dan salin isi folder{' '}
              <code className="font-mono">dist/</code> ke{' '}
              <code className="font-mono">C:\xampp\htdocs\siguru\</code>, atau jalankan server
              Node.js langsung (<code className="font-mono">npm start</code>) di jaringan lokal
              sekolah.
            </li>
          </ol>
        </div>
      </section>
    </div>
  );
}
