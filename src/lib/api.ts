import axios, { AxiosError, AxiosInstance } from "axios";
import {
  AuthResponse,
  Approval,
  ApprovalStatus,
  Beneficiary,
  CreateApprovalDto,
  CreateBeneficiaryDto,
  CreateProjectDto,
  CreateSchemeDto,
  AuditEntry,
  PortalSyncRun,
  PortalSyncStatus,
  GisPointsResponse,
  GisPointDetail,
  GisArea,
  GisNearResult,
  GisDuplicateSummary,
  GisDuplicateResult,
  GisGpsQuality,
  GisFarItem,
  CreateUserDto,
  ScopeOptions,
  DashboardOverview,
  DashboardStats,
  Indicator,
  LogframeDashboard,
  LogframeNode,
  OutcomePerformance,
  Project,
  Scheme,
  SecapScreening,
  SecapSummary,
  UpdateApprovalStatusDto,
  UpsertProgressDto,
  User,
} from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

function createApiClient(): AxiosInstance {
  const client = axios.create({
    baseURL: API_BASE,
    headers: { "Content-Type": "application/json" },
    timeout: 30000,
  });

  // Attach token from localStorage on every request
  client.interceptors.request.use((config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("jkcip_token");
      if (token) {
        config.headers["Authorization"] = `Bearer ${token}`;
      }
    }
    return config;
  });

  // Handle 401 globally
  client.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
      // A failed sign-in (or a wrong MFA code) is also a 401; let the login page
      // show its message (e.g. the lockout notice) instead of reloading.
      const url = error.config?.url ?? "";
      const isLogin = url.includes("/auth/login") || url.includes("/auth/mfa/verify-login");
      if (error.response?.status === 401 && !isLogin && typeof window !== "undefined") {
        localStorage.removeItem("jkcip_token");
        localStorage.removeItem("jkcip_user");
        window.location.href = "/login";
      }
      return Promise.reject(error);
    }
  );

  return client;
}

export const api = createApiClient();

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>("/auth/login", { email, password });
    return data;
  },
  changePassword: async (currentPassword: string, newPassword: string): Promise<{ accessToken: string }> => {
    const { data } = await api.post("/auth/change-password", { currentPassword, newPassword });
    return data;
  },
  me: async (): Promise<User> => {
    const { data } = await api.get<User>("/auth/me");
    return data;
  },
};

// ─── MFA ──────────────────────────────────────────────────────────────────────
export const mfaApi = {
  setup: async (): Promise<{ secret: string; qrDataUrl: string }> => {
    const { data } = await api.post("/auth/mfa/setup");
    return data;
  },
  confirmSetup: async (code: string): Promise<{ backupCodes: string[] }> => {
    const { data } = await api.post("/auth/mfa/confirm-setup", { code });
    return data;
  },
  disable: async (password: string, code: string): Promise<{ message: string }> => {
    const { data } = await api.post("/auth/mfa/disable", { password, code });
    return data;
  },
  verifyLogin: async (mfaToken: string, code: string): Promise<{ accessToken: string }> => {
    const { data } = await api.post("/auth/mfa/verify-login", { mfaToken, code });
    return data;
  },
};

// ─── SECAP ────────────────────────────────────────────────────────────────────
export const secapApi = {
  summary: async (): Promise<SecapSummary> => {
    const { data } = await api.get<SecapSummary>("/secap/summary");
    return data;
  },
  findAll: async (): Promise<SecapScreening[]> => {
    const { data } = await api.get<SecapScreening[]>("/secap");
    return data;
  },
  findByProject: async (projectId: number): Promise<SecapScreening | null> => {
    const { data } = await api.get<SecapScreening | null>(`/secap/project/${projectId}`);
    return data;
  },
  upsert: async (projectId: number, dto: Partial<SecapScreening>): Promise<SecapScreening> => {
    const { data } = await api.put<SecapScreening>(`/secap/project/${projectId}`, dto);
    return data;
  },
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const { data } = await api.get<DashboardStats>("/dashboard/stats");
    return data;
  },
  getOverview: async (): Promise<DashboardOverview> => {
    const { data } = await api.get<DashboardOverview>("/dashboard/overview");
    return data;
  },
  getActivity: async (): Promise<any> => {
    const { data } = await api.get("/dashboard/activity");
    return data;
  },
  getRoleWidgets: async (): Promise<RoleWidgets> => {
    const { data } = await api.get<RoleWidgets>("/dashboard/role");
    return data;
  },
};

