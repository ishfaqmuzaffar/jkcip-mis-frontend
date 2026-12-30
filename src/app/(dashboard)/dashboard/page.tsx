"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi, logframeApi } from "@/lib/api";
import { formatNumber, formatPercent, formatCurrency, formatDate, getPriorityMeta, progressColor } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  RadialBarChart,
  RadialBar,
} from "recharts";
import {
  Users,
  FolderOpen,
  Briefcase,
  CheckSquare,
  TrendingUp,
  Target,
  Activity,
  ArrowUpRight,
  AlertTriangle,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";

const OUTCOME_COLORS = ["#15803d", "#16a34a", "#d97706", "#e07b39", "#7c3aed", "#0369a1"];

export default function DashboardPage() {
  const router = useRouter();
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: dashboardApi.getStats,
  });

  const { data: overview } = useQuery({
    queryKey: ["dashboard-overview"],
    queryFn: dashboardApi.getOverview,
  });

  const { data: logframeDash } = useQuery({
    queryKey: ["logframe-dashboard"],
    queryFn: () => logframeApi.getDashboard(),
  });

  const { data: outcomes } = useQuery({
    queryKey: ["outcome-performance"],
    queryFn: () => logframeApi.getOutcomePerformance(),
  });

  const { data: roleWidgets } = useQuery({
    queryKey: ["dashboard-role-widgets"],
    queryFn: dashboardApi.getRoleWidgets,
  });

  const statCards = [
    {
      label: "Total Schemes",
      value: stats?.totalSchemes ?? 0,
      icon: FolderOpen,
      color: "text-brand-700",
      bg: "bg-brand-50",
      sub: `${stats?.activeSchemes ?? 0} active`,
      href: "/schemes",
    },
    {
      label: "Total Projects",
      value: stats?.totalProjects ?? 0,
      icon: Briefcase,
      color: "text-blue-700",
      bg: "bg-blue-50",
      sub: `${stats?.ongoingProjects ?? 0} ongoing`,
      href: "/projects",
    },
    {
      label: "Beneficiaries",
      value: stats?.totalBeneficiaries ?? 0,
      icon: Users,
      color: "text-purple-700",
      bg: "bg-purple-50",
      sub: `${stats?.approvedBeneficiaries ?? 0} approved`,
      href: "/beneficiaries",
    },
    {
      label: "Pending Approvals",
      value: stats?.pendingApprovals ?? 0,
      icon: CheckSquare,
      color: "text-saffron-700",
      bg: "bg-saffron-50",
      sub: "require action",
      href: "/approvals?status=PENDING",
    },
  ];

  // Build outcomes chart data
  const outcomeChartData =
    outcomes?.map((o, i) => ({
      name: o.code,
      fullName: o.title.length > 40 ? o.title.substring(0, 40) + "…" : o.title,
      achievement: Math.round(o.achievementRate),
      indicators: o.indicators,
      achieved: o.achievedIndicators,
      fill: OUTCOME_COLORS[i % OUTCOME_COLORS.length],
    })) ?? [];

  // Projects by status pie
  const projectStatus = overview?.projectsByStatus
    ? Object.entries(overview.projectsByStatus).map(([k, v]) => ({ name: k, value: v }))
    : [];

  const PIE_COLORS = ["#15803d", "#d97706", "#0369a1", "#7c3aed"];

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Logframe summary banner */}
      {logframeDash && (
        <Link
          href="/logframe"
          className="bg-sidebar rounded-xl p-5 flex flex-wrap gap-6 items-center hover:ring-2 hover:ring-brand-400/60 transition-shadow cursor-pointer"
        >
          <div className="flex-1">
            <p className="text-white/50 text-xs font-semibold uppercase tracking-wider mb-1">
              Logframe Achievement Rate
            </p>
            <div className="flex items-end gap-3">
              <p className="text-4xl font-bold text-white font-display">
                {formatPercent(logframeDash.achievementRate)}
              </p>
              <p className="text-white/60 text-sm mb-1">
                {logframeDash.achievedIndicators} / {logframeDash.totalIndicators} indicators on target
              </p>
            </div>
          </div>
          <div className="flex gap-6">
            {[
              { label: "Annual Target", value: formatNumber(logframeDash.totals.annualTarget) },
              { label: "Annual Result", value: formatNumber(logframeDash.totals.annualResult) },
              { label: "Achievement", value: formatPercent(logframeDash.totals.annualAchievementPercent) },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-white font-bold text-xl font-display">{s.value}</p>
                <p className="text-white/50 text-xs">{s.label}</p>
              </div>
            ))}
          </div>
          <ArrowUpRight className="w-4 h-4 text-white/40 flex-shrink-0" />
        </Link>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="stat-card flex items-center gap-4 hover:border-brand-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0", card.bg)}>
                <Icon className={cn("w-5 h-5", card.color)} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-2xl font-bold text-slate-900 font-display">
                  {statsLoading ? "—" : formatNumber(card.value)}
                </p>
                <p className="text-xs font-medium text-slate-600">{card.label}</p>
                <p className="text-xs text-slate-400">{card.sub}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 transition-colors flex-shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* My Recent Entries — FIELD tier only (backend returns this only for FIELD users) */}
      {roleWidgets?.myEntries && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <Link href="/beneficiaries" className="group">
              <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                My Recent Entries
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
              </h3>
              <p className="text-xs text-slate-500">Beneficiaries you've registered</p>
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {[
              { label: "Added (7 days)", value: roleWidgets.myEntries.last7Days, color: "text-brand-700", bg: "bg-brand-50" },
              { label: "Added (30 days)", value: roleWidgets.myEntries.last30Days, color: "text-blue-700", bg: "bg-blue-50" },
              { label: "Missing GPS", value: roleWidgets.myEntries.missingGps, color: "text-saffron-700", bg: "bg-saffron-50" },
              { label: "Missing Phone", value: roleWidgets.myEntries.missingPhone, color: "text-red-700", bg: "bg-red-50" },
            ].map((t) => (
              <div key={t.label} className={cn("rounded-xl p-3", t.bg)}>
                <p className={cn("text-xl font-bold font-display", t.color)}>{formatNumber(t.value)}</p>
                <p className="text-[11px] text-slate-600">{t.label}</p>
              </div>
            ))}
          </div>
          {roleWidgets.myEntries.recent.length > 0 ? (
            <div className="space-y-1">
              {roleWidgets.myEntries.recent.map((b) => (
                <Link
                  key={b.id}
                  href={`/beneficiaries?search=${encodeURIComponent(b.uhid || b.referenceNumber)}`}
                  className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <UserPlus className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
                    <span className="font-medium text-slate-800 truncate">{b.fullName}</span>
                    <span className="text-slate-400 text-xs">{b.village || b.district || ""}</span>
                  </div>
                  <span className="text-xs text-slate-400 flex-shrink-0">{formatDate(b.createdAt)}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400 text-center py-4">No entries yet — start registering beneficiaries.</p>
          )}
        </div>
      )}

      {/* Role widgets — AWPB pipeline, pending approvals, data quality (not shown for FIELD) */}
      {roleWidgets && (roleWidgets.awpb.length > 0 || roleWidgets.pendingApprovals.length > 0 || roleWidgets.dataQuality) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {roleWidgets.awpb.length > 0 && (
            <div className="card p-5">
              <Link href="/awpb" className="group">
                <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                  AWPB Pipeline
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
                </h3>
                <p className="text-xs text-slate-500 mb-3">{roleWidgets.scopeLabel}</p>
              </Link>
              <div className="space-y-2">
                {roleWidgets.awpb.map((a) => (
                  <div key={a.status} className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">{a.label}</span>
                    <span className="font-medium text-slate-800">
                      {a.count} <span className="text-slate-400 font-normal">· {formatCurrency(a.totalBudget)}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card p-5">
            <Link href="/approvals?status=PENDING" className="group">
              <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                Pending Approvals
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
              </h3>
              <p className="text-xs text-slate-500 mb-3">Needing your sign-off</p>
            </Link>
            {roleWidgets?.pendingApprovals.length ? (
              <div className="space-y-2">
                {roleWidgets.pendingApprovals.map((a) => {
                  const meta = getPriorityMeta(a.priority as any);
                  return (
                    <Link
                      key={a.id}
                      href="/approvals?status=PENDING"
                      className="flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors rounded-lg px-1.5 py-1 -mx-1.5"
                    >
                      <span className="text-sm text-slate-700 truncate">{a.title}</span>
                      <span className={cn("badge text-[10px] flex-shrink-0", meta.color)}>{meta.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-4">Nothing pending</p>
            )}
          </div>

          {roleWidgets.dataQuality && (
            <div className="card p-5">
              <Link href="/map?tab=gps" className="group">
                <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                  Data Quality
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
                </h3>
                <p className="text-xs text-slate-500 mb-3">GPS capture &amp; duplicate checks</p>
              </Link>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "No GPS", value: roleWidgets.dataQuality.noGps },
                  { label: "Crowded spots", value: roleWidgets.dataQuality.crowdedSpots },
                  { label: `Far (>${roleWidgets.dataQuality.farKm}km)`, value: roleWidgets.dataQuality.farFromBlock },
                  { label: "Multi-scheme dup.", value: roleWidgets.duplicates?.multiScheme ?? 0 },
                ].map((t) => (
                  <Link key={t.label} href="/map?tab=duplicates" className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-brand-700">
                    <AlertTriangle className="w-3 h-3 text-saffron-500 flex-shrink-0" />
                    <span className="font-semibold text-slate-800">{formatNumber(t.value)}</span> {t.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Outcome achievement chart */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <Link href="/logframe" className="group">
              <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                Outcome Achievement
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
              </h3>
              <p className="text-xs text-slate-500">% of indicators on target per outcome</p>
            </Link>
            <div className="flex items-center gap-1 text-xs text-brand-700 font-medium">
              <Activity className="w-3.5 h-3.5" />
              Live
            </div>
          </div>
          {outcomeChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={outcomeChartData} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  content={({ payload }) => {
                    if (!payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-lg text-xs">
                        <p className="font-semibold text-slate-800 mb-1">{d.fullName}</p>
                        <p className="text-brand-700">Achievement: {d.achievement}%</p>
                        <p className="text-slate-500">
                          {d.achieved}/{d.indicators} indicators
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="achievement"
                  radius={[6, 6, 0, 0]}
                  cursor="pointer"
                  onClick={() => router.push("/logframe")}
                >
                  {outcomeChartData.map((entry, index) => (
                    <Cell key={index} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-400 text-sm">
              No outcome data available yet
            </div>
          )}
        </div>

        {/* Projects by status pie */}
        <div className="card p-5">
          <div className="mb-4">
            <Link href="/projects" className="group">
              <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                Projects by Status
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
              </h3>
              <p className="text-xs text-slate-500">Current distribution</p>
            </Link>
          </div>
          {projectStatus.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={projectStatus}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  dataKey="value"
                  paddingAngle={3}
                  cursor="pointer"
                  onClick={(entry: any) => router.push(`/projects?status=${entry.name}`)}
                >
                  {projectStatus.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ payload }) => {
                    if (!payload?.length) return null;
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-2 shadow-lg text-xs">
                        <p className="font-medium text-slate-800">{payload[0].name}</p>
                        <p className="text-slate-600">{payload[0].value} projects</p>
                      </div>
                    );
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px", color: "#64748b" }}
                  formatter={(value) =>
                    value.toString().replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-slate-400 text-sm">
              No project data yet
            </div>
          )}
        </div>
      </div>

      {/* Logframe level breakdown */}
      {logframeDash?.byLevel && logframeDash.byLevel.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <Link href="/logframe" className="group">
              <h3 className="font-semibold text-slate-800 group-hover:text-brand-700 transition-colors inline-flex items-center gap-1">
                Indicators by Logframe Level
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-600 transition-colors" />
              </h3>
              <p className="text-xs text-slate-500">Achievement rate across Results Hierarchy</p>
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="table-th">Level</th>
                  <th className="table-th text-right">Indicators</th>
                  <th className="table-th text-right">Annual Target</th>
                  <th className="table-th text-right">Annual Result</th>
                  <th className="table-th text-right">Achievement</th>
                  <th className="table-th">Progress</th>
                </tr>
              </thead>
              <tbody>
                {logframeDash.byLevel.map((row) => {
                  const pct = row.totals?.annualAchievementPercent ?? 0;
                  return (
                    <tr
                      key={row.level}
                      onClick={() => router.push("/logframe")}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="table-td">
                        <span className="badge bg-brand-50 text-brand-700 font-medium">
                          {row.level.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="table-td text-right font-medium">{row.indicators}</td>
                      <td className="table-td text-right text-slate-500">
                        {formatNumber(row.totals?.annualTarget ?? 0)}
                      </td>
                      <td className="table-td text-right text-slate-500">
                        {formatNumber(row.totals?.annualResult ?? 0)}
                      </td>
                      <td className="table-td text-right font-semibold text-brand-700">
                        {formatPercent(pct)}
                      </td>
                      <td className="table-td w-40">
                        <div className="progress-bar">
                          <div
                            className={cn("progress-fill", progressColor(pct))}
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
