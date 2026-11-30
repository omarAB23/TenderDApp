import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { WalletProvider } from './contexts/WalletContext';
import { RoleProvider } from './contexts/RoleContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { ConnectPage } from './pages/public/ConnectPage';
import { TendersListPage } from './pages/public/TendersListPage';
import { TenderDetailPage } from './pages/public/TenderDetailPage';
import { UnauthorizedPage } from './pages/public/UnauthorizedPage';

// Admin Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { CreateTenderPage } from './pages/admin/CreateTenderPage';
import { JuryManagement } from './pages/admin/JuryManagement';

// Company Pages
import { CompanyDashboard } from './pages/company/CompanyDashboard';
import { SubmitOfferPage } from './pages/company/SubmitOfferPage';
import { CompanySubmissionsPage } from './pages/company/CompanySubmissionsPage';

// Jury Pages
import { JuryDashboard } from './pages/jury/JuryDashboard';
import { JuryEvaluationPage } from './pages/jury/JuryEvaluationPage';
import { JuryVotingPage } from './pages/jury/JuryVotingPage';

// Results
import { ResultsPage } from './pages/results/ResultsPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <WalletProvider>
          <RoleProvider>
            <BrowserRouter>
            <Routes>
              <Route path="/" element={<AppLayout />}>
                {/* Public */}
                <Route index element={<LandingPage />} />
                <Route path="connect" element={<ConnectPage />} />
                <Route path="tenders" element={<TendersListPage />} />
                <Route path="tenders/:id" element={<TenderDetailPage />} />
                <Route path="results" element={<ResultsPage />} />
                <Route path="unauthorized" element={<UnauthorizedPage />} />

                {/* Admin (Protected - Admin uniquement) */}
                <Route
                  path="admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/create-tender"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <CreateTenderPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="admin/jury"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <JuryManagement />
                    </ProtectedRoute>
                  }
                />

                {/* Company (Protected - Entreprise uniquement) */}
                <Route
                  path="company"
                  element={
                    <ProtectedRoute allowedRoles={['company']}>
                      <CompanyDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="company/submit/:tenderId"
                  element={
                    <ProtectedRoute allowedRoles={['company']}>
                      <SubmitOfferPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="company/submissions"
                  element={
                    <ProtectedRoute allowedRoles={['company']}>
                      <CompanySubmissionsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Jury (Protected - Jury uniquement) */}
                <Route
                  path="jury"
                  element={
                    <ProtectedRoute allowedRoles={['jury']}>
                      <JuryDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jury/evaluations"
                  element={
                    <ProtectedRoute allowedRoles={['jury']}>
                      <JuryEvaluationPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jury/votes"
                  element={
                    <ProtectedRoute allowedRoles={['jury']}>
                      <JuryVotingPage />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
            </BrowserRouter>
          </RoleProvider>
        </WalletProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
