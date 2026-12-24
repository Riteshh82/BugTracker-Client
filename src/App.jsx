import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/Authcontext.jsx";
import { ThemeProvider } from "./context/ThemeContext";
import { SocketProvider } from "./context/Socketcontext";
import { FilterProvider } from "./context/FilterContext";
import Layout from "./components/layout/Layout";

const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Projects = lazy(() => import("./pages/Projects"));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const BugTable = lazy(() => import("./pages/BugTable"));
const KanbanBoard = lazy(() => import("./pages/KanbanBoard"));
const BugDetail = lazy(() => import("./pages/BugDetail"));
const NewBug = lazy(() => import("./pages/NewBug"));
const EditBug = lazy(() => import("./pages/EditBug"));
const Profile = lazy(() => import("./pages/Profile"));
const Trash = lazy(() => import("./pages/Trash"));
const MyWork = lazy(() => import("./pages/MyWork"));
const Inbox = lazy(() => import("./pages/Inbox"));
const Settings = lazy(() => import("./pages/Settings"));

function PageLoading() {
  return (
    <div role="status" aria-live="polite" className="min-h-[50vh] flex items-center justify-center bg-notion-bg">
      <div className="flex flex-col items-center gap-4">
        <div aria-hidden="true" className="w-7 h-7 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-notion-muted text-sm">Loading BugTrackr...</p>
      </div>
    </div>
  );
}

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoading />;
  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace state={{ returnTo }} />;
  }
  return children;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoading />;
  return !user ? children : <Navigate to="/dashboard" replace />;
};

function NotFound() {
  return (
    <div className="max-w-md mx-auto text-center py-24">
      <h1 className="text-2xl font-bold text-notion-text mb-2">Page not found</h1>
      <p className="text-notion-muted text-sm mb-6">That page does not exist or may have been moved.</p>
      <Link to="/dashboard" className="btn-primary">Go to dashboard</Link>
    </div>
  );
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="my-work" element={<MyWork />} />
          <Route path="inbox" element={<Inbox />} />
          <Route path="settings" element={<Settings />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectDetail />} />
          <Route path="projects/:id/bugs" element={<BugTable />} />
          <Route path="projects/:id/kanban" element={<KanbanBoard />} />
          <Route path="bugs/new" element={<NewBug />} />
          <Route path="bugs/:id" element={<BugDetail />} />
          <Route path="bugs/:id/edit" element={<EditBug />} />
          <Route path="profile" element={<Profile />} />
          <Route path="trash" element={<Trash />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SocketProvider>
            <FilterProvider>
              <AppRoutes />
              <Toaster
                position="top-right"
                toastOptions={{
                  style: {
                    background: "rgb(var(--notion-surface))",
                    color: "rgb(var(--notion-text))",
                    border: "1px solid rgb(var(--notion-border))",
                    borderRadius: "8px",
                    fontSize: "13px",
                  },
                  success: { iconTheme: { primary: "#18181b", secondary: "#fff" } },
                }}
              />
            </FilterProvider>
          </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
