import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth, normalizeEmail } from "../context/Authcontext.jsx";
import { apiErrorMessage } from "../api/axios";
import toast from "react-hot-toast";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const email = normalizeEmail(form.email);
    const nextErrors = {};
    if (!name) nextErrors.name = "Full name is required";
    if (!email) nextErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Enter a valid email address";
    if (form.password.length < 8) nextErrors.password = "Password must be at least 8 characters";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setLoading(true);
    try {
      // No role is sent; new accounts default to Developer on the server.
      await register({ name, email, password: form.password });
      toast.success("Account created!");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setErrors({ form: apiErrorMessage(err, "Registration failed. Please try again.") });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-notion-bg text-notion-text flex items-center justify-center p-4">
      <div aria-hidden="true" className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-notion-accent/10 rounded-full blur-3xl" />
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div aria-hidden="true" className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 mb-4 shadow-xl shadow-violet-500/20">
            <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-notion-text">Create Account</h1>
          <p className="text-notion-muted text-sm mt-1">Join your team on BugTrackr</p>
        </div>
        <div className="card border-notion-border/60 shadow-2xl">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {errors.form && <p role="alert" className="error-banner">{errors.form}</p>}
            <div>
              <label htmlFor="reg-name" className="label">Full Name</label>
              <input
                id="reg-name" name="name" type="text" autoComplete="name" autoFocus
                className="input" placeholder="John Doe"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "reg-name-error" : undefined}
                required
              />
              {errors.name && <p id="reg-name-error" role="alert" className="field-error">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="reg-email" className="label">Email</label>
              <input
                id="reg-email" name="email" type="email" autoComplete="email"
                className="input" placeholder="you@company.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "reg-email-error" : undefined}
                required
              />
              {errors.email && <p id="reg-email-error" role="alert" className="field-error">{errors.email}</p>}
            </div>
            <div>
              <label htmlFor="reg-password" className="label">Password</label>
              <input
                id="reg-password" name="password" type="password" autoComplete="new-password" minLength={8}
                className="input" placeholder="At least 8 characters"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "reg-password-error" : "reg-password-hint"}
                required
              />
              {errors.password
                ? <p id="reg-password-error" role="alert" className="field-error">{errors.password}</p>
                : <p id="reg-password-hint" className="field-hint">Use at least 8 characters.</p>}
            </div>
            <p className="field-hint">New accounts start with the Developer role. An Admin can change roles later.</p>
            <button id="reg-submit" type="submit" disabled={loading} className="btn-primary w-full justify-center mt-2">
              {loading ? (
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating account...
                </span>
              ) : "Create Account"}
            </button>
          </form>
          <p className="text-center text-notion-muted text-sm mt-4">
            Already have an account?{" "}
            <Link to="/login" className="text-notion-accent hover:underline font-medium">Sign in</Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
