import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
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

import { LandingPage } from './pages/LandingPage';
import { LegalPage } from './pages/LegalPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';

import { ApplyPage } from './pages/candidate/ApplyPage';
import { ApplicationConfirmationPage } from './pages/candidate/ApplicationConfirmationPage';
import { CandidateDashboardPage } from './pages/candidate/CandidateDashboardPage';
import { ApplicationDetailPage } from './pages/candidate/ApplicationDetailPage';
import { CandidateProfilePage } from './pages/candidate/CandidateProfilePage';
import { AssessmentExamPage } from './pages/candidate/AssessmentExamPage';
import { AssessmentResultPage } from './pages/candidate/AssessmentResultPage';

import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminApplicationsPage } from './pages/admin/AdminApplicationsPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminQuestionsPage } from './pages/admin/AdminQuestionsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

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
        </AuthProvider>
      </PublicConfigProvider>
    </BrowserRouter>
  );
}

export default App;
