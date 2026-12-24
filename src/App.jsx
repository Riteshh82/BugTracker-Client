import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/Authcontext.jsx";
import { ThemeProvider } from "./context/ThemeContext";
import { SocketProvider } from "./context/Socketcontext";
import { FilterProvider } from "./context/FilterContext";
import Layout from "./components/layout/Layout";
import ErrorBoundary from "./components/ErrorBoundary";

const Landing = lazy(() => import("./pages/Landing"));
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
    <div role="status" aria-live="polite" aria-busy="true" className="min-h-[60vh] bg-notion-bg px-4 py-10">
      <span className="sr-only">Loading BugTrackr…</span>
      <div className="max-w-5xl mx-auto space-y-4" aria-hidden="true">
        <div className="skeleton h-8 w-56 rounded-lg" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-24 rounded-lg" />)}
        </div>
        <div className="skeleton h-64 rounded-lg" />
      </div>
    </div>
  );
}

const RootRoute = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoading />;
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
};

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
      <Link to="/" className="btn-primary">Go home</Link>
    </div>
  );
}

function AppRoutes() {
  return (
    <ErrorBoundary><Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<RootRoute />} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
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
    </Suspense></ErrorBoundary>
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
