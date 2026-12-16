import { CheckCircle2 } from 'lucide-react';
import type { SchoolDatabase, SchoolProfile, Semester } from '../../types.ts';
import {
  TEACHING_CLASS_SLOTS,
  TEACHING_GRADE_LEVEL_SLOTS,
  TEACHING_SUBJECT_SLOTS,
  getFilledTeachingClasses,
  getFilledTeachingGradeLevels,
  getFilledTeachingSubjects,
  normalizeFixedSlots,
  normalizeTeachingClasses,
} from '../../utils/profileHelpers.ts';

interface IdentityModuleProps {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}

const FASE_OPTIONS = [
  'Fase A (Kelas I–II SD)',
  'Fase B (Kelas III–IV SD)',
  'Fase C (Kelas V–VI SD)',
  'Fase D (Kelas VII–IX SMP)',
  'Fase E (Kelas X SMA/SMK)',
  'Fase F (Kelas XI–XII SMA/SMK)',
];

const CLASS_PLACEHOLDERS = [
  'VII-A',
  'VII-B',
  'VII-C',
  'VII-D',
  'VII-E',
  'VII-F',
  'VIII-A',
  'VIII-B',
  'VIII-C',
  'VIII-D',
  'VIII-E',
  'IX-A',
  'IX-B',
  'IX-C',
  'IX-D',
];

