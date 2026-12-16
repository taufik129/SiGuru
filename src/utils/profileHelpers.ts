import type { SchoolDatabase, SchoolProfile } from '../types.ts';

export const TEACHING_SUBJECT_SLOTS = 3;
export const TEACHING_GRADE_LEVEL_SLOTS = 3;
export const TEACHING_CLASS_SLOTS = 15;

export function normalizeFixedSlots(
  items: string[] | undefined,
  length: number,
  fallbackValue?: string,
): string[] {
  const normalized = Array.from({ length }, (_, index) => {
    const raw = Array.isArray(items) ? items[index] : '';
    return typeof raw === 'string' ? raw : '';
  });

  const hasAny = normalized.some((v) => v.trim().length > 0);
  if (!hasAny && fallbackValue && fallbackValue.trim().length > 0) {
    normalized[0] = fallbackValue.trim();
  }
  return normalized;
}

export function normalizeTeachingClasses(classes?: string[], fallbackClass?: string): string[] {
  return normalizeFixedSlots(classes, TEACHING_CLASS_SLOTS, fallbackClass);
}

function uniqueNonEmpty(items: string[] | undefined, fallback?: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items || []) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  const fb = (fallback || '').trim();
  if (result.length === 0 && fb) {
    result.push(fb);
  }
  return result;
}

export function getFilledTeachingSubjects(profile: SchoolProfile): string[] {
  return uniqueNonEmpty(profile.teachingSubjects, profile.subject);
}

export function getFilledTeachingGradeLevels(profile: SchoolProfile): string[] {
  return uniqueNonEmpty(profile.teachingGradeLevels, profile.gradeLevel);
}

export function getFilledTeachingClasses(profile: SchoolProfile): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of profile.teachingClasses || []) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }

  const homeroom = (profile.homeroomClass || '').trim();
  if (homeroom && !seen.has(homeroom.toLowerCase())) {
    result.unshift(homeroom);
  }

  const fallback = (profile.className || '').trim();
  if (result.length === 0 && fallback) {
    result.push(fallback);
  }

  return result;
}

export function normalizeSchoolDatabase(db: SchoolDatabase): SchoolDatabase {
  const rawProfile = db.profile || ({} as SchoolProfile);

  const teachingSubjects = normalizeFixedSlots(
    rawProfile.teachingSubjects,
    TEACHING_SUBJECT_SLOTS,
    rawProfile.subject || 'Matematika',
  );
  const firstSubject = teachingSubjects.find((s) => s.trim().length > 0)?.trim() || '';
  const activeSubject = firstSubject || rawProfile.subject || 'Matematika';

  const teachingGradeLevels = normalizeFixedSlots(
    rawProfile.teachingGradeLevels,
    TEACHING_GRADE_LEVEL_SLOTS,
    rawProfile.gradeLevel || 'Kelas VII',
  );
  const firstGradeLevel = teachingGradeLevels.find((g) => g.trim().length > 0)?.trim() || '';
  const activeGradeLevel = firstGradeLevel || rawProfile.gradeLevel || 'Kelas VII';

  const homeroomClass =
    typeof rawProfile.homeroomClass === 'string'
      ? rawProfile.homeroomClass
      : rawProfile.className || 'VII-A';

  const teachingClasses = normalizeTeachingClasses(
    rawProfile.teachingClasses,
    homeroomClass || rawProfile.className || 'VII-A',
  );

  const firstFilled = teachingClasses.find((c) => c.trim().length > 0)?.trim() || '';
  const activeClassName = homeroomClass.trim() || firstFilled || rawProfile.className || 'VII-A';

  return {
    ...db,
    profile: {
      ...rawProfile,
      subject: activeSubject,
      teachingSubjects,
      gradeLevel: activeGradeLevel,
      teachingGradeLevels,
      homeroomClass,
      teachingClasses,
      className: activeClassName,
    },
  };
}

export function normalizeClassNameKey(value: string): string {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '');
}

export function isSameClassName(a?: string, b?: string): boolean {
  const ka = normalizeClassNameKey(a || '');
  const kb = normalizeClassNameKey(b || '');
  return ka.length > 0 && ka === kb;
}

export function getStudentClassName(
  student: { className?: string },
  profile: SchoolProfile,
): string {
  const explicit = (student.className || '').trim();
  if (explicit) return explicit;
  return (profile.homeroomClass || '').trim() || profile.className || 'VII-A';
}
