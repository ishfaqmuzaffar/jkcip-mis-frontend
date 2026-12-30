// ─── Enums ────────────────────────────────────────────────────────────────────
export type UserRole = "SUPER_ADMIN" | "ADMIN" | "DEPARTMENT_OFFICER" | "DATA_ENTRY" | "VIEWER";
export type UserStatus = "ACTIVE" | "INACTIVE";
export type SchemeStatus = "DRAFT" | "ACTIVE" | "CLOSED";
export type ProjectStatus = "PLANNED" | "ONGOING" | "COMPLETED" | "ON_HOLD";
export type BeneficiaryStatus = "IDENTIFIED" | "VERIFIED" | "APPROVED" | "SUPPORTED";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "RETURNED";
export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type LogframeLevel =
  | "OUTREACH"
  | "GOAL"
  | "DEVELOPMENT_OBJECTIVE"
  | "OUTCOME"
  | "OUTPUT"
  | "SUB_OUTPUT"
  | "INDICATOR_GROUP";
export type IndicatorFrequency =
  | "MONTHLY"
  | "QUARTERLY"
  | "HALF_YEARLY"
  | "ANNUAL"
  | "BIENNIAL"
  | "MID_TERM"
  | "END_TERM"
  | "AD_HOC";

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface User {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  department?: string;
  phone?: string;
  /** JKCIP tier: PMU sees all data, PIU its agency, DISTRICT/FIELD their district. */
  accessLevel?: AccessLevel;
  district?: string | null;
  piu?: string | null;
  mustChangePassword?: boolean;
  lastLoginAt?: string | null;
  lockedUntil?: string | null;
  createdAt: string;
  updatedAt?: string;
  mfaEnabled?: boolean;
}

export type AccessLevel = "PMU" | "PIU" | "DISTRICT" | "FIELD";

export const ACCESS_LEVEL_LABELS: Record<AccessLevel, string> = {
  PMU: "PMU (whole project)",
  PIU: "PIU (implementing agency)",
  DISTRICT: "District",
  FIELD: "Field (village / FPO)",
};

export interface ScopeOptions {
  accessLevels: AccessLevel[];
  districts: string[];
  pius: { name: string; applications: number }[];
}

export interface AuditEntry {
  id: number;
  createdAt: string;
  userId: number | null;
  userEmail: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  method: string | null;
  path: string | null;
  statusCode: number | null;
  ip: string | null;
  details: Record<string, any> | null;
  user?: { fullName: string } | null;
}

export interface AuthResponse {
  access_token: string;
  user?: User;
}

/** The two shapes POST /auth/login can return. */
export interface LoginResult {
  mfaRequired?: boolean;
  mfaToken?: string;
  accessToken?: string;
  access_token?: string;
  user?: User;
}

// ─── SECAP ────────────────────────────────────────────────────────────────────
export type SecapRiskLevel = "LOW" | "MODERATE" | "SUBSTANTIAL" | "HIGH";
export type SecapStatus = "SCREENED" | "MITIGATION_IN_PROGRESS" | "MONITORING" | "CLOSED";

export interface SecapScreening {
  id: number;
  riskCategory: SecapRiskLevel;
  climateRiskCategory: SecapRiskLevel;
  status: SecapStatus;
  environmentalRisks?: string | null;
  socialRisks?: string | null;
  mitigationMeasures?: string | null;
  esmpRequired: boolean;
  fpicRequired: boolean;
  monitoringRemarks?: string | null;
  screeningDate: string;
  lastMonitoredAt?: string | null;
  createdAt: string;
  updatedAt: string;
  projectId: number;
  screenedById?: number | null;
  project?: { id: number; name: string; code: string; district?: string | null; block?: string | null; village?: string | null; department: string };
  screenedBy?: { id: number; fullName: string } | null;
}

export interface SecapSummary {
  totalProjectCount: number;
  screenedProjectCount: number;
  unscreenedProjectCount: number;
  byRisk: Record<SecapRiskLevel, number>;
  byStatus: Record<SecapStatus, number>;
  esmpRequired: number;
  fpicRequired: number;
}