// ─── Role-specific dashboard widgets ─────────────────────────────────────────
export type AwpbStatusSummary = { status: string; label: string; count: number; totalBudget: number };
export type PendingApprovalSummary = {
  id: number; title: string; referenceNo: string; department: string;
  priority: string; dueDate: string | null; createdAt: string;
};
export type DataQualitySummary = {
  total: number; noGps: number; placeholder: number; crowded: number; crowdedSpots: number;
  farFromBlock: number; farKm: number; hotspotMin: number;
};
export type DuplicateSummary = {
  sameScheme: number; sameSchemeExtra: number; multiScheme: number;
  sameSite: number; sameSiteMeetingPoints: number; radius: number; meetingPointMin: number;
};
export type MyEntriesSummary = {
  last7Days: number; last30Days: number; missingGps: number; missingPhone: number;
  recent: {
    id: number; fullName: string; uhid: string | null; referenceNumber: string;
    applicationStatus: string; createdAt: string; district: string | null; village: string | null;
  }[];
};
export type RoleWidgets = {
  accessLevel: "PMU" | "PIU" | "DISTRICT" | "FIELD";
  scopeLabel: string;
  awpb: AwpbStatusSummary[];
  pendingApprovals: PendingApprovalSummary[];
  dataQuality: DataQualitySummary | null;
  duplicates: DuplicateSummary | null;
  myEntries: MyEntriesSummary | null;
};

// ─── Schemes ──────────────────────────────────────────────────────────────────
export const schemesApi = {
  list: async (): Promise<Scheme[]> => {
    const { data } = await api.get<Scheme[]>("/schemes");
    return data;
  },
  get: async (id: number): Promise<Scheme> => {
    const { data } = await api.get<Scheme>(`/schemes/${id}`);
    return data;
  },
  create: async (dto: CreateSchemeDto): Promise<Scheme> => {
    const { data } = await api.post<Scheme>("/schemes", dto);
    return data;
  },
  update: async (id: number, dto: Partial<CreateSchemeDto>): Promise<Scheme> => {
    const { data } = await api.patch<Scheme>(`/schemes/${id}`, dto);
    return data;
  },
  updateStatus: async (id: number, status: string): Promise<Scheme> => {
    const { data } = await api.patch<Scheme>(`/schemes/${id}/status`, { status });
    return data;
  },
};

// ─── Projects ─────────────────────────────────────────────────────────────────
export const projectsApi = {
  list: async (params?: Record<string, any>): Promise<Project[]> => {
    const { data } = await api.get<Project[]>("/projects", { params });
    return data;
  },
  get: async (id: number): Promise<Project> => {
    const { data } = await api.get<Project>(`/projects/${id}`);
    return data;
  },
  create: async (dto: CreateProjectDto): Promise<Project> => {
    const { data } = await api.post<Project>("/projects", dto);
    return data;
  },
  update: async (id: number, dto: Partial<CreateProjectDto>): Promise<Project> => {
    const { data } = await api.patch<Project>(`/projects/${id}`, dto);
    return data;
  },
  updateStatus: async (id: number, status: string): Promise<Project> => {
    const { data } = await api.patch<Project>(`/projects/${id}/status`, { status });
    return data;
  },
};

// ─── Beneficiaries ────────────────────────────────────────────────────────────
export const beneficiariesApi = {
  list: async (params?: Record<string, any>): Promise<Beneficiary[]> => {
    const { data } = await api.get<Beneficiary[]>("/beneficiaries", { params });
    return data;
  },
  get: async (id: number): Promise<Beneficiary> => {
    const { data } = await api.get<Beneficiary>(`/beneficiaries/${id}`);
    return data;
  },
  create: async (dto: CreateBeneficiaryDto): Promise<Beneficiary> => {
    const { data } = await api.post<Beneficiary>("/beneficiaries", dto);
    return data;
  },
  update: async (id: number, dto: Partial<CreateBeneficiaryDto>): Promise<Beneficiary> => {
    const { data } = await api.patch<Beneficiary>(`/beneficiaries/${id}`, dto);
    return data;
  },
  updateStatus: async (id: number, status: string): Promise<Beneficiary> => {
    const { data } = await api.patch<Beneficiary>(`/beneficiaries/${id}/status`, { status });
    return data;
  },
};

// ─── Approvals ────────────────────────────────────────────────────────────────
export const approvalsApi = {
  list: async (params?: Record<string, any>): Promise<Approval[]> => {
    const { data } = await api.get<Approval[]>("/approvals", { params });
    return data;
  },
  get: async (id: number): Promise<Approval> => {
    const { data } = await api.get<Approval>(`/approvals/${id}`);
    return data;
  },
  create: async (dto: CreateApprovalDto): Promise<Approval> => {
    const { data } = await api.post<Approval>("/approvals", dto);
    return data;
  },
  updateStatus: async (id: number, dto: UpdateApprovalStatusDto): Promise<Approval> => {
    const { data } = await api.patch<Approval>(`/approvals/${id}/status`, dto);
    return data;
  },
};

