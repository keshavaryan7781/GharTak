import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/useAuthStore.js';

import { AiAccessBox } from './components/AiAccessBox.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';

import JoinVisitPage from './pages/patient/JoinVisitPage.jsx';
import StoryReadbackPage from './pages/patient/StoryReadbackPage.jsx';
import WaitingPage from './pages/patient/WaitingPage.jsx';
import PlanCheckPage from './pages/patient/PlanCheckPage.jsx';
import DocumentsPage from './pages/patient/DocumentsPage.jsx';

import QueuePage from './pages/doctor/QueuePage.jsx';
import SummaryPage from './pages/doctor/SummaryPage.jsx';
import PlanEditorPage from './pages/doctor/PlanEditorPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RoleGuard({ allowedRole, children }) {
  const token = useAuthStore((s) => s.token);
  const role = useAuthStore((s) => s.role);

  if (!token || !role) {
    return <Navigate to="/" replace />;
  }
  if (allowedRole && role !== allowedRole) {
    return <Navigate to={role === 'doctor' ? '/doctor/queue' : '/patient/join'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AiAccessBox />
      <BrowserRouter>
        <Routes>
          {/* Auth Screens */}
          <Route path="/" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Patient Screens */}
          <Route
            path="/patient/join"
            element={
              <RoleGuard allowedRole="patient">
                <JoinVisitPage />
              </RoleGuard>
            }
          />
          <Route
            path="/patient/visit/:id/story"
            element={
              <RoleGuard allowedRole="patient">
                <StoryReadbackPage />
              </RoleGuard>
            }
          />
          <Route
            path="/patient/visit/:id/waiting"
            element={
              <RoleGuard allowedRole="patient">
                <WaitingPage />
              </RoleGuard>
            }
          />
          <Route
            path="/patient/visit/:id/plan"
            element={
              <RoleGuard allowedRole="patient">
                <PlanCheckPage />
              </RoleGuard>
            }
          />
          <Route
            path="/patient/visit/:id/documents"
            element={
              <RoleGuard allowedRole="patient">
                <DocumentsPage />
              </RoleGuard>
            }
          />

          {/* Doctor Screens */}
          <Route
            path="/doctor/queue"
            element={
              <RoleGuard allowedRole="doctor">
                <QueuePage />
              </RoleGuard>
            }
          />
          <Route
            path="/doctor/visit/:id/summary"
            element={
              <RoleGuard allowedRole="doctor">
                <SummaryPage />
              </RoleGuard>
            }
          />
          <Route
            path="/doctor/visit/:id/plan"
            element={
              <RoleGuard allowedRole="doctor">
                <PlanEditorPage />
              </RoleGuard>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