// ─── Schemes ──────────────────────────────────────────────────────────────────
export interface Scheme {
  id: number;
  title: string;
  code: string;
  description?: string;
  department: string;
  status: SchemeStatus;
  budget: number;
  utilizedBudget: number;
  targetBeneficiaries: number;
  achievedBeneficiaries: number;
  startDate?: string;
  endDate?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: { fullName: string; email: string };
  _count?: { projects: number; beneficiaries: number };
  /** Live approved-application count for this scheme (unlike achievedBeneficiaries, which the portal import never updates). */
  approvedBeneficiaries?: number;
}

export interface CreateSchemeDto {
  title: string;
  code: string;
  description?: string;
  department: string;
  budget?: number;
  targetBeneficiaries?: number;
  startDate?: string;
  endDate?: string;
}

// ─── Projects ─────────────────────────────────────────────────────────────────
export interface Project {
  id: number;
  name: string;
  code: string;
  description?: string;
  department: string;
  district?: string;
  block?: string;
  village?: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  budget: number;
  utilizedBudget: number;
  targetCount: number;
  achievedCount: number;
  beneficiaryCount: number;
  latitude?: number;
  longitude?: number;
  startDate?: string;
  endDate?: string;
  createdAt: string;
  schemeId?: number;
  scheme?: { title: string; code: string };
  createdBy?: { fullName: string };
}

export interface CreateProjectDto {
  name: string;
  code: string;
  description?: string;
  department: string;
  district?: string;
  block?: string;
  priority?: PriorityLevel;
  budget?: number;
  targetCount?: number;
  startDate?: string;
  endDate?: string;
  schemeId?: number;
}

// ─── Beneficiaries ────────────────────────────────────────────────────────────
export interface Beneficiary {
  id: number;
  fullName: string;
  referenceNumber: string;
  gender?: string;
  age?: number;
  district?: string;
  block?: string;
  village?: string;
  isYouth: boolean;
  isWoman: boolean;
  isBpl: boolean;
  isGeneral: boolean;
  status: BeneficiaryStatus;
  sanctionedAmount: number;
  phone?: string;
  remarks?: string;
  createdAt: string;
  scheme?: { title: string };
  project?: { name: string };
}

export interface CreateBeneficiaryDto {
  fullName: string;
  gender?: string;
  age?: number;
  district?: string;
  block?: string;
  village?: string;
  isYouth?: boolean;
  isWoman?: boolean;
  isBpl?: boolean;
  phone?: string;
  remarks?: string;
  schemeId?: number;
  projectId?: number;
}

// ─── Approvals ────────────────────────────────────────────────────────────────
export interface Approval {
  id: number;
  title: string;
  referenceNo: string;
  entityType: string;
  department: string;
  status: ApprovalStatus;
  priority: PriorityLevel;
  remarks?: string;
  dueDate?: string;
  decisionAt?: string;
  createdAt: string;
  projectId?: number;
  project?: { name: string };
  requestedBy?: { fullName: string; email: string };
  reviewedBy?: { fullName: string; email: string };
}

export interface CreateApprovalDto {
  title: string;
  entityType: string;
  department: string;
  priority?: PriorityLevel;
  remarks?: string;
  dueDate?: string;
  projectId?: number;
}

export interface UpdateApprovalStatusDto {
  status: ApprovalStatus;
  remarks?: string;
}

// ─── Logframe ─────────────────────────────────────────────────────────────────
export interface IndicatorYearProgress {
  id: number;
  reportYear: number;
  annualTarget?: number;
  annualResult?: number;
  cumulativeTarget?: number;
  cumulativeResult?: number;
  maleValue?: number;
  femaleValue?: number;
  youthValue?: number;
  indigenousValue?: number;
  householdValue?: number;
  womenHeadedHouseholdValue?: number;
  bplValue?: number;
  generalValue?: number;
  district?: string;
  block?: string;
  village?: string;
  evidenceSource?: string;
  remarks?: string;
  reportingMonth?: number;
  lastReportedAt?: string;
  verifiedAt?: string;
  verifiedBy?: { fullName: string; email: string };
}

export interface Indicator {
  id: number;
  code: string;
  name: string;
  description?: string;
  unit?: string;
  baseline?: number;
  midTarget?: number;
  endTarget?: number;
  frequency: IndicatorFrequency;
  source?: string;
  responsibility?: string;
  department?: string;
  sector?: string;
  crop?: string;
  tags: string[];
  active: boolean;
  supportsGenderBreakdown: boolean;
  supportsYouthBreakdown: boolean;
  supportsIndigenousBreakdown: boolean;
  supportsHouseholdBreakdown: boolean;
  supportsDistrictBreakdown: boolean;
  supportsBlockBreakdown: boolean;
  yearlyProgress: IndicatorYearProgress[];
  progressPercent: number;
  gap: number;
  latestProgress?: IndicatorYearProgress | null;
  logframeNode?: LogframeNode;
  logframeNodeId: number;
}

