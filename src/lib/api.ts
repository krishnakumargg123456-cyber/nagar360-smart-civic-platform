import type {
  AlertNotification,
  AttendanceRecord,
  AuthUser,
  BootstrapPayload,
  CityProject,
  CitySettings,
  Complaint,
  DashboardModule,
  Department,
  FieldStaff,
  FieldTask,
  ManagedUser,
  PublicOverviewPayload,
  PublicTransparencyPayload,
  UserRole,
  WastePoint,
  WasteVehicle,
} from '../types';

// Keep auth token strictly in JS memory (never localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error) msg = errBody.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getPublicOverview: () => request<PublicOverviewPayload>('/api/public/overview'),
  getPublicTransparency: () => request<PublicTransparencyPayload>('/api/public/transparency'),
  getPublicWards: () =>
    request<{ wards: { wardNumber: number; name: string; zone: string; value: string; label: string }[] }>(
      '/api/public/wards'
    ),
  getAuthStatus: () => request<{ adminClaimed: boolean; envAdminConfigured: boolean }>('/api/auth/status'),
  claimAdmin: (body: { name: string; email: string; password: string }) =>
    request<{ user: AuthUser; token: string }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  registerCitizen: (body: {
    name: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    address: string;
    ward?: string;
    acceptedTerms?: boolean;
  }) =>
    request<{ user: AuthUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string; rememberMe?: boolean; expectedRole?: UserRole }) =>
    request<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean; message: string; smtpConfigured: boolean }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  validateResetToken: (token: string) =>
    request<{ valid: boolean; error?: string }>(
      `/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`
    ),
  resetPassword: (body: { token: string; newPassword: string; confirmPassword: string }) =>
    request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
  startDemoSession: (role: UserRole) =>
    request<{ user: AuthUser; token: string }>('/api/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  updateProfile: (body: { name: string; phone: string; address: string; ward?: string }) =>
    request<{ user: AuthUser; token: string }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean }>('/api/profile/password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getBootstrap: () => request<BootstrapPayload>('/api/bootstrap'),
  getComplaint: (id: string) => request<{ complaint: Complaint }>(`/api/complaints/${encodeURIComponent(id)}`),
  createComplaint: (body: Record<string, unknown>) =>
    request<{ complaint: Complaint; duplicateWarning?: string }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateComplaint: (id: string, body: Record<string, unknown>) =>
    request<{ complaint: Complaint }>(`/api/complaints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  requestReopenComplaint: (id: string, reason: string) =>
    request<{ complaint: Complaint }>(`/api/complaints/${encodeURIComponent(id)}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  deleteComplaint: (id: string) =>
    request<{ ok: boolean }>(`/api/complaints/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  dispatchVehicle: (id: string, body: Record<string, unknown>) =>
    request<{ vehicle: WasteVehicle }>(`/api/waste/vehicles/${encodeURIComponent(id)}/dispatch`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reportMissedWaste: (body: Record<string, unknown>) =>
    request<{ point: WastePoint }>('/api/waste/missed', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createProject: (body: Record<string, unknown>) =>
    request<{ project: CityProject }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateProject: (id: string, body: Record<string, unknown>) =>
    request<{ project: CityProject }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteProject: (id: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createFieldTask: (body: Record<string, unknown>) =>
    request<{ task: FieldTask }>('/api/field/tasks', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateFieldTask: (id: string, body: Record<string, unknown>) =>
    request<{ task: FieldTask }>(`/api/field/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  checkAttendance: (action: 'checkin' | 'checkout', staffId?: string) =>
    request<{ staff: FieldStaff; record: AttendanceRecord }>('/api/field/attendance/check', {
      method: 'POST',
      body: JSON.stringify({ action, staffId }),
    }),
  updateAttendance: (id: string, body: Record<string, unknown>) =>
    request<{ staff: FieldStaff }>(`/api/field/staff/${encodeURIComponent(id)}/attendance`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminListUsers: () => request<{ users: ManagedUser[] }>('/api/admin/users'),
  adminCreateUser: (body: Record<string, unknown>) =>
    request<{ user: ManagedUser }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminUpdateUser: (id: string, body: Record<string, unknown>) =>
    request<{ user: ManagedUser }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminCreateDepartment: (body: Record<string, unknown>) =>
    request<{ department: Department }>('/api/admin/departments', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminUpdateDepartment: (id: string, body: Record<string, unknown>) =>
    request<{ department: Department }>(`/api/admin/departments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminDeleteDepartment: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/departments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminDownloadBackup: () => request<Record<string, unknown>>('/api/export/backup'),
  createNotification: (body: Record<string, unknown>) =>
    request<{ notification: AlertNotification }>('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  resolveNotification: (id: string) =>
    request<{ notification: AlertNotification }>(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isResolved: true }),
    }),
  saveSettings: (body: Partial<CitySettings>) =>
    request<{ settings: CitySettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  askAssistant: (message: string) =>
    request<{
      reply: string;
      time: string;
      quickLink?: { label: string; module: DashboardModule };
    }>('/api/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  sendSupportChat: (message: string) =>
    request<{ reply: string; time: string }>('/api/support/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
};
