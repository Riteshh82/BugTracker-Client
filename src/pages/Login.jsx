import { useState } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth, normalizeEmail } from "../context/Authcontext.jsx";
import { apiErrorMessage } from "../api/axios";
import toast from "react-hot-toast";

// Only allow internal return paths (no open redirect).
function safeReturnTo(value) {
  if (!value || typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.startsWith("/login") || value.startsWith("/register")) return null;
  return value;
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const email = normalizeEmail(form.email);
    const nextErrors = {};
    if (!email) nextErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Enter a valid email address";
    if (!form.password) nextErrors.password = "Password is required";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setLoading(true);
    try {
      await login(email, form.password);
      toast.success("Welcome back!");
      let stored = null;
      try { stored = sessionStorage.getItem("returnTo"); sessionStorage.removeItem("returnTo"); } catch { /* ignore */ }
      const target =
        safeReturnTo(searchParams.get("returnTo")) ||
        safeReturnTo(location.state?.returnTo) ||
        safeReturnTo(stored) ||
        "/dashboard";
      navigate(target, { replace: true });
    } catch (err) {
      setErrors({ form: apiErrorMessage(err, "Login failed. Check your email and password.") });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-notion-bg text-notion-text flex items-center justify-center p-4">
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-notion-accent/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl" />
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div aria-hidden="true" className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 mb-4 shadow-xl shadow-violet-500/20">
            <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-notion-text">BugTrackr</h1>
          <p className="text-notion-muted text-sm mt-1">Sign in to your workspace</p>
        </div>
        <div className="card border-notion-border/60 shadow-2xl">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {errors.form && (
              <p role="alert" className="error-banner">{errors.form}</p>
            )}
            <div>
              <label htmlFor="login-email" className="label">Email</label>
              <input
                id="login-email" name="email" type="email" autoComplete="email" autoFocus
                className="input" placeholder="you@company.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                required
              />
              {errors.email && <p id="login-email-error" role="alert" className="field-error">{errors.email}</p>}
            </div>
            <div>
              <label htmlFor="login-password" className="label">Password</label>
              <input
                id="login-password" name="password" type="password" autoComplete="current-password"
                className="input" placeholder="••••••••"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "login-password-error" : undefined}
                required
              />
              {errors.password && <p id="login-password-error" role="alert" className="field-error">{errors.password}</p>}
            </div>
            <button id="login-submit" type="submit" disabled={loading} className="btn-primary w-full justify-center mt-2">
              {loading ? (
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in...
                </span>
              ) : "Sign In"}
            </button>
          </form>
          <p className="text-center text-notion-muted text-sm mt-4">
            Don't have an account?{" "}
            <Link to="/register" className="text-notion-accent hover:underline font-medium">Create one</Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