export interface LogframeNode {
  id: number;
  title: string;
  code: string;
  level: LogframeLevel;
  description?: string;
  sortOrder: number;
  active: boolean;
  parentId?: number;
  children: LogframeNode[];
  indicators: Indicator[];
}

export interface LogframeDashboard {
  totalNodes: number;
  totalIndicators: number;
  activeIndicators: number;
  indicatorsWithData: number;
  achievedIndicators: number;
  achievementRate: number;
  totals: {
    annualTarget: number;
    annualResult: number;
    cumulativeTarget: number;
    cumulativeResult: number;
    annualAchievementPercent: number;
    cumulativeAchievementPercent: number;
  };
  byLevel: Array<{ level: string; indicators: number; totals: any }>;
}

export interface OutcomePerformance {
  id: number;
  code: string;
  title: string;
  indicators: number;
  achievedIndicators: number;
  achievementRate: number;
  totals: any;
}

export interface UpsertProgressDto {
  reportYear: number;
  annualTarget?: number;
  annualResult?: number;
  cumulativeTarget?: number;
  cumulativeResult?: number;
  maleValue?: number;
  femaleValue?: number;
  youthValue?: number;
  indigenousValue?: number;
  householdValue?: number;
  womenHeadedHouseholdValue?: number;
  bplValue?: number;
  generalValue?: number;
  district?: string;
  block?: string;
  village?: string;
  evidenceSource?: string;
  remarks?: string;
  reportingMonth?: number;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export interface DashboardStats {
  totalSchemes: number;
  totalProjects: number;
  totalBeneficiaries: number;
  pendingApprovals: number;
  activeSchemes?: number;
  ongoingProjects?: number;
  approvedBeneficiaries?: number;
  [key: string]: any;
}

export interface DashboardOverview {
  schemesByStatus?: Record<string, number>;
  projectsByStatus?: Record<string, number>;
  projectsByDistrict?: Record<string, number>;
  beneficiariesByStatus?: Record<string, number>;
  approvalsByStatus?: Record<string, number>;
  [key: string]: any;
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

// ─── Create User ──────────────────────────────────────────────────────────────
export interface CreateUserDto {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  department?: string;
  phone?: string;
  accessLevel?: AccessLevel;
  district?: string | null;
  piu?: string | null;
}

// ─── Survey Module ─────────────────────────────────────────────────────────────
export type SurveyRoundType = "BASELINE" | "MIDLINE" | "ENDLINE";
export type SurveyRoundStatus = "DRAFT" | "OPEN" | "CLOSED" | "CONFIRMED";
export type SurveyResponseStatus = "DRAFT" | "SUBMITTED" | "VERIFIED";

export interface SurveyRound {
  id: number;
  type: SurveyRoundType;
  label: string;
  year: number;
  status: SurveyRoundStatus;
  description?: string;
  targetCount: number;
  responseCount?: number;
  completionRate?: number;
  openedAt?: string;
  closedAt?: string;
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SurveyResponse {
  id: number;
  roundId: number;
  status: SurveyResponseStatus;
  beneficiaryId?: number;
  beneficiaryUhid?: string;
  fullName?: string;
  district?: string;
  block?: string;
  village?: string;
  gender?: string;
  isYouth: boolean;
  isBpl: boolean;
  category?: string;
  annualIncome?: number;
  landHolding?: number;
  isFpoMember?: boolean;
  satisfactionScore?: number;
  decisionInfluenceScore?: number;
  submittedAt?: string;
  createdAt: string;
}

export interface SurveyIndicatorValue {
  id: number;
  roundId: number;
  indicatorId: number;
  computedValue?: number;
  reviewedValue?: number;
  reviewNotes?: string;
  unit?: string;
  sampleSize: number;
  maleValue?: number;
  femaleValue?: number;
  youthValue?: number;
  indigenousValue?: number;
  bplValue?: number;
  writtenToLogframe: boolean;
  writtenAt?: string;
  indicator?: {
    id: number;
    code: string;
    name: string;
    unit?: string;
    baseline?: number;
    midTarget?: number;
    endTarget?: number;
    logframeNode?: { code: string; title: string; level: string };
  };
}

export interface SurveyStats {
  totalResponses: number;
  targetCount: number;
  completionRate: number;
  byDistrict: { district: string; count: number }[];
  byGender: { gender: string; count: number }[];
  byStatus: { status: string; count: number }[];
}

export interface SurveyComparison {
  rounds: { id: number; type: SurveyRoundType; label: string; year: number }[];
  comparison: Array<{
    indicator: { id: number; code: string; name: string; unit?: string; logframeNode?: any };
    rounds: Partial<Record<SurveyRoundType, { value: number; sampleSize: number; roundLabel: string; writtenToLogframe: boolean }>>;
  }>;
}

// ─── Portal sync ──────────────────────────────────────────────────────────────
export type SyncStatus = "RUNNING" | "SUCCESS" | "PARTIAL" | "FAILED";

export interface PortalSyncRun {
  id: number;
  startedAt: string;
  finishedAt: string | null;
  status: SyncStatus;
  trigger: "SCHEDULED" | "MANUAL";
  triggeredBy: string | null;
  passes: number;
  portalTotal: number | null;
  seen: number;
  created: number;
  updated: number;
  unchanged: number;
  uhidsAssigned: number;
  message: string | null;
}

export interface PortalSyncStatus {
  enabled: boolean;
  credentialsSet: boolean;
  schedule: string;
  timezone: string;
  maxPasses: number;
  nextRunAt: string | null;
  running: boolean;
  portalRows: number;
  last: PortalSyncRun | null;
  lastSuccessAt: string | null;
}

// ─── GIS ──────────────────────────────────────────────────────────────────────
export type GisPointsResponse =
  | { mode: "clusters"; clusters: [number, number, number, number][] } // lat, lng, count, approved
  | { mode: "points"; truncated: boolean; points: [number, number, number, string, number | null][] }; // id, lat, lng, status, schemeId

export interface GisPointDetail {
  id: number; uhid: string | null; fullName: string; gender: string | null; age: number | null;
  district: string | null; block: string | null; village: string | null; agency: string | null;
  applicationStatus: string; status: string; sanctionedAmount: number;
  latitude: number; longitude: number; referenceNumber: string | null; scheme: string | null;
}

export interface GisArea {
  name: string; parent: string | null; total: number; approved: number; pending: number; rejected: number;
  women: number; youth: number; bpl: number; released: number; withGps: number; lat: number | null; lng: number | null;
}

export interface GisNearItem {
  id: number; uhid: string | null; fullName: string; village: string | null; block: string | null; district: string | null;
  applicationStatus: string; sanctionedAmount: number; scheme: string | null; latitude: number; longitude: number; distance: number;
}
export interface GisNearResult {
  radius: number; total: number; released: number; byStatus: Record<string, number>;
  byScheme: { scheme: string; n: number }[]; items: GisNearItem[];
}

export interface GisDuplicateSummary {
  sameScheme: number; sameSchemeExtra: number; multiScheme: number; sameSite: number;
  sameSiteMeetingPoints: number; radius: number; meetingPointMin: number;
}
export interface GisDuplicateMember {
  id: number; uhid: string | null; fullName: string; phone: string | null; village: string | null; block: string | null;
  district: string | null; agency: string | null; sanctionedAmount: number; approvedAt: string | null;
  latitude: number | null; longitude: number | null; referenceNumber: string | null; scheme: string | null; schemeId: number | null;
}
export interface GisDuplicateResult {
  kind: string; total: number; page: number; pageSize: number;
  groups: { size: number; released: number; items: GisDuplicateMember[] }[];
}

export interface GisGpsQuality {
  total: number; noGps: number; placeholder: number; crowded: number; crowdedSpots: number;
  farFromBlock: number; farKm: number; hotspotMin: number;
  spots: { lat: number; lng: number; n: number; district: string | null; block: string | null; schemes: number }[];
}
export interface GisFarItem {
  id: number; uhid: string | null; fullName: string; district: string | null; block: string | null; village: string | null;
  latitude: number; longitude: number; blockLat: number; blockLng: number; km: number;
}
