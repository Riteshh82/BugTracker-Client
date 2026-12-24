import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { getAnalytics, getProjects, getModules, getFeatures } from "../api";
import { apiErrorMessage } from "../api/axios";
import toast from "react-hot-toast";
import { useAuth } from "../context/Authcontext.jsx";
import { useFilters } from "../context/FilterContext";

import { PRIORITY_COLORS, STATUS_COLORS, SEVERITY_COLORS, PRIORITIES, SEVERITIES, STATUSES } from "../utils/constants";
import { seriesFromAggregate, pieSeries, bugsOverTimeSeries, hasChartData } from "../utils/dashboardData";
import { Avatar } from "../components/ui";

const StatCard = ({ label, value, icon, color, sub }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
    <div className="flex items-center justify-between">
      <p className="text-xs text-notion-muted font-medium uppercase tracking-wide">{label}</p>
      {icon ? <span className="text-lg" aria-hidden="true">{icon}</span> : null}
    </div>
    <p className={`text-2xl font-semibold tracking-tight ${color || "text-notion-text"}`}>{value ?? "—"}</p>
    {sub && <p className="text-xs text-notion-muted">{sub}</p>}
  </motion.div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-notion-surface border border-notion-border rounded-lg px-3 py-2 shadow-xl">
      {label && <p className="text-xs text-notion-muted mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="text-xs font-semibold" style={{ color: p.color || p.fill }}>{p.name}: {p.value}</p>
      ))}
    </div>
  );
};

const ChartCard = ({ title, series, children, emptyMessage }) => (
  <section className="card col-span-1" aria-label={title}>
    <h2 className="text-sm font-semibold text-notion-text mb-1">{title}</h2>
    {hasChartData(series) ? children : (
      <div className="h-[200px] flex flex-col items-center justify-center text-center px-4">
        <p className="text-sm font-medium text-notion-text">No data yet</p>
        <p className="text-xs text-notion-muted mt-1">{emptyMessage || 'This chart fills in as bugs are reported.'}</p>
      </div>
    )}
  </section>
);