// ─── Users ────────────────────────────────────────────────────────────────────
export const usersApi = {
  list: async (): Promise<User[]> => {
    const { data } = await api.get<User[]>("/users");
    return data;
  },
  get: async (id: number): Promise<User> => {
    const { data } = await api.get<User>(`/users/${id}`);
    return data;
  },
  create: async (dto: CreateUserDto): Promise<User> => {
    const { data } = await api.post<User>("/users", dto);
    return data;
  },
  update: async (id: number, dto: Partial<CreateUserDto>): Promise<User> => {
    const { data } = await api.patch<User>(`/users/${id}`, dto);
    return data;
  },
  updateStatus: async (id: number, status: string): Promise<User> => {
    const { data } = await api.patch<User>(`/users/${id}/status`, { status });
    return data;
  },
  resetPassword: async (id: number, temporaryPassword: string): Promise<User> => {
    const { data } = await api.post<User>(`/users/${id}/reset-password`, { temporaryPassword });
    return data;
  },
  scopeOptions: async (): Promise<ScopeOptions> => {
    const { data } = await api.get<ScopeOptions>("/users/scope-options");
    return data;
  },
};

// ─── Audit trail ──────────────────────────────────────────────────────────────
export const auditApi = {
  list: async (params: { page?: number; pageSize?: number; entity?: string; action?: string; userId?: number }) => {
    const { data } = await api.get<{ items: AuditEntry[]; total: number; page: number; pageSize: number }>("/audit", { params });
    return data;
  },
};

// ─── Logframe ─────────────────────────────────────────────────────────────────
export const logframeApi = {
  getTree: async (): Promise<LogframeNode[]> => {
    const { data } = await api.get<LogframeNode[]>("/logframe/tree");
    return data;
  },
  getNodes: async (): Promise<LogframeNode[]> => {
    const { data } = await api.get<LogframeNode[]>("/logframe/nodes");
    return data;
  },
  getIndicators: async (params?: {
    nodeId?: number;
    department?: string;
    year?: number;
  }): Promise<Indicator[]> => {
    const { data } = await api.get<Indicator[]>("/logframe/indicators", { params });
    return data;
  },
  getIndicator: async (id: number): Promise<Indicator> => {
    const { data } = await api.get<Indicator>(`/logframe/indicators/${id}`);
    return data;
  },
  getIndicatorProgress: async (indicatorId: number, year?: number): Promise<any> => {
    const { data } = await api.get(`/logframe/indicators/${indicatorId}/progress`, {
      params: year ? { year } : undefined,
    });
    return data;
  },
  upsertProgress: async (indicatorId: number, dto: UpsertProgressDto): Promise<any> => {
    const { data } = await api.post(`/logframe/indicators/${indicatorId}/progress`, dto);
    return data;
  },
  getDashboard: async (year?: number): Promise<LogframeDashboard> => {
    const { data } = await api.get<LogframeDashboard>("/logframe/dashboard/summary", {
      params: year ? { year } : undefined,
    });
    return data;
  },
  getOutcomePerformance: async (year?: number): Promise<OutcomePerformance[]> => {
    const { data } = await api.get<OutcomePerformance[]>("/logframe/dashboard/outcomes", {
      params: year ? { year } : undefined,
    });
    return data;
  },
};

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(", ");
    if (typeof msg === "string") return msg;
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred";
}