export function IdentityModule({ db, onUpdate }: IdentityModuleProps) {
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
  const filledSubjects = getFilledTeachingSubjects(db.profile);
  const filledGradeLevels = getFilledTeachingGradeLevels(db.profile);
  const filledClasses = getFilledTeachingClasses(db.profile);
  const homeroomClass = (db.profile.homeroomClass ?? db.profile.className ?? '').trim();

  const updateProfile = <K extends keyof SchoolProfile>(field: K, value: SchoolProfile[K]) => {
    if (field === 'phase' || field === 'subject' || field === 'gradeLevel') {
      try {
        window.localStorage.removeItem('siguru_cp_inputs_v1');
      } catch {
        // Ignore storage errors
      }
    }
    onUpdate((prev) => ({
      ...prev,
      profile: { ...prev.profile, [field]: value },
    }));
  };

  const updateTeachingSubjectSlot = (slotIndex: number, value: string) => {
    try {
      window.localStorage.removeItem('siguru_cp_inputs_v1');
    } catch {
      // Ignore storage errors
    }
    onUpdate((prev) => {
      const nextSubjects = normalizeFixedSlots(
        prev.profile.teachingSubjects,
        TEACHING_SUBJECT_SLOTS,
        prev.profile.subject,
      );
      nextSubjects[slotIndex] = value;
      const firstSubject = nextSubjects.find((s) => s.trim().length > 0)?.trim() || '';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingSubjects: nextSubjects,
          subject: firstSubject || prev.profile.subject,
        },
      };
    });
  };

  const updateTeachingGradeSlot = (slotIndex: number, value: string) => {
    try {
      window.localStorage.removeItem('siguru_cp_inputs_v1');
    } catch {
      // Ignore storage errors
    }
    onUpdate((prev) => {
      const nextGrades = normalizeFixedSlots(
        prev.profile.teachingGradeLevels,
        TEACHING_GRADE_LEVEL_SLOTS,
        prev.profile.gradeLevel,
      );
      nextGrades[slotIndex] = value;
      const firstGrade = nextGrades.find((g) => g.trim().length > 0)?.trim() || '';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingGradeLevels: nextGrades,
          gradeLevel: firstGrade || prev.profile.gradeLevel,
        },
      };
    });
  };

  const updateHomeroomClass = (nextHomeroom: string) => {
    onUpdate((prev) => {
      const normalizedList = normalizeTeachingClasses(
        prev.profile.teachingClasses,
        prev.profile.className,
      );
      const firstFilled = normalizedList.find((c) => c.trim().length > 0)?.trim() || '';
      const activeClass = nextHomeroom.trim() || firstFilled || prev.profile.className || 'VII-A';
      return {
        ...prev,
        profile: {
          ...prev.profile,
          homeroomClass: nextHomeroom,
          className: activeClass,
        },
      };
    });
  };

  const updateTeachingClassSlot = (slotIndex: number, value: string) => {
    onUpdate((prev) => {
      const nextClasses = normalizeTeachingClasses(
        prev.profile.teachingClasses,
        prev.profile.homeroomClass || prev.profile.className,
      );
      nextClasses[slotIndex] = value;
      const firstFilled = nextClasses.find((c) => c.trim().length > 0)?.trim() || '';
      const activeClass =
        (prev.profile.homeroomClass || '').trim() || firstFilled || prev.profile.className;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          teachingClasses: nextClasses,
          className: activeClass,
        },
      };
    });
  };

  const taughtCount = teachingClasses.filter((c) => c.trim().length > 0).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Data Induk Sekolah, Guru Mata Pelajaran &amp; Wali Kelas · Tersinkron ke Semua Dokumen
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Identitas Sekolah &amp; Guru
          </h1>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 shrink-0">
          <CheckCircle2 className="h-4 w-4" />
          <span>Perubahan otomatis disimpan &amp; diterapkan ke Kop Cetak</span>
        </div>
      </div>

      {/* Bagian A: Identitas Satuan Pendidikan */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            A. Identitas Satuan Pendidikan
          </h2>
          <p className="text-xs text-slate-500">
            Digunakan pada kop resmi RPP, Prota/Promes, Naskah Penilaian, dan Buku Rapor.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Sekolah / Madrasah
            </label>
            <input
              type="text"
              value={db.profile.schoolName}
              onChange={(e) => updateProfile('schoolName', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">NPSN</label>
            <input
              type="text"
              value={db.profile.npsn}
              onChange={(e) => updateProfile('npsn', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Alamat Lengkap Sekolah
            </label>
            <input
              type="text"
              value={db.profile.address}
              onChange={(e) => updateProfile('address', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tahun Ajaran</label>
            <input
              type="text"
              value={db.profile.academicYear}
              onChange={(e) => updateProfile('academicYear', e.target.value)}
              placeholder="2026/2027"
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Semester Aktif</label>
            <select
              value={db.profile.semester}
              onChange={(e) => updateProfile('semester', e.target.value as Semester)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Ambang KKTP / KBM Default
            </label>
            <input
              type="number"
              min={50}
              max={95}
              value={db.profile.kktpThreshold}
              onChange={(e) =>
                updateProfile(
                  'kktpThreshold',
                  Math.min(100, Math.max(0, Number(e.target.value) || 75)),
                )
              }
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Bagian B: Identitas Guru, Kelas Diampu (15 Kolom) & Wali Kelas */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            B. Identitas Guru Mata Pelajaran, Kelas Diampu &amp; Wali Kelas
          </h2>
          <p className="text-xs text-slate-500">
            Menentukan identitas guru, fase Kurikulum Merdeka, hingga 15 kelas yang diampu, serta
            kelas tugas sebagai wali kelas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Guru / Wali Kelas (beserta Gelar)
            </label>
            <input
              type="text"
              value={db.profile.teacherName}
              onChange={(e) => updateProfile('teacherName', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">NIP / NUPTK Guru</label>
            <input
              type="text"
              value={db.profile.teacherNip}
              onChange={(e) => updateProfile('teacherNip', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Fase Kurikulum Merdeka
            </label>
            <select
              value={
                FASE_OPTIONS.find((opt) => opt.startsWith(db.profile.phase)) || db.profile.phase
              }
              onChange={(e) => {
                const shortPhase = e.target.value.split(' (')[0];
                updateProfile('phase', shortPhase);
              }}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              {FASE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3 Kolom Mata Pelajaran Diampu */}
        <div className="border-t border-slate-100 pt-5 space-y-2.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Mata Pelajaran Diampu ({TEACHING_SUBJECT_SLOTS} Kolom — Mengajar Lebih dari 1 Mapel)
            </h3>
            <p className="text-xs text-slate-500">
              Isi hingga 3 mata pelajaran yang diampu. Kolom 1 menjadi mata pelajaran utama pada
              dokumen.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {teachingSubjects.map((subj, idx) => (
              <div key={`subj-${idx + 1}`}>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Mata Pelajaran {idx + 1} {idx === 0 ? '(Utama)' : '(Opsional)'}
                </label>
                <input
                  type="text"
                  value={subj}
                  onChange={(e) => updateTeachingSubjectSlot(idx, e.target.value)}
                  placeholder={
                    idx === 0
                      ? 'Mis. Matematika'
                      : idx === 1
                        ? 'Mis. Informatika'
                        : 'Mis. Prakarya'
                  }
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* 3 Kolom Jenjang / Kelas (mengganti Tingkat Utama) */}
        <div className="border-t border-slate-100 pt-5 space-y-2.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Jenjang / Kelas yang Diajar ({TEACHING_GRADE_LEVEL_SLOTS} Kolom — Lebih dari 1
              Jenjang/Kelas)
            </h3>
            <p className="text-xs text-slate-500">
              Isi hingga 3 jenjang/tingkat kelas yang diajar (misal Kelas VII, Kelas VIII, Kelas
              IX).
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {teachingGradeLevels.map((grade, idx) => (
              <div key={`grade-${idx + 1}`}>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Jenjang / Kelas {idx + 1} {idx === 0 ? '(Utama)' : '(Opsional)'}
                </label>
                <input
                  type="text"
                  value={grade}
                  onChange={(e) => updateTeachingGradeSlot(idx, e.target.value)}
                  placeholder={
                    idx === 0
                      ? 'Mis. Kelas VII'
                      : idx === 1
                        ? 'Mis. Kelas VIII'
                        : 'Mis. Kelas IX'
                  }
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Tugas Wali Kelas */}
        <div className="border-t border-slate-100 pt-5 grid grid-cols-1 gap-4 md:grid-cols-3 items-start">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kelas Sebagai Wali Kelas
            </label>
            <input
              type="text"
              list="homeroom-class-suggestions"
              value={db.profile.homeroomClass ?? db.profile.className}
              onChange={(e) => updateHomeroomClass(e.target.value)}
              placeholder="Mis. VII-A (kosongkan jika bukan wali kelas)"
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-medium focus:border-teal-600 focus:outline-none"
            />
            <datalist id="homeroom-class-suggestions">
              {filledClasses.map((cls) => (
                <option key={cls} value={cls} />
              ))}
            </datalist>
            <p className="mt-1 text-[11px] text-slate-500">
              Menjadi kelas utama untuk menu Data Siswa, Inventaris, Rekap Absensi, dan Rapor.
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="block text-xs font-medium text-slate-600 mb-1.5">
              Pilih Cepat Wali Kelas dari Daftar Kelas yang Diampu
            </p>
            <div className="flex flex-wrap gap-1.5">
              {filledClasses.length > 0 ? (
                filledClasses.map((cls) => {
                  const isActive = cls.toLowerCase() === homeroomClass.toLowerCase();
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => updateHomeroomClass(cls)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {cls}
                    </button>
                  );
                })
              ) : (
                <span className="text-xs text-slate-400">
                  Isi daftar kelas diampu di bawah agar muncul di sini.
                </span>
              )}
              {homeroomClass && (
                <button
                  type="button"
                  onClick={() => updateHomeroomClass('')}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 whitespace-nowrap"
                >
                  Kosongkan (Bukan Wali Kelas)
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 15 Kolom Kelas yang Diampu */}
        <div className="border-t border-slate-100 pt-5 space-y-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daftar Kelas yang Diampu ({TEACHING_CLASS_SLOTS} Kolom — Mengajar Banyak Kelas)
              </h3>
              <p className="text-xs text-slate-500">
                Isi seluruh rombel/kelas yang diajar pada mata pelajaran ini. Otomatis tersedia saat
                mencatat Jurnal Mengajar.
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-teal-700 tabular-nums shrink-0">
              Terisi {taughtCount} / {TEACHING_CLASS_SLOTS} kelas
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {teachingClasses.map((clsValue, idx) => {
              const isHomeroom =
                Boolean(homeroomClass) &&
                clsValue.trim().toLowerCase() === homeroomClass.toLowerCase();
              return (
                <div key={`slot-${idx + 1}`}>
                  <label className="flex items-center justify-between text-[11px] font-medium mb-1">
                    <span className={isHomeroom ? 'text-teal-700 font-semibold' : 'text-slate-600'}>
                      Kelas {idx + 1}
                    </span>
                    {isHomeroom && <span className="text-teal-700 font-semibold">Wali Kelas</span>}
                  </label>
                  <input
                    type="text"
                    value={clsValue}
                    onChange={(e) => updateTeachingClassSlot(idx, e.target.value)}
                    placeholder={`Mis. ${CLASS_PLACEHOLDERS[idx] || `Kls-${idx + 1}`}`}
                    className={`w-full rounded-md border px-2.5 py-1.5 text-sm focus:border-teal-600 focus:outline-none ${
                      isHomeroom
                        ? 'border-teal-600 bg-teal-50/40 font-medium text-slate-900'
                        : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bagian C: Kepala Sekolah */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            C. Identitas Kepala Sekolah (Pengesahan Dokumen)
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Kepala Sekolah (beserta Gelar)
            </label>
            <input
              type="text"
              value={db.profile.principalName}
              onChange={(e) => updateProfile('principalName', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              NIP Kepala Sekolah
            </label>
            <input
              type="text"
              value={db.profile.principalNip}
              onChange={(e) => updateProfile('principalNip', e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Pratinjau Kop & Pengesahan */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
        <p className="text-xs font-medium text-slate-500">
          Pratinjau Kop Dokumen &amp; Blok Pengesahan Otomatis
        </p>
        <div className="border-b-2 border-slate-900 pb-3 text-center space-y-0.5">
          <p className="text-sm font-bold uppercase tracking-wide text-slate-900">
            {db.profile.schoolName}
          </p>
          <p className="text-xs text-slate-600">
            {db.profile.address} · NPSN: {db.profile.npsn}
          </p>
          <p className="text-xs font-medium text-slate-700">
            {filledSubjects.join(', ')} · {filledGradeLevels.join(', ')} ({db.profile.phase}) ·
            Semester {db.profile.semester} {db.profile.academicYear}
          </p>
          <p className="text-xs text-slate-600">
            Kelas Diampu: {filledClasses.length > 0 ? filledClasses.join(', ') : db.profile.className}
            {homeroomClass ? ` · Wali Kelas: ${homeroomClass}` : ''}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-xs pt-2">
          <div className="space-y-8">
            <p className="text-slate-600">
              Mengetahui,
              <br />
              Kepala Sekolah
            </p>
            <div>
              <p className="font-semibold underline text-slate-900">{db.profile.principalName}</p>
              <p className="font-mono text-slate-500">NIP. {db.profile.principalNip}</p>
            </div>
          </div>
          <div className="space-y-8 text-right">
            <p className="text-slate-600">
              {homeroomClass
                ? `Guru Mata Pelajaran / Wali Kelas ${homeroomClass}`
                : 'Guru Mata Pelajaran'}
            </p>
            <div>
              <p className="font-semibold underline text-slate-900">{db.profile.teacherName}</p>
              <p className="font-mono text-slate-500">NIP. {db.profile.teacherNip}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