export default function Dashboard() {
  const { user } = useAuth();
  const { filters, setFilter, setMany } = useFilters();

  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [modules, setModules] = useState([]);
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load projects once
  useEffect(() => {
    getProjects()
      .then(r => setProjects(r.data.projects || []))
      .catch(err => toast.error(apiErrorMessage(err, "Could not load projects")));
  }, []);

  // Load modules when project changes
  useEffect(() => {
    if (!filters.project) { setModules([]); setFeatures([]); setFilter('module', ''); setFilter('feature', ''); return; }
    getModules(filters.project)
      .then(r => setModules(r.data.modules || []))
      .catch(err => toast.error(apiErrorMessage(err, "Could not load modules")));
    setFilter('module', '');
    setFilter('feature', '');
  }, [filters.project]);

  // Load features when module changes
  useEffect(() => {
    if (!filters.module) { setFeatures([]); setFilter('feature', ''); return; }
    getFeatures(filters.module)
      .then(r => setFeatures(r.data.features || []))
      .catch(err => toast.error(apiErrorMessage(err, "Could not load features")));
    setFilter('feature', '');
  }, [filters.module]);

  const fetchAnalytics = useCallback(() => {
    setLoading(true);
    const params = {};
    if (filters.project) params.project = filters.project;
    if (filters.module) params.module = filters.module;
    if (filters.feature) params.feature = filters.feature;
    getAnalytics(params)
      .then(r => { setData(r.data); setError(""); })
      .catch(err => setError(apiErrorMessage(err, "Could not load dashboard data")))
      .finally(() => setLoading(false));
  }, [filters.project, filters.module, filters.feature]);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  if (loading && !data)
    return (
      <div role="status" aria-label="Loading dashboard" aria-busy="true" className="max-w-7xl mx-auto space-y-4">
        <span className="sr-only">Loading dashboard…</span>
        <div aria-hidden="true" className="skeleton h-10 w-64 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} aria-hidden="true" className="stat-card skeleton h-24" />)}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <div key={i} aria-hidden="true" className="card skeleton h-[260px]" />)}
        </div>
      </div>
    );

  const { stats, byPriority, byStatus, bySeverity, bugsOverTime, topReporters } = data || {};
  const pieByPriority = pieSeries(byPriority, PRIORITIES, PRIORITY_COLORS);
  const pieBySeverity = pieSeries(bySeverity, SEVERITIES, SEVERITY_COLORS);
  const barByStatus = seriesFromAggregate(byStatus, STATUSES, STATUS_COLORS);
  const lineData = bugsOverTimeSeries(bugsOverTime, 30);

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-notion-text">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"},{" "}
            {user?.name?.split(" ")[0]}
          </h1>
          <p className="text-notion-muted text-xs mt-0.5">Release-readiness overview across your projects</p>
        </div>

        {/* Context filters: Project → Module → Feature */}
        <div className="flex items-center gap-2 flex-wrap">
          <label htmlFor="dashboard-project" className="sr-only">Filter by project</label>
          <select id="dashboard-project" className="input input-sm w-44" value={filters.project} onChange={e => setFilter('project', e.target.value)}>
            <option value="">All Projects</option>
            {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
          {modules.length > 0 && (
            <>
            <label htmlFor="dashboard-module" className="sr-only">Filter by module</label>
            <select id="dashboard-module" className="input input-sm w-40" value={filters.module} onChange={e => setFilter('module', e.target.value)}>
              <option value="">All Modules</option>
              {modules.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}
            </select>
            </>
          )}
          {features.length > 0 && (
            <>
            <label htmlFor="dashboard-feature" className="sr-only">Filter by feature</label>
            <select id="dashboard-feature" className="input input-sm w-40" value={filters.feature} onChange={e => setFilter('feature', e.target.value)}>
              <option value="">All Features</option>
              {features.map(f => <option key={f._id} value={f._id}>{f.name}</option>)}
            </select>
            </>
          )}
          {(filters.project || filters.module || filters.feature) && (
            <button
              onClick={() => setMany({ project: '', module: '', feature: '' })}
              className="text-xs text-red-400 border border-red-400/30 hover:bg-red-400/10 px-2.5 py-1.5 rounded-lg transition-all"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={fetchAnalytics} disabled={loading} className="btn-secondary btn-sm shrink-0">{loading ? "Retrying…" : "Retry"}</button>
        </div>
      )}

      {!error && stats && stats.totalBugs === 0 && (
        <p role="status" className="text-sm text-notion-muted">No bugs yet for this selection — charts will fill in as bugs are reported.</p>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-busy={loading}>
        <StatCard label="Total Bugs" value={stats?.totalBugs} color="text-notion-text" />
        <StatCard label="Open" value={stats?.openBugs} color="text-red-600 dark:text-red-400" sub="Needs attention" />
        <StatCard label="Ready for Retest" value={stats?.readyForRetestBugs} color="text-pink-600 dark:text-pink-400" sub="QA queue" />
        <StatCard label="Verified" value={stats?.verifiedBugs} color="text-emerald-600 dark:text-emerald-400" sub="Release-ready" />
        <StatCard label="Overdue" value={stats?.overdueBugs} color="text-red-600 dark:text-red-400" sub="Past due date" />
        <StatCard label="Due in 7 days" value={stats?.dueSoonBugs} color="text-amber-600 dark:text-amber-400" />
        <StatCard label="Unassigned" value={stats?.unassignedBugs} color="text-yellow-700 dark:text-yellow-400" sub="Needs an owner" />
        <StatCard label="Reopened" value={stats?.reopenedBugs} color="text-orange-600 dark:text-orange-400" sub="Watch these" />
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ChartCard title="By Priority" series={pieByPriority}>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieByPriority} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={3} isAnimationActive={false}>
                  {pieByPriority.map(entry => <Cell key={entry.name} fill={entry.fill} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={v => <span className="text-xs text-notion-muted">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="By Severity" series={pieBySeverity}>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieBySeverity} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={3} isAnimationActive={false}>
                  {pieBySeverity.map(entry => <Cell key={entry.name} fill={entry.fill} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={v => <span className="text-xs text-notion-muted">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="By Status" series={barByStatus}>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barByStatus} barSize={18} margin={{ top: 8, right: 4, bottom: 24, left: -18 }}>
                <XAxis dataKey="name" tick={{ fill: "#888", fontSize: 10 }} axisLine={false} tickLine={false} interval={0} angle={-28} textAnchor="end" height={48} />
                <YAxis allowDecimals={false} tick={{ fill: "#888", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(82,82,91,0.08)" }} />
                <Bar dataKey="count" name="Bugs" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {barByStatus.map(entry => <Cell key={entry.name} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Bugs over time + top reporters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="card md:col-span-2" aria-label="Bugs over time">
          <h2 className="text-sm font-semibold text-notion-text mb-1">Bugs Over Time (30d)</h2>
          {!hasChartData(lineData) ? (
            <div className="h-[220px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-notion-text">No bugs reported in the last 30 days</p>
              <p className="text-xs text-notion-muted mt-1">New reports will appear here day by day.</p>
            </div>
          ) : (
          <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={lineData}>
              <XAxis dataKey="date" tick={{ fill: "#888", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#888", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: "#52525b", strokeWidth: 1, strokeDasharray: "4 4" }} />
              <Line type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={2} dot={false} activeDot={{ r: 5 }} name="Bugs" isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          </div>
          )}
        </section>

        <div className="card">
          <h2 className="text-sm font-semibold text-notion-text mb-4">Top Reporters</h2>
          {!topReporters?.length ? (
            <p className="text-notion-muted text-xs text-center py-4">No data yet</p>
          ) : (
            <div className="space-y-3">
              {(topReporters || []).map((r, i) => (
                <div key={r._id} className="flex items-center gap-3">
                  <span className="text-xs text-notion-muted w-4">{i + 1}</span>
                  <Avatar name={r.name} size={24} />
                  <span className="text-xs text-notion-text flex-1 truncate">{r.name}</span>
                  <span className="text-xs font-semibold text-notion-text">{r.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
