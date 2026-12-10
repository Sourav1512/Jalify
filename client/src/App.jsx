import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import {
  LayoutDashboard,
  FileText,
  User,
  Users,
  CreditCard,
  BookOpen,
  Settings,
} from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { PublicConfigProvider } from './context/PublicConfigContext';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout } from './layouts/DashboardLayout';

import { PageLoader } from './components/ui/PageLoader';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const LegalPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })));
const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })));

const ApplyPage = lazy(() => import('./pages/candidate/ApplyPage').then((m) => ({ default: m.ApplyPage })));
const ApplicationConfirmationPage = lazy(() => import('./pages/candidate/ApplicationConfirmationPage').then((m) => ({ default: m.ApplicationConfirmationPage })));
const CandidateDashboardPage = lazy(() => import('./pages/candidate/CandidateDashboardPage').then((m) => ({ default: m.CandidateDashboardPage })));
const ApplicationDetailPage = lazy(() => import('./pages/candidate/ApplicationDetailPage').then((m) => ({ default: m.ApplicationDetailPage })));
const CandidateProfilePage = lazy(() => import('./pages/candidate/CandidateProfilePage').then((m) => ({ default: m.CandidateProfilePage })));
const AssessmentExamPage = lazy(() => import('./pages/candidate/AssessmentExamPage').then((m) => ({ default: m.AssessmentExamPage })));
const AssessmentResultPage = lazy(() => import('./pages/candidate/AssessmentResultPage').then((m) => ({ default: m.AssessmentResultPage })));

const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })));
const AdminApplicationsPage = lazy(() => import('./pages/admin/AdminApplicationsPage').then((m) => ({ default: m.AdminApplicationsPage })));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage').then((m) => ({ default: m.AdminPaymentsPage })));
const AdminQuestionsPage = lazy(() => import('./pages/admin/AdminQuestionsPage').then((m) => ({ default: m.AdminQuestionsPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })));

const CANDIDATE_NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/apply', label: 'Apply for Internship', icon: FileText },
  { to: '/dashboard/profile', label: 'My Profile', icon: User },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/applications', label: 'Candidates & Apps', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/questions', label: 'Assessment Bank', icon: BookOpen },
  { to: '/admin/settings', label: 'Drives & Exports', icon: Settings },
];

export function App() {
  return (
    <BrowserRouter>
      <PublicConfigProvider>
        <AuthProvider>
          <Suspense fallback={<PageLoader label="Loading page..." />}>
            <Routes>
            {/* Public Website */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/legal/:type" element={<LegalPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
            </Route>

            {/* Authenticated Candidate Portal */}
            <Route element={<ProtectedRoute roles={['candidate']} />}>
              <Route
                element={
                  <DashboardLayout
                    title="Candidate Portal"
                    subtitle="Candidate Menu"
                    navItems={CANDIDATE_NAV}
                  />
                }
              >
                <Route path="/dashboard" element={<CandidateDashboardPage />} />
                <Route path="/dashboard/profile" element={<CandidateProfilePage />} />
                <Route path="/apply" element={<ApplyPage />} />
                <Route
                  path="/applications/:applicationId/confirmation"
                  element={<ApplicationConfirmationPage />}
                />
                <Route path="/applications/:applicationId" element={<ApplicationDetailPage />} />
                <Route path="/assessment/:id/result" element={<AssessmentResultPage />} />
              </Route>

              {/* Distraction-free Assessment Mode */}
              <Route path="/assessment/:id" element={<AssessmentExamPage />} />
            </Route>

            {/* Secure Admin Dashboard */}
            <Route element={<ProtectedRoute roles={['admin']} />}>
              <Route
                element={
                  <DashboardLayout
                    title="Admin Console"
                    subtitle="Administration"
                    navItems={ADMIN_NAV}
                  />
                }
              >
                <Route path="/admin" element={<AdminOverviewPage />} />
                <Route path="/admin/applications" element={<AdminApplicationsPage />} />
                <Route path="/admin/payments" element={<AdminPaymentsPage />} />
                <Route path="/admin/questions" element={<AdminQuestionsPage />} />
                <Route path="/admin/settings" element={<AdminSettingsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </PublicConfigProvider>
    </BrowserRouter>
  );
}

export default App;
