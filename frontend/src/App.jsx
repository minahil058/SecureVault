import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { ROUTES } from './config/routes';
import { AuthProvider } from './context/AuthContext';
import DashboardPage from './pages/DashboardPage';
import EncryptionLabPage from './pages/EncryptionLabPage';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import MyFilesPage from './pages/MyFilesPage';
import NotFoundPage from './pages/NotFoundPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import SecurityLogsPage from './pages/SecurityLogsPage';
import SystemHealthPage from './pages/SystemHealthPage';
import UploadFilesPage from './pages/UploadFilesPage';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
          <Route path={ROUTES.SYSTEM_HEALTH} element={<SystemHealthPage />} />

          <Route
            path={ROUTES.DASHBOARD}
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.FILES}
            element={
              <ProtectedRoute>
                <MyFilesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.UPLOAD}
            element={
              <ProtectedRoute>
                <UploadFilesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ENCRYPTION_LAB}
            element={
              <ProtectedRoute>
                <EncryptionLabPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.SECURITY_LOGS}
            element={
              <ProtectedRoute>
                <SecurityLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.PROFILE}
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Backwards-compatible aliases */}
          <Route path="/vault" element={<Navigate to={ROUTES.FILES} replace />} />
          <Route path="/auth" element={<Navigate to={ROUTES.LOGIN} replace />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
