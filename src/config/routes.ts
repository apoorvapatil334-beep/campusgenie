export const ROUTES = {
  HOME: '/',
  DASHBOARD: '/dashboard',
  STUDENT_DASHBOARD: '/dashboard/student',
  FACULTY_DASHBOARD: '/dashboard/faculty',
  ADMIN_DASHBOARD: '/dashboard/admin',
  CHATBOT: '/chatbot',
  CAMPUS_INFO: '/campus-info',
  STUDY_ASSISTANT: '/study-assistant',
  PDF_ANALYZER: '/pdf-analyzer',
  VOICE_ASSISTANT: '/voice-assistant',
  SMART_CAMPUS: '/smart-campus',
  LOGIN: '/login',
  REGISTER: '/register',
  SETTINGS: '/settings',
  ADMIN: '/admin',
} as const;

export const ROUTE_TITLES: Record<string, string> = {
  [ROUTES.HOME]: 'Home',
  [ROUTES.DASHBOARD]: 'Dashboard',
  [ROUTES.STUDENT_DASHBOARD]: 'Student Dashboard',
  [ROUTES.FACULTY_DASHBOARD]: 'Faculty Dashboard',
  [ROUTES.ADMIN_DASHBOARD]: 'Administrator Dashboard',
  [ROUTES.CHATBOT]: 'AI Chatbot',
  [ROUTES.CAMPUS_INFO]: 'Campus Information',
  [ROUTES.STUDY_ASSISTANT]: 'Study Assistant',
  [ROUTES.PDF_ANALYZER]: 'PDF Analyzer',
  [ROUTES.VOICE_ASSISTANT]: 'Voice Assistant',
  [ROUTES.SMART_CAMPUS]: 'Smart Campus Hub',
  [ROUTES.LOGIN]: 'Sign In',
  [ROUTES.REGISTER]: 'Create Account',
  [ROUTES.SETTINGS]: 'Profile & Settings',
  [ROUTES.ADMIN]: 'Admin Role Management',
};

export function getDashboardRouteForRole(role?: string | null, isBootstrappedAdmin?: boolean): string {
  if (isBootstrappedAdmin || role === 'admin') return ROUTES.ADMIN_DASHBOARD;
  if (role === 'faculty') return ROUTES.FACULTY_DASHBOARD;
  return ROUTES.STUDENT_DASHBOARD;
}
