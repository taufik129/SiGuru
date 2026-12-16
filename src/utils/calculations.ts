import type {
  AttendanceRecord,
  ItemAnalysisSheet,
  QuestionItem,
  SchoolProfile,
  Student,
  StudentScoreRow,
  TujuanPembelajaran,
} from '../types.ts';

export function calculateFinalScore(
  row: StudentScoreRow | undefined,
  weights: SchoolProfile['scoreWeights'],
): number {
  if (!row) return 0;
  const totalWeight =
    weights.formatif +
    weights.tugas +
    weights.praktik +
    weights.sumatifUh +
    weights.sts +
    weights.sas;
  if (totalWeight <= 0) return 0;
  const weighted =
    row.formatif * weights.formatif +
    row.tugas * weights.tugas +
    row.praktik * weights.praktik +
    row.sumatifUh * weights.sumatifUh +
    row.sts * weights.sts +
    row.sas * weights.sas;
  return Math.round((weighted / totalWeight) * 10) / 10;
}

export function getScorePredicate(score: number, kktp: number): {
  label: string;
  tuntas: boolean;
  tone: 'emerald' | 'amber' | 'red';
} {
  if (score >= 88) {
    return { label: 'Sangat Baik (Mahir)', tuntas: true, tone: 'emerald' };
  }
  if (score >= kktp) {
    return { label: 'Baik (Tuntas)', tuntas: true, tone: 'emerald' };
  }
  if (score >= 55) {
    return { label: 'Perlu Bimbingan (Remedial)', tuntas: false, tone: 'amber' };
  }
  return { label: 'Belum Mencapai (Remedial Intensif)', tuntas: false, tone: 'red' };
}

export function summarizeStudentAttendance(
  studentId: string,
  attendance: AttendanceRecord[],
  monthPrefix?: string, // e.g., "2026-08"
) {
  let H = 0;
  let S = 0;
  let I = 0;
  let A = 0;
  let T = 0;

  for (const sheet of attendance) {
    if (monthPrefix && !sheet.date.startsWith(monthPrefix)) continue;
    const entry = sheet.records[studentId];
    if (!entry) continue;
    if (entry.status === 'H') H += 1;
    else if (entry.status === 'S') S += 1;
    else if (entry.status === 'I') I += 1;
    else if (entry.status === 'A') A += 1;
    else if (entry.status === 'T') T += 1;
  }

  const totalDays = H + S + I + A + T;
  const presentEffective = H + T;
  const percentage = totalDays > 0 ? Math.round((presentEffective / totalDays) * 100) : 100;

  return { H, S, I, A, T, totalDays, percentage };
}

export interface ItemStatResult {
  questionId: string;
  questionNumber: number;
  tpCode: string;
  maxScore: number;
  meanScore: number;
  difficultyIndex: number; // P (0..1)
  difficultyCategory: 'Sukar' | 'Sedang' | 'Mudah';
  discriminationIndex: number; // D (-1..1)
  discriminationCategory: 'Baik Sekali' | 'Baik' | 'Cukup' | 'Perlu Revisi';
  decision: 'Diterima' | 'Revisi' | 'Dibuang';
}

export function calculateItemAnalysisStats(
  sheet: ItemAnalysisSheet,
  questions: QuestionItem[],
  students: Student[],
  tps: TujuanPembelajaran[],
): ItemStatResult[] {
  const activeStudents = students.filter((s) => s.status === 'Aktif');
  const studentTotals = activeStudents
    .map((s) => {
      const row = sheet.matrix[s.id] || {};
      const total = sheet.questionIds.reduce((acc, qId) => acc + (Number(row[qId]) || 0), 0);
      return { studentId: s.id, total };
    })
    .sort((a, b) => b.total - a.total);

  const n = studentTotals.length;
  const groupSize = Math.max(1, Math.floor(n * 0.5));
  const upperGroup = studentTotals.slice(0, groupSize).map((x) => x.studentId);
  const lowerGroup = studentTotals.slice(Math.max(0, n - groupSize)).map((x) => x.studentId);

  return sheet.questionIds
    .map((qId) => {
      const q = questions.find((item) => item.id === qId);
      if (!q) return null;
      const tp = tps.find((t) => t.id === q.tpId);
      const maxScore = q.maxScore || 1;

      const allScores = activeStudents.map((s) => Number(sheet.matrix[s.id]?.[qId] ?? 0));
      const meanScore =
        allScores.length > 0
          ? allScores.reduce((sum, val) => sum + val, 0) / allScores.length
          : 0;
      const difficultyIndex = Math.min(1, Math.max(0, meanScore / maxScore));

      const upperMean =
        upperGroup.reduce((sum, id) => sum + Number(sheet.matrix[id]?.[qId] ?? 0), 0) /
        (upperGroup.length * maxScore);
      const lowerMean =
        lowerGroup.reduce((sum, id) => sum + Number(sheet.matrix[id]?.[qId] ?? 0), 0) /
        (lowerGroup.length * maxScore);
      const discriminationIndex = Math.round((upperMean - lowerMean) * 100) / 100;

      const difficultyCategory: ItemStatResult['difficultyCategory'] =
        difficultyIndex < 0.3 ? 'Sukar' : difficultyIndex <= 0.7 ? 'Sedang' : 'Mudah';

      const discriminationCategory: ItemStatResult['discriminationCategory'] =
        discriminationIndex >= 0.4
          ? 'Baik Sekali'
          : discriminationIndex >= 0.3
            ? 'Baik'
            : discriminationIndex >= 0.2
              ? 'Cukup'
              : 'Perlu Revisi';

      const decision: ItemStatResult['decision'] =
        discriminationIndex >= 0.25 && difficultyIndex >= 0.2 && difficultyIndex <= 0.85
          ? 'Diterima'
          : discriminationIndex >= 0.1
            ? 'Revisi'
            : 'Dibuang';

      return {
        questionId: q.id,
        questionNumber: q.questionNumber,
        tpCode: tp?.code || '-',
        maxScore,
        meanScore: Math.round(meanScore * 10) / 10,
        difficultyIndex: Math.round(difficultyIndex * 100) / 100,
        difficultyCategory,
        discriminationIndex,
        discriminationCategory,
        decision,
      };
    })
    .filter((item): item is ItemStatResult => item !== null);
}

export function generateAutoReportDescription(
  studentName: string,
  finalScore: number,
  kktp: number,
  tps: TujuanPembelajaran[],
  semester: string,
): string {
  const semTps = tps.filter((t) => t.semester === semester);
  const firstTp = semTps[0]?.materialTopic || 'konsep inti pembelajaran';
  const lastTp = semTps[semTps.length - 1]?.materialTopic || 'penerapan pemecahan masalah';

  if (finalScore >= 88) {
    return `${studentName} menunjukkan penguasaan sangat baik dalam ${firstTp} serta mampu menerapkan ${lastTp} secara mandiri dan kritis.`;
  }
  if (finalScore >= kktp) {
    return `${studentName} menunjukkan penguasaan baik dalam ${firstTp}, namun masih perlu penguatan latihan kontekstual pada ${lastTp}.`;
  }
  return `${studentName} menunjukkan usaha belajar yang baik, tetapi memerlukan bimbingan terstruktur pada ${firstTp} dan ${lastTp} agar mencapai ketuntasan optimal.`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join(
    '\n',
  );
  downloadTextFile(filename, '\uFEFF' + csv, 'text/csv;charset=utf-8;');
}
