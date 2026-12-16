import { CheckCircle2, Download, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  ClassroomInventoryItem,
  ParentCoordinationLog,
  SchoolDatabase,
  Student,
} from '../../types.ts';
import { downloadCsv, summarizeStudentAttendance } from '../../utils/calculations.ts';
import { triggerPrint } from '../../utils/printHelper.ts';
import {
  getFilledTeachingClasses,
  getStudentClassName,
  isSameClassName,
} from '../../utils/profileHelpers.ts';

interface HomeroomProps {
  section: 'students' | 'inventory' | 'monthly-attendance' | 'parent-logs';
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}

export function HomeroomModule({ section, db, onUpdate }: HomeroomProps) {
  if (section === 'students') {
    return <StudentsView db={db} onUpdate={onUpdate} />;
  }
  if (section === 'inventory') {
    return <InventoryView db={db} onUpdate={onUpdate} />;
  }
  if (section === 'monthly-attendance') {
    return <MonthlyAttendanceView db={db} />;
  }
  return <ParentCoordinationView db={db} onUpdate={onUpdate} />;
}

/* ============================================================================
 * 4A. DATA KELAS / PESERTA DIDIK
 * ============================================================================ */
function StudentsView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const identityClasses = getFilledTeachingClasses(db.profile);
  const extraClasses = Array.from(
    new Set(
      db.students
        .map((s) => (s.className || '').trim())
        .filter((c) => c.length > 0 && !identityClasses.some((ic) => isSameClassName(ic, c))),
    ),
  );
  const allClasses = [...identityClasses, ...extraClasses];
  const defaultClass =
    (db.profile.homeroomClass || '').trim() || identityClasses[0] || db.profile.className || 'VII-A';

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('Semua');
  const [genderFilter, setGenderFilter] = useState<'Semua' | 'L' | 'P'>('Semua');
  const [showAdd, setShowAdd] = useState(false);

  const [nis, setNis] = useState(`262707${String(db.students.length + 1).padStart(2, '0')}`);
  const [nisn, setNisn] = useState('');
  const [name, setName] = useState('');
  const [studentClass, setStudentClass] = useState(defaultClass);
  const [gender, setGender] = useState<'L' | 'P'>('L');
  const [ttl, setTtl] = useState('');
  const [religion, setReligion] = useState('Islam');
  const [address, setAddress] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  const filtered = db.students.filter((s) => {
    const matchGender = genderFilter === 'Semua' || s.gender === genderFilter;
    const matchClass =
      classFilter === 'Semua' || isSameClassName(getStudentClassName(s, db.profile), classFilter);
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.nisn.toLowerCase().includes(q) ||
      getStudentClassName(s, db.profile).toLowerCase().includes(q);
    return matchGender && matchClass && matchQuery;
  });

  const maleCount = filtered.filter((s) => s.status === 'Aktif' && s.gender === 'L').length;
  const femaleCount = filtered.filter((s) => s.status === 'Aktif' && s.gender === 'P').length;

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const newStudent: Student = {
      id: `std-${Date.now()}`,
      nis: nis.trim(),
      nisn: nisn.trim() || '-',
      name: name.trim(),
      className: studentClass.trim() || defaultClass,
      gender,
      birthPlaceDate: ttl.trim() || '-',
      religion,
      address: address.trim() || '-',
      parentName: parentName.trim() || '-',
      parentPhone: parentPhone.trim() || '-',
      status: 'Aktif',
    };
    onUpdate((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      scores: [
        ...prev.scores,
        {
          studentId: newStudent.id,
          formatif: 75,
          tugas: 75,
          praktik: 75,
          sumatifUh: 75,
          sts: 75,
          sas: 75,
        },
      ],
    }));
    setName('');
    setNisn('');
    setTtl('');
    setAddress('');
    setParentName('');
    setParentPhone('');
    setShowAdd(false);
  };

  const exportCsv = () => {
    downloadCsv(
      `data-siswa-${classFilter === 'Semua' ? db.profile.className : classFilter}.csv`,
      ['Nomor', 'Nama Siswa', 'Nomor Induk Siswa', 'Kelas', 'Jenis Kelamin', 'NISN', 'TTL', 'Agama', 'Alamat', 'Orang Tua', 'No HP', 'Status'],
      filtered.map((s, idx) => [
        idx + 1,
        s.name,
        s.nis,
        getStudentClassName(s, db.profile),
        s.gender,
        s.nisn,
        s.birthPlaceDate,
        s.religion,
        s.address,
        s.parentName,
        s.parentPhone,
        s.status,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Kelas {db.profile.className} · Wali Kelas: {db.profile.teacherName}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Data Kelas &amp; Peserta Didik
          </h1>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Total Aktif: {maleCount + femaleCount} siswa · Laki-laki: {maleCount} · Perempuan:{' '}
            {femaleCount}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 no-print shrink-0">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('Data Kelas & Peserta Didik')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddStudent}
          className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 no-print"
        >
          <h2 className="text-sm font-semibold text-slate-900">Tambah Peserta Didik Baru</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">NIS</label>
              <input
                type="text"
                required
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">NISN</label>
              <input
                type="text"
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kelas</label>
              <select
                value={studentClass}
                onChange={(e) => setStudentClass(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                {allClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Jenis Kelamin</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'L' | 'P')}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tempat, Tgl Lahir
              </label>
              <input
                type="text"
                value={ttl}
                onChange={(e) => setTtl(e.target.value)}
                placeholder="Jakarta, 10 Mei 2014"
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Agama</label>
              <input
                type="text"
                value={religion}
                onChange={(e) => setReligion(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Alamat</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nama Orang Tua / Wali
              </label>
              <input
                type="text"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                No. HP / WhatsApp Orang Tua
              </label>
              <input
                type="text"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-md px-3 py-1.5 text-sm text-slate-600"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              Simpan Siswa
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIS, atau kelas..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter kelas siswa"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="Semua">Semua Kelas ({db.students.length})</option>
            {allClasses.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['Semua', 'L', 'P'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenderFilter(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                genderFilter === g ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {g === 'Semua' ? 'Semua' : g === 'L' ? 'Laki-laki' : 'Perempuan'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-10">No</th>
                <th className="px-4 py-3">NIS / NISN</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3 w-24">Kelas</th>
                <th className="px-4 py-3 w-14">L/P</th>
                <th className="px-4 py-3">TTL &amp; Alamat</th>
                <th className="px-4 py-3">Orang Tua / Wali</th>
                <th className="px-4 py-3 w-24">Status</th>
                <th className="px-4 py-3 w-12 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s, idx) => (
                <tr key={s.id} className="hover:bg-slate-50/70 align-top">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                    <div>{s.nis}</div>
                    <div className="text-slate-400">{s.nisn}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                  <td className="px-4 py-3 text-xs font-medium text-teal-800">
                    {getStudentClassName(s, db.profile)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{s.gender}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{s.birthPlaceDate}</div>
                    <div className="text-slate-500">{s.address}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{s.parentName}</div>
                    <div className="font-mono text-slate-500">{s.parentPhone}</div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          students: prev.students.map((st) =>
                            st.id === s.id
                              ? { ...st, status: st.status === 'Aktif' ? 'Mutasi' : 'Aktif' }
                              : st,
                          ),
                        }))
                      }
                      className={`text-xs font-semibold ${
                        s.status === 'Aktif' ? 'text-teal-700' : 'text-slate-400'
                      }`}
                    >
                      {s.status}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right no-print">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          students: prev.students.filter((st) => st.id !== s.id),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * 4B. BUKU INVENTARIS KELAS
 * ============================================================================ */
function InventoryView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const [code, setCode] = useState(`INV-VIIA-0${db.inventory.length + 1}`);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState<ClassroomInventoryItem['condition']>('Baik');
  const [fundingSource, setFundingSource] = useState('BOS Reguler');
  const [notes, setNotes] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: ClassroomInventoryItem = {
      id: `inv-${Date.now()}`,
      code: code.trim(),
      name: name.trim(),
      quantity: Math.max(1, Number(quantity) || 1),
      condition,
      procurementDate: new Date().toISOString().slice(0, 10),
      fundingSource: fundingSource.trim() || '-',
      notes: notes.trim() || '-',
    };
    onUpdate((prev) => ({ ...prev, inventory: [...prev.inventory, item] }));
    setCode(`INV-VIIA-0${db.inventory.length + 2}`);
    setName('');
    setNotes('');
  };

  const goodCount = db.inventory.filter((i) => i.condition === 'Baik').length;
  const minorCount = db.inventory.filter((i) => i.condition === 'Rusak Ringan').length;
  const heavyCount = db.inventory.filter((i) => i.condition === 'Rusak Berat').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Sarana &amp; Prasarana Ruang Kelas {db.profile.className}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Buku Inventaris Kelas
          </h1>
        </div>
        <button
          type="button"
          onClick={() => triggerPrint('Buku Inventaris Kelas')}
          className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" />
          Cetak Buku Inventaris
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Jenis Barang</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {db.inventory.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Kondisi Baik</p>
          <p className="mt-1 font-mono text-xl font-semibold text-teal-700 tabular-nums">
            {goodCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Rusak Ringan</p>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums">
            {minorCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Rusak Berat</p>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums">
            {heavyCount}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 no-print"
      >
        <h2 className="text-sm font-semibold text-slate-900">Tambah Aset / Inventaris Kelas</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Kode"
            className="rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
          />
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Barang..."
            className="md:col-span-2 rounded-md border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            placeholder="Jumlah"
            className="rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
          />
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value as ClassroomInventoryItem['condition'])}
            className="rounded-md border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="Baik">Baik</option>
            <option value="Rusak Ringan">Rusak Ringan</option>
            <option value="Rusak Berat">Rusak Berat</option>
          </select>
          <input
            type="text"
            value={fundingSource}
            onChange={(e) => setFundingSource(e.target.value)}
            placeholder="Sumber Dana"
            className="rounded-md border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Keterangan kondisi / lokasi barang..."
            className="flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Catat Barang
          </button>
        </div>
      </form>

      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-32">Kode</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3 text-right w-20">Jumlah</th>
                <th className="px-4 py-3 w-36">Kondisi</th>
                <th className="px-4 py-3 w-32">Sumber</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3 w-12 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.inventory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">
                    {item.code}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{item.name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{item.quantity}</td>
                  <td className="px-4 py-3">
                    <select
                      value={item.condition}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          inventory: prev.inventory.map((inv) =>
                            inv.id === item.id
                              ? {
                                  ...inv,
                                  condition: e.target.value as ClassroomInventoryItem['condition'],
                                }
                              : inv,
                          ),
                        }))
                      }
                      className={`rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold ${
                        item.condition === 'Baik'
                          ? 'text-teal-700'
                          : item.condition === 'Rusak Ringan'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      <option value="Baik">Baik</option>
                      <option value="Rusak Ringan">Rusak Ringan</option>
                      <option value="Rusak Berat">Rusak Berat</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{item.fundingSource}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{item.notes}</td>
                  <td className="px-4 py-3 text-right no-print">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          inventory: prev.inventory.filter((inv) => inv.id !== item.id),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ============================================================================
 * 4C. REKAP ABSENSI BULANAN
 * ============================================================================ */
function MonthlyAttendanceView({ db }: { db: SchoolDatabase }) {
  const identityClasses = getFilledTeachingClasses(db.profile);
  const extraClasses = Array.from(
    new Set(
      db.students
        .map((s) => (s.className || '').trim())
        .filter((c) => c.length > 0 && !identityClasses.some((ic) => isSameClassName(ic, c))),
    ),
  );
  const allClasses = [...identityClasses, ...extraClasses];
  const defaultClass =
    (db.profile.homeroomClass || '').trim() || identityClasses[0] || db.profile.className || 'VII-A';

  const [selectedClass, setSelectedClass] = useState<string>(defaultClass);
  const availableMonths = Array.from(
    new Set(db.attendance.map((a) => a.date.slice(0, 7))),
  ).sort((a, b) => b.localeCompare(a));
  const [selectedMonth, setSelectedMonth] = useState<string>(availableMonths[0] || 'Semua');
  const activeStudents = db.students.filter(
    (s) => s.status === 'Aktif' && isSameClassName(getStudentClassName(s, db.profile), selectedClass),
  );
  const filteredAttendances = db.attendance.filter((a) =>
    isSameClassName(a.className || defaultClass, selectedClass),
  );

  const monthPrefix = selectedMonth === 'Semua' ? undefined : selectedMonth;

  const exportCsv = () => {
    downloadCsv(
      `rekap-absensi-${selectedClass}-${selectedMonth}.csv`,
      ['NIS', 'Nama Siswa', 'Kelas', 'Hadir (H)', 'Terlambat (T)', 'Sakit (S)', 'Izin (I)', 'Alpha (A)', 'Kehadiran (%)'],
      activeStudents.map((s) => {
        const sum = summarizeStudentAttendance(s.id, filteredAttendances, monthPrefix);
        return [
          s.nis,
          s.name,
          getStudentClassName(s, db.profile),
          sum.H,
          sum.T,
          sum.S,
          sum.I,
          sum.A,
          `${sum.percentage}%`,
        ];
      }),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Dihitung Otomatis dari Log Presensi Harian · Kelas {selectedClass}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Rekap Absensi Bulanan Wali Kelas
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 no-print shrink-0">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            aria-label="Pilih kelas rekap absensi"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
          >
            {allClasses.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm"
          >
            <option value="Semua">Semua Bulan Tercatat</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                Bulan {m}
              </option>
            ))}
          </select>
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
            onClick={() => triggerPrint(`Rekap Absensi Bulanan - Kelas ${selectedClass}`)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Cetak Rekap
          </button>
        </div>
      </div>

      <section className="print-container rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3 w-12">No</th>
                <th className="px-4 py-3 w-28">NIS</th>
                <th className="px-4 py-3">Nama Peserta Didik</th>
                <th className="px-4 py-3 text-right w-20">Hadir</th>
                <th className="px-4 py-3 text-right w-24">Terlambat</th>
                <th className="px-4 py-3 text-right w-20">Sakit</th>
                <th className="px-4 py-3 text-right w-20">Izin</th>
                <th className="px-4 py-3 text-right w-20">Alpha</th>
                <th className="px-4 py-3 text-right w-28">Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeStudents.map((s, idx) => {
                const sum = summarizeStudentAttendance(s.id, filteredAttendances, monthPrefix);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {s.nis}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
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
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        sum.percentage >= 90 ? 'text-teal-700' : 'text-amber-700'
                      }`}
                    >
                      {sum.percentage}%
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
 * 4D. KOORDINASI DENGAN ORANG TUA
 * ============================================================================ */
function ParentCoordinationView({
  db,
  onUpdate,
}: {
  db: SchoolDatabase;
  onUpdate: (updater: (prev: SchoolDatabase) => SchoolDatabase) => void;
}) {
  const activeStudents = db.students.filter((s) => s.status === 'Aktif');
  const [studentId, setStudentId] = useState(activeStudents[0]?.id || '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<ParentCoordinationLog['category']>('Akademik');
  const [channel, setChannel] = useState<ParentCoordinationLog['channel']>('WhatsApp');
  const [summary, setSummary] = useState('');
  const [followUp, setFollowUp] = useState('');

  const selectedStudent = activeStudents.find((s) => s.id === studentId);

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) return;
    const log: ParentCoordinationLog = {
      id: `pl-${Date.now()}`,
      date,
      studentId,
      parentName: selectedStudent?.parentName || '-',
      category,
      channel,
      summary: summary.trim(),
      followUp: followUp.trim() || '-',
      status: 'Dalam Pemantauan',
    };
    onUpdate((prev) => ({ ...prev, parentLogs: [log, ...prev.parentLogs] }));
    setSummary('');
    setFollowUp('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Catatan Komunikasi, Konsultasi &amp; Kemitraan Wali Murid · Kelas {db.profile.className}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Koordinasi dengan Orang Tua / Wali
          </h1>
        </div>
        <button
          type="button"
          onClick={() => triggerPrint('Log Koordinasi Orang Tua')}
          className="no-print inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Printer className="h-4 w-4" />
          Cetak Log Koordinasi
        </button>
      </div>

      <form
        onSubmit={handleAddLog}
        className="rounded-lg border border-slate-200 bg-white p-6 space-y-4 no-print"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Catat Komunikasi Orang Tua</h2>
          {selectedStudent && (
            <span className="text-xs text-slate-600">
              Wali: <strong>{selectedStudent.parentName}</strong> ·{' '}
              <span className="font-mono">{selectedStudent.parentPhone}</span>
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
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
            <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Topik / Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ParentCoordinationLog['category'])}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="Akademik">Akademik</option>
              <option value="Kehadiran">Kehadiran</option>
              <option value="Perilaku">Perilaku</option>
              <option value="Kesehatan">Kesehatan</option>
              <option value="Prestasi">Prestasi</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Media Komunikasi</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as ParentCoordinationLog['channel'])}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Tatap Muka">Tatap Muka</option>
              <option value="Telepon">Telepon</option>
              <option value="Surat Resmi">Surat Resmi</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Ringkasan Pembahasan
            </label>
            <textarea
              rows={2}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Hal yang dikomunikasikan dengan orang tua..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Kesepakatan &amp; Tindak Lanjut
            </label>
            <textarea
              rows={2}
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder="Komitmen pendampingan di rumah & sekolah..."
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
            Simpan Log Koordinasi
          </button>
        </div>
      </form>

      <section className="print-container rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
        {db.parentLogs.map((log) => {
          const st = db.students.find((s) => s.id === log.studentId);
          return (
            <div key={log.id} className="p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <p className="text-xs text-slate-500">
                  <span className="font-mono">{log.date}</span> · {log.category} · Media{' '}
                  {log.channel}
                </p>
                <h3 className="text-sm font-semibold text-slate-900">
                  {st?.name || '-'} — Wali: {log.parentName}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{log.summary}</p>
                <p className="text-xs text-slate-600">
                  <strong>Tindak Lanjut:</strong> {log.followUp}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 no-print">
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      parentLogs: prev.parentLogs.map((item) =>
                        item.id === log.id
                          ? {
                              ...item,
                              status:
                                item.status === 'Selesai' ? 'Dalam Pemantauan' : 'Selesai',
                            }
                          : item,
                      ),
                    }))
                  }
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    log.status === 'Selesai' ? 'text-teal-700' : 'text-amber-700'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {log.status}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      parentLogs: prev.parentLogs.filter((item) => item.id !== log.id),
                    }))
                  }
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
