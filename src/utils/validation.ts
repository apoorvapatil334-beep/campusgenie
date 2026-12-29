import type { UserRole } from '../types/index.ts';

export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 100,
  INSTITUTION_MAX: 140,
  DEPARTMENT_MAX: 100,
  PHOTO_URL_MAX: 500,
  EMAIL_MAX: 180,
  CAMPUS_ID_MAX: 64,
  CHAT_TITLE_MAX: 140,
  CHAT_PREVIEW_MAX: 300,
  CHAT_MESSAGE_MAX: 12000,
  STUDY_TITLE_MAX: 160,
  STUDY_SUBJECT_MAX: 100,
  STUDY_SUMMARY_MAX: 12000,
  PDF_FILENAME_MAX: 180,
  PDF_RESULT_MAX: 15000,
  NOTICE_TITLE_MAX: 160,
  NOTICE_BODY_MAX: 2000,
  NOTICE_LOCATION_MAX: 120,
  NOTICE_DATE_MAX: 40,
  COURSE_CODE_MAX: 32,
  COURSE_TITLE_MAX: 140,
  TIME_STR_MAX: 16,
  ROOM_MAX: 80,
  EXAM_ROOM_MAX: 100,
  TIME_WINDOW_MAX: 60,
  PLANNER_TITLE_MAX: 180,
  PLANNER_NOTES_MAX: 1000,
  EVENT_LOCATION_MAX: 140,
  EVENT_DESC_MAX: 1500,
  EXAM_INSTRUCTIONS_MAX: 800,
  RESOURCE_SUMMARY_MAX: 12000,
  RESOURCE_URL_MAX: 500,
  QUERY_SUBJECT_MAX: 160,
  QUERY_MESSAGE_MAX: 2000,
  DEPT_NAME_MAX: 120,
  DEPT_CODE_MAX: 24,
  DEPT_CONTACT_MAX: 120,
  DEPT_DESC_MAX: 600,
  ACTIVITY_ACTION_MAX: 120,
  ACTIVITY_TARGET_MAX: 60,
  ACTIVITY_DETAILS_MAX: 400,
  SETTINGS_TERM_MAX: 80,
  SETTINGS_BANNER_MAX: 300,
  DOC_TITLE_MAX: 180,
  DOC_SUMMARY_MAX: 2000,
  DOC_CONTENT_MAX: 30000,
  DOC_STORAGE_URI_MAX: 500,
  DOC_PAGE_COUNT_MAX: 500,
} as const;

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidFirestoreId(id: string): boolean {
  return id.length >= 1 && id.length <= VALIDATION_LIMITS.ID_MAX && VALIDATION_LIMITS.ID_PATTERN.test(id);
}

export function sanitizeRoleForSelfAssign(role: UserRole): 'student' | 'faculty' {
  return role === 'faculty' ? 'faculty' : 'student';
}

export function sanitizePhotoUrl(url: string): string {
  const trimmed = url.trim().slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeExternalUrl(url: string): string {
  const trimmed = url.trim().slice(0, VALIDATION_LIMITS.RESOURCE_URL_MAX);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}
