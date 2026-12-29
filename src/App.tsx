/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ProtectedRoute } from './components/auth/ProtectedRoute.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { ROUTES, getDashboardRouteForRole } from './config/routes.ts';
import { AuthProvider, useAuth } from './hooks/useAuth.tsx';
import { LanguageProvider } from './hooks/useLanguage.tsx';
import { useTheme } from './hooks/useTheme.ts';
import { AdminPage } from './pages/AdminPage.tsx';
import { CampusInfoPage } from './pages/CampusInfoPage.tsx';
import { ChatbotPage } from './pages/ChatbotPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { PdfAnalyzerPage } from './pages/PdfAnalyzerPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { SmartCampusPage } from './pages/SmartCampusPage.tsx';
import { StudyAssistantPage } from './pages/StudyAssistantPage.tsx';
import { VoiceAssistantPage } from './pages/VoiceAssistantPage.tsx';
import { AdminDashboardPage } from './pages/dashboards/AdminDashboardPage.tsx';
import { FacultyDashboardPage } from './pages/dashboards/FacultyDashboardPage.tsx';
import { StudentDashboardPage } from './pages/dashboards/StudentDashboardPage.tsx';

function DashboardRedirect() {
  const { profile, isBootstrappedAdmin } = useAuth();
  return <Navigate to={getDashboardRouteForRole(profile?.role, isBootstrappedAdmin)} replace />;
}

function AppRoutes() {
  useTheme();

  return (
    <AppShell>
      <Routes>
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={ROUTES.CAMPUS_INFO} element={<CampusInfoPage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.REGISTER} element={<RegisterPage />} />

        <Route
          path={ROUTES.DASHBOARD}
          element={
            <ProtectedRoute>
              <DashboardRedirect />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDENT_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.FACULTY_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={['faculty']}>
              <FacultyDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN_DASHBOARD}
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path={ROUTES.CHATBOT}
          element={
            <ProtectedRoute>
              <ChatbotPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.STUDY_ASSISTANT}
          element={
            <ProtectedRoute>
              <StudyAssistantPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.PDF_ANALYZER}
          element={
            <ProtectedRoute>
              <PdfAnalyzerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.VOICE_ASSISTANT}
          element={
            <ProtectedRoute>
              <VoiceAssistantPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.SMART_CAMPUS}
          element={
            <ProtectedRoute>
              <SmartCampusPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.SETTINGS}
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.ADMIN}
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <LanguageProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </LanguageProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