// ─── Surveys ──────────────────────────────────────────────────────────────────
export const surveyApi = {
  // Rounds
  getRounds: async () => {
    const { data } = await api.get("/surveys/rounds");
    return data;
  },
  getRound: async (id: number) => {
    const { data } = await api.get(`/surveys/rounds/${id}`);
    return data;
  },
  createRound: async (dto: { type: string; label: string; year: number; description?: string; targetCount?: number }) => {
    const { data } = await api.post("/surveys/rounds", dto);
    return data;
  },
  updateRound: async (id: number, dto: { label?: string; description?: string; targetCount?: number }) => {
    const { data } = await api.patch(`/surveys/rounds/${id}`, dto);
    return data;
  },
  openRound: async (id: number) => {
    const { data } = await api.post(`/surveys/rounds/${id}/open`);
    return data;
  },
  closeRound: async (id: number) => {
    const { data } = await api.post(`/surveys/rounds/${id}/close`);
    return data;
  },
  confirmRound: async (id: number) => {
    const { data } = await api.post(`/surveys/rounds/${id}/confirm`);
    return data;
  },
  getStats: async (roundId: number) => {
    const { data } = await api.get(`/surveys/rounds/${roundId}/stats`);
    return data;
  },
  // Responses
  getResponses: async (roundId: number, params?: Record<string, any>) => {
    const { data } = await api.get(`/surveys/rounds/${roundId}/responses`, { params });
    return data;
  },
  submitResponse: async (roundId: number, dto: Record<string, any>) => {
    const { data } = await api.post(`/surveys/rounds/${roundId}/responses`, dto);
    return data;
  },
  bulkSync: async (roundId: number, responses: any[]) => {
    const { data } = await api.post(`/surveys/rounds/${roundId}/responses/bulk-sync`, { responses });
    return data;
  },
  // Indicator values
  getIndicatorValues: async (roundId: number) => {
    const { data } = await api.get(`/surveys/rounds/${roundId}/indicator-values`);
    return data;
  },
  reviewIndicatorValue: async (roundId: number, indicatorId: number, dto: { reviewedValue: number; reviewNotes?: string }) => {
    const { data } = await api.patch(`/surveys/rounds/${roundId}/indicator-values/${indicatorId}`, dto);
    return data;
  },
  // Comparison
  getComparison: async (indicatorIds?: number[]) => {
    const { data } = await api.get("/surveys/comparison", {
      params: indicatorIds?.length ? { indicatorIds: indicatorIds.join(",") } : undefined,
    });
    return data;
  },
};

export const portalSyncApi = {
  status: async () => (await api.get<PortalSyncStatus>("/portal-sync/status")).data,
  runs: async (limit = 30) => (await api.get<PortalSyncRun[]>("/portal-sync/runs", { params: { limit } })).data,
  run: async () => (await api.post<PortalSyncRun>("/portal-sync/run")).data,
};

// ─── GIS ──────────────────────────────────────────────────────────────────────
export type GisFilterParams = {
  district?: string; block?: string; village?: string; schemeId?: number; status?: string; agency?: string;
};
const clean = (p: Record<string, any>) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export const gisApi = {
  points: async (p: GisFilterParams & { zoom: number; south: number; west: number; north: number; east: number }) =>
    (await api.get<GisPointsResponse>("/gis/points", { params: clean(p) })).data,
  point: async (id: number) => (await api.get<GisPointDetail>(`/gis/points/${id}`)).data,
  districts: async (p: GisFilterParams) => (await api.get<GisArea[]>("/gis/districts", { params: clean(p) })).data,
  blocks: async (p: GisFilterParams) => (await api.get<GisArea[]>("/gis/blocks", { params: clean(p) })).data,
  villages: async (p: GisFilterParams) => (await api.get<GisArea[]>("/gis/villages", { params: clean(p) })).data,
  near: async (p: GisFilterParams & { lat: number; lng: number; radius: number }) =>
    (await api.get<GisNearResult>("/gis/near", { params: clean(p) })).data,
  duplicateSummary: async (p: GisFilterParams & { radius?: number }) =>
    (await api.get<GisDuplicateSummary>("/gis/duplicates/summary", { params: clean(p) })).data,
  duplicates: async (p: GisFilterParams & { kind: string; radius?: number; page?: number; pageSize?: number; meetingPoints?: boolean }) =>
    (await api.get<GisDuplicateResult>("/gis/duplicates", { params: clean(p) })).data,
  gpsQuality: async (p: GisFilterParams) => (await api.get<GisGpsQuality>("/gis/gps-quality", { params: clean(p) })).data,
  far: async (p: GisFilterParams & { page?: number; pageSize?: number }) =>
    (await api.get<{ total: number; items: GisFarItem[] }>("/gis/gps-quality/far", { params: clean(p) })).data,
};

// ─── Reports ────────────────────────────────────────────────────────────────
export type ReportTypeMeta = {
  id: string;
  title: string;
  subtitle: string;
  frequency: "MONTHLY" | "QUARTERLY" | "ANNUAL" | "SNAPSHOT";
};
export type ReportKpi = { label: string; value: number | string; format?: "number" | "currency" | "percent" | "text" };
export type ReportTable = { title: string; columns: string[]; rows: (string | number | boolean | null)[][] };
export type ReportSection = { title: string; kpis?: ReportKpi[]; table?: ReportTable };
export type ReportResult = {
  reportType: string;
  title: string;
  periodLabel: string;
  scopeLabel: string;
  generatedAt: string;
  sections: ReportSection[];
};

export const reportsApi = {
  types: async (): Promise<ReportTypeMeta[]> => (await api.get<ReportTypeMeta[]>("/reports/types")).data,
  generate: async (type: string, params: { year: number; month?: number; quarter?: number }): Promise<ReportResult> =>
    (await api.get<ReportResult>(`/reports/${type}`, { params: clean(params) })).data,
};
