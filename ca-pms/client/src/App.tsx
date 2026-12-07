import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from './components/common/Toast';
import { TopHeader } from './components/layout/TopHeader';
import { useAuth } from './context/AuthContext';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { CompletedWorkPage } from './pages/CompletedWorkPage';
import { DashboardPage } from './pages/DashboardPage';
import { FirmAdminPage } from './pages/FirmAdminPage';
import { FirmStatusListPage } from './pages/FirmStatusListPage';
import { FirmStatusOverviewPage } from './pages/FirmStatusOverviewPage';
import { LoginPage } from './pages/LoginPage';
import { MessagesPage } from './pages/MessagesPage';
import { MyWorkCategoryPage } from './pages/MyWorkCategoryPage';
import { MyWorkOverviewPage } from './pages/MyWorkOverviewPage';
import { NewTaskStep1ClientsPage } from './pages/NewTaskStep1ClientsPage';
import { NewTaskStep2WorkPage } from './pages/NewTaskStep2WorkPage';
import { SubmittedWorkPage } from './pages/SubmittedWorkPage';

function AuthenticatedLayout() {
  const { user } = useAuth();
  const isPrincipal = user?.role === 'PRINCIPAL';
  const isLead = user?.role === 'PRINCIPAL' || user?.role === 'MANAGER';

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col overflow-x-clip">
      <TopHeader />
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6 min-w-0">
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/my-work" element={<MyWorkOverviewPage />} />
          <Route
            path="/my-work/priority/:priority"
            element={<MyWorkCategoryPage />}
          />
          <Route
            path="/my-work/new/clients"
            element={<NewTaskStep1ClientsPage />}
          />
          <Route path="/my-work/new/work" element={<NewTaskStep2WorkPage />} />
          <Route path="/completed" element={<CompletedWorkPage />} />
          {isLead ? (
            <>
              <Route path="/firm-status" element={<FirmStatusOverviewPage />} />
              <Route
                path="/firm-status/pending"
                element={<FirmStatusListPage status="PENDING" />}
              />
              <Route
                path="/firm-status/completed"
                element={<FirmStatusListPage status="COMPLETED" />}
              />
              <Route path="/approvals" element={<ApprovalsPage />} />
              <Route
                path="/firm-admin"
                element={
                  isPrincipal ? (
                    <FirmAdminPage />
                  ) : (
                    <Navigate to="/dashboard" replace />
                  )
                }
              />
              <Route
                path="/submitted"
                element={<Navigate to="/approvals" replace />}
              />
            </>
          ) : (
            <>
              <Route path="/submitted" element={<SubmittedWorkPage />} />
              <Route
                path="/firm-status/*"
                element={<Navigate to="/dashboard" replace />}
              />
              <Route
                path="/approvals/*"
                element={<Navigate to="/dashboard" replace />}
              />
              <Route
                path="/firm-admin/*"
                element={<Navigate to="/dashboard" replace />}
              />
            </>
          )}
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">
          Loading CA Practice Desk...
        </div>
      </div>
    );
  }

  return (
    <>
      {user ? <AuthenticatedLayout /> : <LoginPage />}
      <ToastContainer />
    </>
  );
}

export default App;
