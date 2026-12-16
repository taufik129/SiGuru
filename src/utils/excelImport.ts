import * as XLSX from 'xlsx';

export interface ParsedExcelStudent {
  number: string;
  name: string;
  nis: string;
  className: string;
  gender: 'L' | 'P';
}

export interface StudentExcelParseResult {
  students: ParsedExcelStudent[];
  sheetName: string;
  detectedClasses: string[];
}

function cleanCellText(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Number.isInteger(val) ? String(val) : String(val).replace(/\.0+$/, '');
  }
  return String(val).trim();
}

function normalizeHeader(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeGender(raw: string): 'L' | 'P' {
  const val = raw.trim().toLowerCase();
  if (
    val === 'p' ||
    val.startsWith('perempuan') ||
    val === 'pr' ||
    val.startsWith('wanita') ||
    val.startsWith('putri') ||
    val === 'f' ||
    val.startsWith('female')
  ) {
    return 'P';
  }
  return 'L';
}

interface ColumnMapping {
  headerRowIdx: number;
  noIdx: number;
  nameIdx: number;
  nisIdx: number;
  classIdx: number;
  genderIdx: number;
}

function detectColumns(rows: unknown[][]): ColumnMapping {
  const maxScan = Math.min(rows.length, 15);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r] || [];
    const normalized = row.map((cell) => normalizeHeader(cleanCellText(cell)));

    const nameIdx = normalized.findIndex(
      (h) => h === 'nama siswa' || h === 'nama lengkap' || h === 'nama peserta didik' || h === 'nama',
    );
    const nisIdx = normalized.findIndex(
      (h) =>
        h === 'nomor induk siswa' ||
        h === 'no induk siswa' ||
        h === 'nomor induk' ||
        h === 'no induk' ||
        h === 'nis' ||
        h.startsWith('nis '),
    );
    const classIdx = normalized.findIndex((h) => h === 'kelas' || h === 'rombel' || h.includes('kelas'));
    const genderIdx = normalized.findIndex(
      (h) => h === 'jenis kelamin' || h === 'jk' || h === 'l/p' || h === 'lp' || h === 'gender',
    );
    const noIdx = normalized.findIndex(
      (h) => h === 'nomor' || h === 'no' || h === 'no urut' || h === 'urut',
    );

    const matchCount =
      (nameIdx >= 0 ? 1 : 0) +
      (nisIdx >= 0 ? 1 : 0) +
      (classIdx >= 0 ? 1 : 0) +
      (genderIdx >= 0 ? 1 : 0);

    if (nameIdx >= 0 && matchCount >= 2) {
      return {
        headerRowIdx: r,
        noIdx: noIdx >= 0 ? noIdx : 0,
        nameIdx,
        nisIdx: nisIdx >= 0 ? nisIdx : 2,
        classIdx: classIdx >= 0 ? classIdx : 3,
        genderIdx: genderIdx >= 0 ? genderIdx : 4,
      };
    }
  }

  // Fallback standard 5-column layout: 1. Nomor, 2. Nama Siswa, 3. Nomor Induk Siswa, 4. Kelas, 5. Jenis Kelamin
  const firstRow = rows[0] || [];
  const firstCellNorm = normalizeHeader(cleanCellText(firstRow[0]));
  const secondCellNorm = normalizeHeader(cleanCellText(firstRow[1]));
  const looksLikeHeader =
    firstCellNorm === 'no' ||
    firstCellNorm === 'nomor' ||
    secondCellNorm.includes('nama');

  return {
    headerRowIdx: looksLikeHeader ? 0 : -1,
    noIdx: 0,
    nameIdx: 1,
    nisIdx: 2,
    classIdx: 3,
    genderIdx: 4,
  };
}

export async function parseStudentExcelFile(
  file: File,
  fallbackClassName: string,
): Promise<StudentExcelParseResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel tidak memiliki sheet data.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (!rows || rows.length === 0) {
    throw new Error('Sheet Excel kosong. Pastikan terdapat daftar siswa di file Excel.');
  }

  const mapping = detectColumns(rows);
  const startRow = mapping.headerRowIdx + 1;
  const parsed: ParsedExcelStudent[] = [];
  const classSet = new Map<string, string>();

  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i] || [];
    const name = cleanCellText(row[mapping.nameIdx]);
    if (!name) continue;

    const nameNorm = normalizeHeader(name);
    if (nameNorm === 'nama siswa' || nameNorm === 'nama lengkap' || nameNorm === 'jumlah' || nameNorm === 'total') {
      continue;
    }

    const rawNo = cleanCellText(row[mapping.noIdx]);
    const rawNis = cleanCellText(row[mapping.nisIdx]);
    const rawClass = cleanCellText(row[mapping.classIdx]) || fallbackClassName;
    const rawGender = cleanCellText(row[mapping.genderIdx]);

    const normalizedClass = rawClass.trim();
    if (normalizedClass && !classSet.has(normalizedClass.toLowerCase())) {
      classSet.set(normalizedClass.toLowerCase(), normalizedClass);
    }

    parsed.push({
      number: rawNo || String(parsed.length + 1),
      name,
      nis: rawNis || `2627${String(parsed.length + 1).padStart(4, '0')}`,
      className: normalizedClass,
      gender: normalizeGender(rawGender),
    });
  }

  if (parsed.length === 0) {
    throw new Error(
      'Tidak ada baris siswa yang terbaca. Pastikan file memiliki kolom: Nomor, Nama Siswa, Nomor Induk Siswa, Kelas, dan Jenis Kelamin.',
    );
  }

  return {
    students: parsed,
    sheetName,
    detectedClasses: Array.from(classSet.values()),
  };
}

export function downloadStudentImportTemplateExcel(classes: string[]) {
  const firstClass = classes[0] || 'VII-A';
  const secondClass = classes[1] || firstClass;
  const thirdClass = classes[2] || firstClass;

  const rows = [
    ['Nomor', 'Nama Siswa', 'Nomor Induk Siswa', 'Kelas', 'Jenis Kelamin'],
    [1, 'Ahmad Fauzan Pratama', '26270701', firstClass, 'L'],
    [2, 'Siti Zahra Khairunnisa', '26270702', firstClass, 'P'],
    [3, 'Bima Aditya Nugraha', '26270703', secondClass, 'L'],
    [4, 'Nayla Putri Ramadhani', '26270704', thirdClass, 'P'],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 8 },
    { wch: 28 },
    { wch: 20 },
    { wch: 14 },
    { wch: 15 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Siswa');
  XLSX.writeFile(workbook, 'template-impor-data-siswa.xlsx');
}
