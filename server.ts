import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  appendActivity,
  appendLoginHistory,
  buildDemoSnapshot,
  createSessionToken,
  getStore,
  hashPassword,
  hashResetToken,
  resolveFieldStaffIdForUser,
  revokeSessionToken,
  sanitizeImageDataUrl,
  saveStore,
  toManagedUser,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';
import type {
  AlertNotification,
  AuthUser,
  CityProject,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  Department,
  FieldStaff,
  FieldTask,
  FieldTaskStatus,
  PublicIssuePin,
  UserRole,
  WastePoint,
} from './src/types.ts';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const VALID_CATEGORIES = new Set<ComplaintCategory>([
  'Waterlogging',
  'Drainage Problems',
  'Garbage Overflow',
  'Road Damage',
  'Streetlight Failure',
  'Public Infrastructure',
  'Other Issues',
]);
const VALID_PRIORITIES = new Set<ComplaintPriority>(['Critical', 'High', 'Medium', 'Low']);
const VALID_COMPLAINT_STATUSES = new Set<ComplaintStatus>([
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Work Completed',
  'Resolved',
  'Rejected',
]);
const FIELD_ALLOWED_TASK_STATUSES = new Set<FieldTaskStatus>([
  'Accepted',
  'In Progress',
  'Work Completed',
  'Unable to Complete',
]);

function extractToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return undefined;
}

function attachUser(req: Request, _res: Response, next: NextFunction): void {
  const token = extractToken(req);
  const user = verifySessionToken(token);
  if (user) {
    const store = getStore();
    const dbUser = store.users.find((u) => u.id === user.id);
    if (dbUser && !dbUser.isActive) {
      next();
      return;
    }
    req.user = user;
  }
  next();
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Forbidden: you do not have permission for this resource.' });
      return;
    }
    next();
  };
}

function rejectDemoAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.isDemo) {
    res.status(403).json({
      error: 'Demo preview sessions are isolated and cannot access or modify real user accounts or backups.',
    });
    return;
  }
  next();
}

const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return true;
}

function getClientKey(req: Request, scope: string, suffix = ''): string {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  return `${scope}:${ip}:${suffix}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function safeCoord(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return fallback;
  return Number(num.toFixed(6));
}

function safeEmail(val: unknown): string {
  const str = clampString(val, 160).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str) ? str : '';
}

function toPublicIssuePin(c: Complaint): PublicIssuePin {
  return {
    id: c.id,
    title: c.title,
    category: c.category,
    ward: c.ward,
    locationName: c.locationName,
    lat: c.lat,
    lng: c.lng,
    status: c.status,
    priority: c.priority,
  };
}

function computeLiveDepartments(store: ReturnType<typeof getStore>): Department[] {
  return store.departments.map((d) => {
    const deptComplaints = store.complaints.filter((c) => c.department === d.name);
    const assignedStaff = store.fieldStaff.filter((s) => s.team === d.name || s.designation.includes(d.code)).length;
    if (deptComplaints.length === 0) {
      return {
        ...d,
        activeIssues: 0,
        resolvedRate: d.resolvedRate,
        staffCount: Math.max(d.staffCount, assignedStaff),
      };
    }
    const resolved = deptComplaints.filter((c) => c.status === 'Resolved').length;
    const active = deptComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length;
    return {
      ...d,
      activeIssues: active,
      resolvedRate: Math.round((resolved / deptComplaints.length) * 100),
      staffCount: Math.max(d.staffCount, assignedStaff),
    };
  });
}

function computeLiveWards(store: ReturnType<typeof getStore>) {
  return store.wards.map((w) => ({
    ...w,
    issuesCount: store.complaints.filter(
      (c) => c.wardNumber === w.wardNumber && c.status !== 'Resolved' && c.status !== 'Rejected'
    ).length,
  }));
}

function computeLiveFieldStaff(store: ReturnType<typeof getStore>): FieldStaff[] {
  return store.fieldStaff.map((s) => {
    const workerTasks = store.fieldTasks.filter((t) => t.assignedToId === s.id);
    const completed = workerTasks.filter(
      (t) => t.status === 'Work Completed' || t.status === 'Verified'
    ).length;
    return {
      ...s,
      tasksAssigned: Math.max(s.tasksAssigned, workerTasks.length),
      tasksCompleted: Math.max(s.tasksCompleted, completed),
    };
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));
  app.use(attachUser);

  // Strict Showcase Demo isolation: Demo preview sessions are 100% read-only and NEVER modify real records
  app.use('/api', (req, res, next) => {
    if (
      req.user?.isDemo &&
      req.method !== 'GET' &&
      req.method !== 'HEAD' &&
      req.path !== '/auth/logout' &&
      req.path !== '/auth/demo-session' &&
      req.path !== '/assistant/ask' &&
      req.path !== '/support/chat'
    ) {
      res.status(403).json({
        error: 'Demo Showcase is read-only sample data. Sign in with a real account to make changes.',
      });
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'NAGAR360' });
  });

  // Public overview (no private citizen info, staff GPS, or internal admin data)
  app.get('/api/public/overview', (_req, res) => {
    const store = getStore();
    res.json({
      wards: store.wards,
      publicIssues: store.complaints.map(toPublicIssuePin),
      publicProjects: store.projects.map((p) => ({
        id: p.id,
        name: p.name,
        location: p.location,
        status: p.status,
        department: p.department,
      })),
      stats: {
        resolvedCount: 978 + store.complaints.filter((c) => c.status === 'Resolved').length,
        activeWards: store.wards.length,
        cleanlinessPct: 92,
      },
    });
  });

  // Public Transparency Portal (anonymized, no private citizen or staff data)
  app.get('/api/public/transparency', (_req, res) => {
    const store = getStore();
    const totalComplaints = store.complaints.length;
    const resolvedComplaints = store.complaints.filter((c) => c.status === 'Resolved').length;
    const inProgressComplaints = store.complaints.filter((c) =>
      ['Assigned', 'In Progress', 'Work Completed'].includes(c.status)
    ).length;
    const resolutionRatePct = totalComplaints
      ? Math.round((resolvedComplaints / totalComplaints) * 100)
      : 0;
    const avgWasteEfficiencyPct = store.wards.length
      ? Math.round(store.wards.reduce((s, w) => s + w.wasteEfficiency, 0) / store.wards.length)
      : 0;

    const infraTypes = ['Road', 'Drainage', 'Streetlight', 'Bridge'] as const;
    const publicInfrastructure = infraTypes.map((type) => {
      const list = store.assets.filter((a) => a.type === type);
      return {
        type,
        total: list.length,
        operational: list.filter((a) => a.status === 'Operational').length,
      };
    });

    res.json({
      enabled: store.settings.publicTransparencyEnabled !== false,
      note:
        store.settings.transparencyNote ||
        'Public summary compiled from Patna pilot records. No personal details are disclosed.',
      isDemoData: true,
      generatedAt: new Date().toISOString(),
      summary: {
        totalComplaints,
        resolvedComplaints,
        inProgressComplaints,
        resolutionRatePct,
        activeProjects: store.projects.filter((p) => p.status !== 'Completed').length,
        completedProjects: store.projects.filter((p) => p.status === 'Completed').length,
        avgWasteEfficiencyPct,
      },
      wardStats: store.wards.map((w) => {
        const wc = store.complaints.filter((c) => c.wardNumber === w.wardNumber);
        const wr = wc.filter((c) => c.status === 'Resolved').length;
        return {
          wardNumber: w.wardNumber,
          name: w.name,
          zone: w.zone,
          total: wc.length,
          resolved: wr,
          pending: Math.max(0, wc.length - wr),
          wasteEfficiency: w.wasteEfficiency,
        };
      }),
      departmentStats: store.departments.map((d) => ({
        name: d.name,
        code: d.code,
        activeIssues: d.activeIssues,
        resolvedRate: d.resolvedRate,
      })),
      publicProjects: store.projects.map((p) => ({
        id: p.id,
        name: p.name,
        department: p.department,
        ward: p.ward,
        location: p.location,
        progress: p.progress,
        status: p.status,
        deadline: p.deadline,
      })),
      completedWorks: store.complaints
        .filter((c) => c.status === 'Resolved')
        .map((c) => ({
          id: c.id,
          title: c.title,
          category: c.category,
          ward: c.ward,
          department: c.department,
          resolvedAt: c.updatedAt,
        })),
      publicInfrastructure,
    });
  });

  // Configurable ward options for public Citizen Registration
  app.get('/api/public/wards', (_req, res) => {
    const store = getStore();
    const wards = store.wards.map((w) => {
      const shortName = w.name.split('&')[0].trim().replace(/\s+Main$|\s+Central$/, '');
      return {
        wardNumber: w.wardNumber,
        name: w.name,
        zone: w.zone,
        value: `Ward ${w.wardNumber}`,
        label: `Ward ${w.wardNumber} – ${shortName}`,
      };
    });
    res.json({ wards });
  });

  // Auth status
  app.get('/api/auth/status', (_req, res) => {
    const store = getStore();
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      adminClaimed: store.adminClaimed || envPasscodeSet,
      envAdminConfigured: envPasscodeSet,
    });
  });

  // Current authenticated profile
  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // One-time first-run Admin password bootstrap
  app.post('/api/auth/claim-admin', (req, res) => {
    const store = getStore();
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envPasscodeSet || store.adminClaimed) {
      res.status(409).json({ error: 'Administrator credentials are already configured.' });
      return;
    }
    const email = safeEmail(req.body?.email) || 'admin@nagar360.in';
    const name = clampString(req.body?.name, 80, 'Krishna Gupta');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const adminUser = {
      id: `USR-ADM-${Date.now()}`,
      email,
      name,
      role: 'admin' as UserRole,
      designation: 'Municipal Administrator',
      ward: 'All Wards',
      isActive: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    store.users.push(adminUser);
    store.adminClaimed = true;
    appendActivity(store, name, 'Administrator account initialized', email, 'system');
    saveStore(store);

    const authUser: AuthUser = {
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      role: 'admin',
      designation: adminUser.designation,
      ward: adminUser.ward,
      isActive: true,
    };
    res.status(201).json({ user: authUser, token: createSessionToken(authUser) });
  });

  // Public Citizen-ONLY Registration (strictly ignores any role passed by client!)
  app.post('/api/auth/register', (req, res) => {
    if (!checkRateLimit(getClientKey(req, 'register'), 10, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
      return;
    }
    const store = getStore();
    const name = clampString(req.body?.name, 100);
    const email = safeEmail(req.body?.email);
    const phone = clampString(req.body?.phone, 24);
    const address = clampString(req.body?.address, 240);
    const requestedWard = clampString(req.body?.ward, 40, 'Ward 14');
    const validWardValues = new Set(store.wards.map((w) => `Ward ${w.wardNumber}`));
    const ward = validWardValues.has(requestedWard) ? requestedWard : 'Ward 14';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : password;
    const acceptedTerms = req.body?.acceptedTerms;

    if (acceptedTerms === false) {
      res.status(400).json({ error: 'Please accept the Terms and Conditions to continue.' });
      return;
    }
    if (!name || !email || password.length < 6) {
      res.status(400).json({ error: 'Please provide a valid full name, email, and password (min 6 characters).' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Unable to create an account with these details. Try signing in instead.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    const newUser = {
      id: `USR-CIT-${Date.now()}`,
      email,
      name,
      role: 'citizen' as UserRole, // ENFORCED: Public registration is strictly Citizen-only
      designation: `Resident · ${ward}`,
      phone,
      address,
      ward,
      isActive: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    store.users.push(newUser);
    store.notifications.unshift({
      id: `ALT-REG-${Date.now().toString().slice(-6)}`,
      title: `New Citizen Registered: ${name}`,
      message: `${name} (${email}) joined from ${ward}.`,
      severity: 'Info',
      category: 'User',
      ward,
      audience: 'Admin',
      lat: 25.6093,
      lng: 85.1376,
      timeLabel: 'Just now',
      createdAt: new Date().toISOString(),
      isResolved: false,
    });
    appendActivity(store, name, 'New citizen account registered', ward, 'system');
    saveStore(store);

    const authUser: AuthUser = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: 'citizen',
      designation: newUser.designation,
      phone,
      address,
      ward,
      isActive: true,
    };
    res.status(201).json({ user: authUser, token: createSessionToken(authUser) });
  });

  // Login (auto-identifies role from database & verifies against selected portal)
  app.post('/api/auth/login', (req, res) => {
    const store = getStore();
    const email = safeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const rememberMe = Boolean(req.body?.rememberMe);
    const expectedRoleRaw = req.body?.expectedRole;
    const expectedRole: UserRole | undefined =
      expectedRoleRaw === 'citizen' || expectedRoleRaw === 'admin' || expectedRoleRaw === 'field'
        ? expectedRoleRaw
        : undefined;

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter your email and password.' });
      return;
    }
    if (!checkRateLimit(getClientKey(req, 'login', email), 10, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many sign-in attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode && email === 'admin@nagar360.in') {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        if (expectedRole && expectedRole !== 'admin') {
          res.status(403).json({
            error: 'Your account does not have access to this portal. Please select your assigned account type.',
          });
          return;
        }
        const authUser: AuthUser = {
          id: 'USR-ENV-ADMIN',
          email: 'admin@nagar360.in',
          name: 'Krishna Gupta',
          role: 'admin',
          designation: 'Municipal Administrator',
          ward: 'All Wards',
          isActive: true,
        };
        res.json({ user: authUser, token: createSessionToken(authUser, { rememberMe }) });
        return;
      }
    }

    const found = store.users.find((u) => u.email === email);
    if (!found || !verifyPassword(password, found.passwordSalt, found.passwordHash)) {
      appendLoginHistory(store, {
        email,
        name: found?.name || 'Unknown',
        role: found?.role || 'unknown',
        status: 'Failed',
        detail: 'Invalid credentials',
      });
      saveStore(store);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!found.isActive) {
      appendLoginHistory(store, {
        email,
        name: found.name,
        role: found.role,
        status: 'Failed',
        detail: 'Account deactivated',
      });
      saveStore(store);
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }
    if (expectedRole && found.role !== expectedRole) {
      appendLoginHistory(store, {
        email: found.email,
        name: found.name,
        role: found.role,
        status: 'Failed',
        detail: `Portal mismatch (selected ${expectedRole})`,
      });
      saveStore(store);
      res.status(403).json({
        error: 'Your account does not have access to this portal. Please select your assigned account type.',
      });
      return;
    }

    appendLoginHistory(store, {
      email: found.email,
      name: found.name,
      role: found.role,
      status: 'Success',
      detail: rememberMe ? 'Password sign-in (7d)' : 'Password sign-in',
    });
    saveStore(store);

    const authUser: AuthUser = {
      id: found.id,
      email: found.email,
      name: found.name,
      role: found.role,
      designation: found.designation,
      phone: found.phone,
      address: found.address,
      ward: found.ward,
      staffId: found.staffId,
      department: found.department,
      isActive: found.isActive,
    };
    res.json({ user: authUser, token: createSessionToken(authUser, { rememberMe }) });
  });

  // Forgot Password (generates single-use 15-min SHA-256 hashed reset token; never leaks email existence)
  app.post('/api/auth/forgot-password', (req, res) => {
    if (!checkRateLimit(getClientKey(req, 'forgot'), 5, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many password reset requests. Please try again in 15 minutes.',
      });
      return;
    }
    const email = safeEmail(req.body?.email);
    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
    if (!email) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const store = getStore();
    const user = store.users.find((u) => u.email === email && u.isActive);
    if (user) {
      store.passwordResets = (store.passwordResets || []).filter(
        (r) => !r.used && r.userId !== user.id && new Date(r.expiresAt).getTime() > Date.now()
      );
      const rawToken = crypto.randomBytes(32).toString('base64url');
      store.passwordResets.push({
        id: `RST-${Date.now()}`,
        userId: user.id,
        email: user.email,
        tokenHash: hashResetToken(rawToken),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        used: false,
        createdAt: new Date().toISOString(),
      });
      appendActivity(store, user.name, 'Password reset requested', user.email, 'system');
      saveStore(store);
      if (!isProduction) {
        const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
        console.info(`[NAGAR360] Password reset link generated for ${user.email}: ${appUrl}/reset-password?token=${rawToken}`);
      }
    }

    res.json({
      ok: true,
      smtpConfigured,
      message:
        'If an account is registered for that email address, a secure single-use password reset link has been generated (valid for 15 minutes).',
    });
  });

  // Validate password reset token before rendering form
  app.get('/api/auth/reset-password/validate', (req, res) => {
    const rawToken = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
    if (rawToken.length < 16) {
      res.status(400).json({ valid: false, error: 'Invalid or incomplete reset token.' });
      return;
    }
    const store = getStore();
    const tokenHash = hashResetToken(rawToken);
    const record = (store.passwordResets || []).find(
      (r) => r.tokenHash === tokenHash && !r.used && new Date(r.expiresAt).getTime() > Date.now()
    );
    if (!record) {
      res.status(400).json({ valid: false, error: 'This reset link is invalid or has expired.' });
      return;
    }
    res.json({ valid: true });
  });

  // Complete password reset using valid single-use token
  app.post('/api/auth/reset-password', (req, res) => {
    if (!checkRateLimit(getClientKey(req, 'reset'), 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many reset attempts. Please try again later.' });
      return;
    }
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : newPassword;

    if (rawToken.length < 16) {
      res.status(400).json({ error: 'Invalid password reset token.' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const store = getStore();
    const tokenHash = hashResetToken(rawToken);
    const record = (store.passwordResets || []).find(
      (r) => r.tokenHash === tokenHash && !r.used && new Date(r.expiresAt).getTime() > Date.now()
    );
    if (!record) {
      res.status(400).json({ error: 'This reset link is invalid or has expired.' });
      return;
    }
    const user = store.users.find((u) => u.id === record.userId);
    if (!user || !user.isActive) {
      res.status(400).json({ error: 'Account unavailable for password reset.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordSalt = salt;
    user.passwordHash = hash;
    record.used = true;
    appendActivity(store, user.name, 'Password reset completed', user.email, 'system');
    appendLoginHistory(store, {
      email: user.email,
      name: user.name,
      role: user.role,
      status: 'Success',
      detail: 'Password reset via token',
    });
    saveStore(store);

    res.json({ ok: true, message: 'Your password has been updated. You can now sign in.' });
  });

  // Logout audit recording + immediate server-side token revocation
  app.post('/api/auth/logout', (req, res) => {
    const token = extractToken(req);
    revokeSessionToken(token);
    if (req.user) {
      const store = getStore();
      appendLoginHistory(store, {
        email: req.user.email,
        name: req.user.name,
        role: req.user.role,
        status: 'Logout',
        detail: 'User signed out',
      });
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // Explicit demo role preview session (for project evaluation)
  app.post('/api/auth/demo-session', (req, res) => {
    const requested = req.body?.role;
    const role: UserRole = requested === 'citizen' || requested === 'field' ? requested : 'admin';
    const profiles: Record<UserRole, AuthUser> = {
      admin: {
        id: 'DEMO-ADMIN',
        email: 'admin.demo@nagar360.in',
        name: 'Krishna Gupta',
        role: 'admin',
        designation: 'Municipal Administrator (Demo)',
        phone: '+91 94310 00100',
        ward: 'All Wards',
        isActive: true,
        isDemo: true,
      },
      citizen: {
        id: 'DEMO-CITIZEN',
        email: 'citizen.demo@nagar360.in',
        name: 'Ankit Raj',
        role: 'citizen',
        designation: 'Resident · Ward 14 (Demo)',
        phone: '+91 98350 44210',
        address: 'Kankarbagh Main Road, Ward 14, Patna',
        ward: 'Ward 14',
        isActive: true,
        isDemo: true,
      },
      field: {
        id: 'DEMO-FIELD',
        email: 'field.demo@nagar360.in',
        name: 'Rohit Kumar',
        role: 'field',
        designation: 'Field Inspector (Demo)',
        phone: '+91 98354 12001',
        ward: 'Ward 14',
        staffId: 'STF-01',
        department: 'Water & Drainage Cell',
        isActive: true,
        isDemo: true,
      },
    };
    const authUser = profiles[role];
    res.json({ user: authUser, token: createSessionToken(authUser) });
  });

  // Update own profile (strictly forbids changing role!)
  app.patch('/api/profile', requireAuth, (req, res) => {
    const store = getStore();
    const user = req.user!;
    const nextName = clampString(req.body?.name, 100, user.name);
    const nextPhone = clampString(req.body?.phone, 24, user.phone || '');
    const nextAddress = clampString(req.body?.address, 240, user.address || '');
    let nextWard = user.ward;
    let nextDesignation = user.designation;

    if (user.role === 'citizen' && typeof req.body?.ward === 'string' && req.body.ward.trim()) {
      const requestedWard = clampString(req.body.ward, 40);
      const validWardValues = new Set(store.wards.map((w) => `Ward ${w.wardNumber}`));
      if (validWardValues.has(requestedWard)) {
        nextWard = requestedWard;
        nextDesignation = `Resident · ${requestedWard}`;
      }
    }

    const stored = store.users.find((u) => u.id === user.id);
    if (stored) {
      stored.name = nextName;
      stored.phone = nextPhone;
      stored.address = nextAddress;
      if (user.role === 'citizen' && nextWard) {
        stored.ward = nextWard;
        stored.designation = nextDesignation;
      }
      saveStore(store);
    }
    const updated: AuthUser = {
      ...user,
      name: nextName,
      phone: nextPhone,
      address: nextAddress,
      ward: nextWard,
      designation: nextDesignation,
    };
    res.json({ user: updated, token: createSessionToken(updated) });
  });

  // Change own password
  app.post('/api/profile/password', requireAuth, (req, res) => {
    const store = getStore();
    const user = req.user!;
    if (user.isDemo) {
      res.status(400).json({ error: 'Password changes are disabled in Demo Preview accounts.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const stored = store.users.find((u) => u.id === user.id);
    if (!stored || !verifyPassword(currentPassword, stored.passwordSalt, stored.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const { salt, hash } = hashPassword(newPassword);
    stored.passwordSalt = salt;
    stored.passwordHash = hash;
    saveStore(store);
    res.json({ ok: true });
  });

  // ROLE-SCOPED BOOTSTRAP (Demo sessions receive a fresh isolated static showcase snapshot; real changes NEVER leak into Demo!)
  app.get('/api/bootstrap', requireAuth, (req, res) => {
    const user = req.user!;
    const isDemo = Boolean(user.isDemo);
    const store = isDemo ? buildDemoSnapshot() : getStore();
    const publicIssues = store.complaints.map(toPublicIssuePin);

    if (user.role === 'admin') {
      res.json({
        role: 'admin',
        complaints: store.complaints,
        publicIssues,
        wasteVehicles: store.wasteVehicles,
        wastePoints: store.wastePoints,
        assets: store.assets,
        projects: store.projects,
        fieldStaff: computeLiveFieldStaff(store),
        fieldTasks: store.fieldTasks,
        attendanceHistory: store.attendance,
        notifications: store.notifications,
        activityLogs: store.activityLogs,
        loginHistory: isDemo
          ? [
              {
                id: 'DEMO-LGH-1',
                email: 'admin.demo@nagar360.in',
                name: 'Administrator Showcase',
                role: 'admin',
                status: 'Demo Session',
                detail: 'Static read-only showcase preview',
                at: new Date().toISOString(),
              },
            ]
          : store.loginHistory || [],
        departments: computeLiveDepartments(store),
        managedUsers: isDemo ? [] : store.users.map(toManagedUser),
        settings: store.settings,
        wards: computeLiveWards(store),
        isIllustrativeDemoData: isDemo,
      });
      return;
    }

    if (user.role === 'citizen') {
      const ownComplaints = store.complaints.filter((c) => c.reportedById === user.id);
      const citizenNotifs = store.notifications.filter((n) => {
        if (n.targetUserId) return n.targetUserId === user.id;
        return n.audience === 'All' || n.audience === 'Citizens';
      });
      res.json({
        role: 'citizen',
        complaints: ownComplaints,
        publicIssues,
        wasteVehicles: [],
        wastePoints: [],
        assets: [],
        projects: store.projects.map((p) => ({
          ...p,
          budgetCr: 0,
          utilizedCr: 0,
          contractor: 'Municipal Contractor',
        })),
        fieldStaff: [],
        fieldTasks: [],
        attendanceHistory: [],
        notifications: citizenNotifs,
        activityLogs: [],
        loginHistory: [],
        departments: [],
        managedUsers: [],
        settings: {
          ...store.settings,
          departments: [],
        },
        wards: store.wards,
        isIllustrativeDemoData: true,
      });
      return;
    }

    // FIELD TEAM: strictly own assigned tasks, own profile, own attendance, own alerts
    const staffId = resolveFieldStaffIdForUser(store, user);
    const ownTasks = store.fieldTasks.filter((t) => t.assignedToId === staffId);
    const ownStaff = store.fieldStaff.filter((s) => s.id === staffId);
    const ownAttendance = store.attendance.filter((a) => a.staffId === staffId);
    const ownComplaintIds = new Set(ownTasks.map((t) => t.complaintId).filter(Boolean));
    const assignedComplaints = store.complaints.filter(
      (c) => c.assignedStaffId === staffId || ownComplaintIds.has(c.id)
    );
    const fieldNotifs = store.notifications.filter((n) => {
      if (n.targetUserId) return n.targetUserId === user.id;
      return n.audience === 'All' || n.audience === 'Field Team';
    });
    res.json({
      role: 'field',
      complaints: assignedComplaints,
      publicIssues,
      wasteVehicles: [],
      wastePoints: [],
      assets: [],
      projects: [],
      fieldStaff: ownStaff,
      fieldTasks: ownTasks,
      attendanceHistory: ownAttendance,
      notifications: fieldNotifs,
      activityLogs: [],
      loginHistory: [],
      departments: [],
      managedUsers: [],
      settings: {
        ...store.settings,
        departments: [],
      },
      wards: store.wards,
      isIllustrativeDemoData: true,
    });
  });

  // Get single complaint with strict IDOR protection
  app.get('/api/complaints/:id', requireAuth, (req, res) => {
    const store = getStore();
    const user = req.user!;
    const complaint = store.complaints.find((c) => c.id === req.params.id);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (user.role === 'citizen' && complaint.reportedById !== user.id) {
      res.status(403).json({ error: 'Forbidden: you can only view your own complaints.' });
      return;
    }
    if (user.role === 'field') {
      const staffId = resolveFieldStaffIdForUser(store, user);
      if (complaint.assignedStaffId !== staffId) {
        res.status(403).json({ error: 'Forbidden: this complaint is not assigned to you.' });
        return;
      }
    }
    res.json({ complaint });
  });

  // Submit new complaint (Citizens & Admins)
  app.post('/api/complaints', requireRole('citizen', 'admin'), (req, res) => {
    const store = getStore();
    const user = req.user!;
    const rawCat = req.body?.category as ComplaintCategory;
    const category: ComplaintCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'Other Issues';
    const rawPriority = req.body?.priority as ComplaintPriority;
    const priority: ComplaintPriority = VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'Medium';
    const description = clampString(req.body?.description, 1000);
    if (!description) {
      res.status(400).json({ error: 'Please enter a complaint description.' });
      return;
    }
    const locationName = clampString(req.body?.locationName, 160, 'Patna, Ward 14');
    const address = clampString(req.body?.address, 240, locationName);
    const wardNumber = Math.max(1, Math.min(75, Number(req.body?.wardNumber) || 14));
    const lat = safeCoord(req.body?.lat, 25.6093, 25.4, 25.8);
    const lng = safeCoord(req.body?.lng, 85.1376, 84.9, 85.4);
    const title = clampString(req.body?.title, 160, `${category} – ${locationName}`);
    const imageUrl = sanitizeImageDataUrl(req.body?.imageUrl);

    const deptMap: Record<ComplaintCategory, string> = {
      Waterlogging: 'Water & Drainage Cell',
      'Drainage Problems': 'Water & Drainage Cell',
      'Garbage Overflow': 'Solid Waste Management',
      'Road Damage': 'Public Works Department',
      'Streetlight Failure': 'Electrical & Streetlights',
      'Public Infrastructure': 'Urban Development & Parks',
      'Other Issues': 'Public Works Department',
    };

    // Rule-based automatic priority detection
    const combinedText = `${title} ${description}`.toLowerCase();
    let autoPriority: ComplaintPriority = VALID_PRIORITIES.has(rawPriority) ? rawPriority : 'Medium';
    let autoPriorityReason = 'Default priority rule for category';
    if (
      /open manhole|exposed wire|collapsed|hospital|school|severe waterlogging|flood|emergency/.test(combinedText) ||
      category === 'Waterlogging'
    ) {
      autoPriority = 'Critical';
      autoPriorityReason = 'High-risk civic safety keyword or waterlogging rule';
    } else if (
      /pothole|blocked|overflow|broken drain|dark street|main road|accident/.test(combinedText) ||
      category === 'Drainage Problems' ||
      category === 'Road Damage'
    ) {
      autoPriority = autoPriority === 'Low' ? 'High' : autoPriority === 'Medium' ? 'High' : autoPriority;
      autoPriorityReason = 'Traffic or sanitation disruption priority rule';
    }

    const slaHours =
      autoPriority === 'Critical' ? 6 : autoPriority === 'High' ? 24 : autoPriority === 'Medium' ? 48 : 72;

    // Rule-based possible duplicate detection (same category + same ward or within ~0.004 deg)
    const possibleDup = store.complaints.find(
      (existing) =>
        existing.status !== 'Resolved' &&
        existing.status !== 'Rejected' &&
        existing.category === category &&
        (existing.wardNumber === wardNumber ||
          (Math.abs(existing.lat - lat) < 0.004 && Math.abs(existing.lng - lng) < 0.004))
    );

    const existingMaxSeq = store.complaints.reduce((max, c) => {
      const m = c.id.match(/(\d+)$/);
      const n = m ? Number(m[1]) : 0;
      return n > max ? n : max;
    }, 1042);
    const nextSeq = Math.max(existingMaxSeq + 1, 1043 + store.complaints.length);
    const nowIso = new Date().toISOString();
    const slaDeadline = new Date(Date.now() + slaHours * 3600_000).toISOString();
    const complaint: Complaint = {
      id: `NGR-2026-${nextSeq}`,
      title,
      category,
      description,
      ward: `Ward ${wardNumber}`,
      wardNumber,
      locationName,
      address,
      lat,
      lng,
      priority: autoPriority,
      autoPriorityReason,
      duplicateOfId: possibleDup?.id,
      slaHours,
      slaDeadline,
      status: 'Submitted',
      department: deptMap[category],
      reportedById: user.id,
      reportedBy: user.name,
      imageUrl,
      beforeImageUrl: imageUrl,
      history: [
        {
          status: 'Submitted',
          note: `Complaint registered (SLA: ${slaHours}h · Priority: ${autoPriority}).${
            possibleDup ? ` Flagged as possible duplicate of ${possibleDup.id}.` : ''
          }`,
          at: nowIso,
          by: user.name,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    store.complaints.unshift(complaint);
    appendActivity(store, user.name, `New complaint submitted – ${category}`, `${complaint.ward}, ${locationName}`, 'complaint');

    // Notify Admin
    store.notifications.unshift({
      id: `ALT-${Date.now().toString().slice(-6)}`,
      title: `New Complaint: ${complaint.id}`,
      message: `${title} reported in ${complaint.ward} (${autoPriority}).`,
      severity: autoPriority === 'Critical' ? 'Critical' : autoPriority === 'High' ? 'Important' : 'Info',
      category,
      ward: complaint.ward,
      audience: 'Admin',
      lat,
      lng,
      timeLabel: 'Just now',
      createdAt: nowIso,
      isResolved: false,
    });
    // Notify Citizen receipt
    store.notifications.unshift({
      id: `ALT-C-${Date.now().toString().slice(-6)}`,
      title: `Complaint Received (${complaint.id})`,
      message: `Your report "${title}" has been received and assigned a ${slaHours}h SLA target.`,
      severity: 'Info',
      category: 'Complaint',
      ward: complaint.ward,
      audience: 'Citizens',
      targetUserId: user.id,
      lat,
      lng,
      timeLabel: 'Just now',
      createdAt: nowIso,
      isResolved: false,
    });

    saveStore(store);
    res.status(201).json({
      complaint,
      duplicateWarning: possibleDup
        ? `Possible similar active issue found: ${possibleDup.id} (${possibleDup.title}). Admin desk has been notified.`
        : undefined,
    });
  });

  // Citizen request to reopen a resolved complaint
  app.post('/api/complaints/:id/reopen', requireRole('citizen'), (req, res) => {
    const store = getStore();
    const user = req.user!;
    const complaint = store.complaints.find((c) => c.id === req.params.id);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (complaint.reportedById !== user.id) {
      res.status(403).json({ error: 'Forbidden: you can only reopen your own complaints.' });
      return;
    }
    if (complaint.status !== 'Resolved') {
      res.status(400).json({ error: 'Only resolved complaints can be requested for reopening.' });
      return;
    }
    const reason = clampString(req.body?.reason, 400);
    if (!reason) {
      res.status(400).json({ error: 'Please explain why this complaint should be reopened.' });
      return;
    }
    const nowIso = new Date().toISOString();
    complaint.reopenRequested = true;
    complaint.reopenReason = reason;
    complaint.reopenRequestedAt = nowIso;
    complaint.reopenDecision = 'Pending';
    complaint.history = complaint.history || [];
    complaint.history.push({
      status: 'Reopen Requested',
      note: reason,
      at: nowIso,
      by: user.name,
    });
    complaint.updatedAt = nowIso;

    store.notifications.unshift({
      id: `ALT-RO-${Date.now().toString().slice(-4)}`,
      title: `Reopen Request: ${complaint.id}`,
      message: `${user.name} requested reopening: "${reason}"`,
      severity: 'Important',
      category: 'Escalation',
      ward: complaint.ward,
      audience: 'Admin',
      lat: complaint.lat,
      lng: complaint.lng,
      timeLabel: 'Just now',
      createdAt: nowIso,
      isResolved: false,
    });
    appendActivity(store, user.name, `Requested reopening of ${complaint.id}`, complaint.ward, 'complaint');
    saveStore(store);
    res.json({ complaint });
  });

  // Update complaint (Admin full control; Citizen ONLY feedback on own resolved complaint; Field blocked -> uses tasks endpoint)
  app.patch('/api/complaints/:id', requireAuth, (req, res) => {
    const store = getStore();
    const user = req.user!;
    const complaint = store.complaints.find((c) => c.id === req.params.id);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    if (user.role === 'field') {
      res.status(403).json({ error: 'Field team members must update assigned tasks via the Task workflow.' });
      return;
    }

    if (user.role === 'citizen') {
      if (complaint.reportedById !== user.id) {
        res.status(403).json({ error: 'Forbidden: you can only submit feedback for your own complaints.' });
        return;
      }
      if (req.body?.status || req.body?.department || req.body?.assignedStaffId || req.body?.priority) {
        res.status(403).json({ error: 'Forbidden: citizens cannot modify complaint status or assignments.' });
        return;
      }
      if (complaint.status !== 'Resolved') {
        res.status(400).json({ error: 'Feedback can only be submitted once a complaint is resolved.' });
        return;
      }
      const rating = Number(req.body?.citizenRating);
      if (Number.isFinite(rating) && rating >= 1 && rating <= 5) {
        complaint.citizenRating = Math.round(rating);
      }
      if (typeof req.body?.citizenFeedback === 'string') {
        complaint.citizenFeedback = clampString(req.body.citizenFeedback, 400);
      }
      const nowIso = new Date().toISOString();
      complaint.updatedAt = nowIso;
      appendActivity(
        store,
        user.name,
        `Submitted feedback (${complaint.citizenRating || 0}★) on ${complaint.id}`,
        complaint.citizenFeedback || complaint.ward,
        'complaint'
      );
      store.notifications.unshift({
        id: `ALT-FB-${Date.now().toString().slice(-6)}`,
        title: `Citizen Feedback (${complaint.id})`,
        message: `${user.name} rated "${complaint.title}" ${complaint.citizenRating || 5}/5 stars.`,
        severity: (complaint.citizenRating || 5) <= 2 ? 'Important' : 'Info',
        category: 'Feedback',
        ward: complaint.ward,
        audience: 'Admin',
        lat: complaint.lat,
        lng: complaint.lng,
        timeLabel: 'Just now',
        createdAt: nowIso,
        isResolved: false,
      });
      saveStore(store);
      res.json({ complaint });
      return;
    }

    // ADMIN workflow
    const nowIso = new Date().toISOString();
    const prevStatus = complaint.status;
    const prevStaffId = complaint.assignedStaffId;

    if (req.body?.priority && VALID_PRIORITIES.has(req.body.priority)) {
      complaint.priority = req.body.priority;
    }
    if (typeof req.body?.department === 'string' && req.body.department.trim()) {
      complaint.department = clampString(req.body.department, 100);
    }
    if (typeof req.body?.assignedStaffId === 'string' && req.body.assignedStaffId.trim()) {
      const staff = store.fieldStaff.find((s) => s.id === req.body.assignedStaffId);
      if (staff) {
        complaint.assignedStaffId = staff.id;
        complaint.assignedStaffName = staff.name;
        if (complaint.status === 'Submitted' || complaint.status === 'Under Review') {
          complaint.status = 'Assigned';
        }
        // Automatically create/sync a FieldTask for this worker!
        if (prevStaffId !== staff.id) {
          const existingTask = store.fieldTasks.find((t) => t.complaintId === complaint.id);
          if (existingTask) {
            existingTask.assignedToId = staff.id;
            existingTask.assignedToName = staff.name;
            existingTask.status = 'Pending';
            existingTask.updatedAt = nowIso;
          } else {
            store.fieldTasks.unshift({
              id: `TSK-${Date.now().toString().slice(-4)}`,
              complaintId: complaint.id,
              title: complaint.title,
              location: `${complaint.locationName}, ${complaint.ward}`,
              ward: complaint.ward,
              assignedToId: staff.id,
              assignedToName: staff.name,
              priority: complaint.priority,
              status: 'Pending',
              assignedDate: nowIso.slice(0, 10),
              dueText: 'Due: 24 hrs',
              distanceKm: Number((Math.random() * 3.5 + 0.7).toFixed(1)),
              lat: complaint.lat,
              lng: complaint.lng,
              beforeImageUrl: complaint.beforeImageUrl || complaint.imageUrl,
              updatedAt: nowIso,
            });
            staff.tasksAssigned += 1;
          }
          // Notify assigned Field Worker
          store.notifications.unshift({
            id: `ALT-F-${Date.now().toString().slice(-4)}`,
            title: `New Task Assigned: ${complaint.id}`,
            message: `${complaint.title} in ${complaint.ward} (${complaint.priority}).`,
            severity: complaint.priority === 'Critical' ? 'Critical' : 'Important',
            category: 'Task',
            ward: complaint.ward,
            audience: 'Field Team',
            targetUserId: staff.userId,
            lat: complaint.lat,
            lng: complaint.lng,
            timeLabel: 'Just now',
            createdAt: nowIso,
            isResolved: false,
          });
          // Notify Citizen of assignment
          store.notifications.unshift({
            id: `ALT-CA-${Date.now().toString().slice(-4)}`,
            title: `Team Assigned (${complaint.id})`,
            message: `${complaint.department} assigned ${staff.name} to handle your report.`,
            severity: 'Info',
            category: 'Complaint',
            ward: complaint.ward,
            audience: 'Citizens',
            targetUserId: complaint.reportedById,
            lat: complaint.lat,
            lng: complaint.lng,
            timeLabel: 'Just now',
            createdAt: nowIso,
            isResolved: false,
          });
        }
      }
    }
    if (req.body?.slaHours !== undefined) {
      const hrs = Math.max(2, Math.min(336, Number(req.body.slaHours) || 24));
      complaint.slaHours = hrs;
      complaint.slaDeadline = new Date(Date.now() + hrs * 3600_000).toISOString();
    }
    if (req.body?.reopenDecision === 'Approved' || req.body?.reopenDecision === 'Rejected') {
      complaint.reopenDecision = req.body.reopenDecision;
      complaint.reopenRequested = false;
      complaint.history = complaint.history || [];
      if (req.body.reopenDecision === 'Approved') {
        complaint.status = 'In Progress';
        complaint.history.push({
          status: 'Reopened',
          note: `Admin approved reopening request.`,
          at: nowIso,
          by: user.name,
        });
      } else {
        complaint.history.push({
          status: 'Reopen Declined',
          note: `Admin declined reopening request.`,
          at: nowIso,
          by: user.name,
        });
      }
      store.notifications.unshift({
        id: `ALT-RD-${Date.now().toString().slice(-4)}`,
        title: `Reopening ${req.body.reopenDecision}: ${complaint.id}`,
        message: `Admin ${req.body.reopenDecision.toLowerCase()} your request to reopen "${complaint.title}".`,
        severity: req.body.reopenDecision === 'Approved' ? 'Important' : 'Info',
        category: 'Complaint',
        ward: complaint.ward,
        audience: 'Citizens',
        targetUserId: complaint.reportedById,
        lat: complaint.lat,
        lng: complaint.lng,
        timeLabel: 'Just now',
        createdAt: nowIso,
        isResolved: false,
      });
    }
    if (req.body?.status && VALID_COMPLAINT_STATUSES.has(req.body.status as ComplaintStatus)) {
      complaint.status = req.body.status as ComplaintStatus;
    }
    if (typeof req.body?.resolutionNotes === 'string') {
      complaint.resolutionNotes = clampString(req.body.resolutionNotes, 500);
    }
    complaint.updatedAt = nowIso;

    if (complaint.status !== prevStatus) {
      complaint.history = complaint.history || [];
      complaint.history.push({
        status: complaint.status,
        note: req.body?.resolutionNotes || `Status updated by ${user.name}.`,
        at: nowIso,
        by: user.name,
      });

      // If Admin approves & marks Resolved, sync linked FieldTask to Verified & notify Citizen
      if (complaint.status === 'Resolved') {
        const linkedTask = store.fieldTasks.find((t) => t.complaintId === complaint.id);
        if (linkedTask) {
          linkedTask.status = 'Verified';
          linkedTask.dueText = 'Verified by Admin';
          linkedTask.updatedAt = nowIso;
        }
        store.notifications.unshift({
          id: `ALT-CR-${Date.now().toString().slice(-4)}`,
          title: `Complaint Resolved (${complaint.id})`,
          message: `Your issue "${complaint.title}" has been verified and resolved. Please share feedback!`,
          severity: 'Resolved',
          category: 'Complaint',
          ward: complaint.ward,
          audience: 'Citizens',
          targetUserId: complaint.reportedById,
          lat: complaint.lat,
          lng: complaint.lng,
          timeLabel: 'Just now',
          createdAt: nowIso,
          isResolved: true,
        });
      }
    }

    appendActivity(store, user.name, `Updated ${complaint.id} → ${complaint.status}`, complaint.locationName, 'complaint');
    saveStore(store);
    res.json({ complaint });
  });

  // Admin delete complaint
  app.delete('/api/complaints/:id', requireRole('admin'), (req, res) => {
    const store = getStore();
    const idx = store.complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const [removed] = store.complaints.splice(idx, 1);
    appendActivity(store, req.user!.name, `Removed complaint ${removed.id}`, removed.ward, 'complaint');
    saveStore(store);
    res.json({ ok: true });
  });

  // Field task assignment (Admin only)
  app.post('/api/field/tasks', requireRole('admin'), (req, res) => {
    const store = getStore();
    const title = clampString(req.body?.title, 160);
    const staff = store.fieldStaff.find((s) => s.id === req.body?.assignedToId) || store.fieldStaff[0];
    if (!title || !staff) {
      res.status(400).json({ error: 'Task title and staff member are required.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const linkedComplaintId =
      typeof req.body?.complaintId === 'string' && req.body.complaintId.trim()
        ? clampString(req.body.complaintId, 32)
        : undefined;
    const linkedComplaint = linkedComplaintId
      ? store.complaints.find((c) => c.id === linkedComplaintId)
      : undefined;
    const task: FieldTask = {
      id: `TSK-${Date.now().toString().slice(-4)}`,
      complaintId: linkedComplaint ? linkedComplaint.id : undefined,
      title,
      location: clampString(req.body?.location, 140, linkedComplaint ? `${linkedComplaint.locationName}, ${linkedComplaint.ward}` : `${staff.ward}, Patna`),
      ward: clampString(req.body?.ward, 40, linkedComplaint ? linkedComplaint.ward : staff.ward),
      assignedToId: staff.id,
      assignedToName: staff.name,
      priority: VALID_PRIORITIES.has(req.body?.priority) ? req.body.priority : linkedComplaint?.priority || 'High',
      status: 'Pending',
      assignedDate: nowIso.slice(0, 10),
      dueText: clampString(req.body?.dueText, 40, 'Due: 4 hrs'),
      distanceKm: Number((Math.random() * 4 + 0.8).toFixed(1)),
      lat: safeCoord(req.body?.lat, linkedComplaint?.lat ?? staff.lat, 25.4, 25.8),
      lng: safeCoord(req.body?.lng, linkedComplaint?.lng ?? staff.lng, 84.9, 85.4),
      beforeImageUrl: linkedComplaint?.beforeImageUrl || linkedComplaint?.imageUrl,
      updatedAt: nowIso,
    };
    store.fieldTasks.unshift(task);
    staff.tasksAssigned += 1;
    if (linkedComplaint) {
      linkedComplaint.assignedStaffId = staff.id;
      linkedComplaint.assignedStaffName = staff.name;
      if (linkedComplaint.status === 'Submitted' || linkedComplaint.status === 'Under Review') {
        linkedComplaint.status = 'Assigned';
      }
      linkedComplaint.history = linkedComplaint.history || [];
      linkedComplaint.history.push({
        status: 'Assigned',
        note: `Dispatched task ${task.id} to ${staff.name}.`,
        at: nowIso,
        by: req.user!.name,
      });
      linkedComplaint.updatedAt = nowIso;
    }
    store.notifications.unshift({
      id: `ALT-FT-${Date.now().toString().slice(-4)}`,
      title: `New Task: ${title}`,
      message: `Assigned to ${staff.name} (${task.priority}).`,
      severity: 'Important',
      category: 'Task',
      ward: task.ward,
      audience: 'Field Team',
      targetUserId: staff.userId,
      lat: task.lat,
      lng: task.lng,
      timeLabel: 'Just now',
      createdAt: nowIso,
      isResolved: false,
    });
    appendActivity(store, req.user!.name, `Assigned task: ${title}`, staff.name, 'field');
    saveStore(store);
    res.status(201).json({ task });
  });

  // Update field task status & upload evidence (ownership-verified for Field Team; Admin can Verify/Reject)
  app.patch('/api/field/tasks/:id', requireRole('admin', 'field'), (req, res) => {
    const store = getStore();
    const user = req.user!;
    const task = store.fieldTasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    if (user.role === 'field') {
      const staffId = resolveFieldStaffIdForUser(store, user);
      if (task.assignedToId !== staffId) {
        res.status(403).json({ error: 'Forbidden: you cannot modify another worker\'s task.' });
        return;
      }
      if (req.body?.status && !FIELD_ALLOWED_TASK_STATUSES.has(req.body.status)) {
        res.status(403).json({ error: 'Only administrators can approve final Verified resolution.' });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const prevStatus = task.status;
    if (req.body?.status) {
      task.status = req.body.status as FieldTaskStatus;
    }
    if (typeof req.body?.notes === 'string') {
      task.notes = clampString(req.body.notes, 500);
    }
    if (user.role === 'admin' && typeof req.body?.adminReviewNote === 'string') {
      task.adminReviewNote = clampString(req.body.adminReviewNote, 400);
    }
    const beforeImg = sanitizeImageDataUrl(req.body?.beforeImageUrl);
    const afterImg = sanitizeImageDataUrl(req.body?.afterImageUrl);
    const inspImg = sanitizeImageDataUrl(req.body?.inspectionImageUrl);
    if (beforeImg) task.beforeImageUrl = beforeImg;
    if (afterImg) task.afterImageUrl = afterImg;
    if (inspImg) task.inspectionImageUrl = inspImg;
    if (Array.isArray(req.body?.checklist)) {
      task.checklist = req.body.checklist.slice(0, 12).map((item: { id?: string; label?: string; done?: boolean }, i: number) => ({
        id: clampString(item?.id, 32, `chk-${i + 1}`),
        label: clampString(item?.label, 140, 'Verification step'),
        done: Boolean(item?.done),
      }));
    }
    if (req.body?.evidenceGpsLat !== undefined && req.body?.evidenceGpsLng !== undefined) {
      task.evidenceGpsLat = safeCoord(req.body.evidenceGpsLat, task.lat, 25.3, 25.9);
      task.evidenceGpsLng = safeCoord(req.body.evidenceGpsLng, task.lng, 84.8, 85.5);
    }
    if (beforeImg || afterImg || inspImg) task.evidenceSubmittedAt = nowIso;
    if (task.status === 'Work Completed') {
      const hasEvidence = Boolean(task.beforeImageUrl || task.afterImageUrl || task.inspectionImageUrl || afterImg || beforeImg || inspImg);
      if (user.role === 'field' && !hasEvidence) {
        res.status(400).json({ error: 'Please attach at least one valid photo before marking Work Completed.' });
        return;
      }
      task.supervisorStatus = 'Pending Review';
    } else if (task.status === 'Verified' && user.role === 'admin') {
      task.supervisorStatus = 'Approved';
    } else if (task.status === 'Rejected' && user.role === 'admin') {
      task.supervisorStatus = 'Rejected';
    }
    task.updatedAt = nowIso;

    // Sync linked complaint safely
    const linkedComplaint = task.complaintId ? store.complaints.find((c) => c.id === task.complaintId) : undefined;
    if (linkedComplaint) {
      if (beforeImg) linkedComplaint.beforeImageUrl = beforeImg;
      if (afterImg) linkedComplaint.afterImageUrl = afterImg;
      if (inspImg) linkedComplaint.inspectionImageUrl = inspImg;
      if (task.notes) linkedComplaint.resolutionNotes = task.notes;

      if (task.status === 'In Progress' || task.status === 'Accepted') {
        linkedComplaint.status = 'In Progress';
        if (prevStatus !== task.status) {
          store.notifications.unshift({
            id: `ALT-WP-${Date.now().toString().slice(-4)}`,
            title: `Work Started (${linkedComplaint.id})`,
            message: `${task.assignedToName} updated status to ${task.status}.`,
            severity: 'Info',
            category: 'Complaint',
            ward: linkedComplaint.ward,
            audience: 'Citizens',
            targetUserId: linkedComplaint.reportedById,
            lat: linkedComplaint.lat,
            lng: linkedComplaint.lng,
            timeLabel: 'Just now',
            createdAt: nowIso,
            isResolved: false,
          });
        }
      } else if (task.status === 'Work Completed') {
        task.dueText = 'Awaiting Admin Approval';
        linkedComplaint.status = 'Work Completed';
      } else if (task.status === 'Unable to Complete') {
        task.dueText = 'Blocker Reported';
        linkedComplaint.status = 'In Progress';
      } else if (task.status === 'Rejected' && user.role === 'admin') {
        task.dueText = 'Rework Required';
        linkedComplaint.status = 'In Progress';
      } else if (task.status === 'Verified' && user.role === 'admin') {
        task.dueText = 'Verified by Admin';
        linkedComplaint.status = 'Resolved';
        store.notifications.unshift({
          id: `ALT-VR-${Date.now().toString().slice(-6)}`,
          title: `Complaint Resolved (${linkedComplaint.id})`,
          message: `Admin verified completion evidence for "${linkedComplaint.title}".`,
          severity: 'Resolved',
          category: 'Complaint',
          ward: linkedComplaint.ward,
          audience: 'Citizens',
          targetUserId: linkedComplaint.reportedById,
          lat: linkedComplaint.lat,
          lng: linkedComplaint.lng,
          timeLabel: 'Just now',
          createdAt: nowIso,
          isResolved: true,
        });
      }
      linkedComplaint.history = linkedComplaint.history || [];
      linkedComplaint.history.push({
        status: task.status === 'Verified' ? 'Resolved' : task.status,
        note: task.notes || `Updated by ${user.name}.`,
        at: nowIso,
        by: user.name,
      });
      linkedComplaint.updatedAt = nowIso;
    } else if (task.status === 'Work Completed') {
      task.dueText = 'Awaiting Admin Approval';
    } else if (task.status === 'Unable to Complete') {
      task.dueText = 'Blocker Reported';
    } else if (task.status === 'Rejected' && user.role === 'admin') {
      task.dueText = 'Rework Required';
    } else if (task.status === 'Verified' && user.role === 'admin') {
      task.dueText = 'Verified by Admin';
    }

    // Automatic notifications to Admin & assigned Field Worker for both linked & standalone tasks
    const assignedStaff = store.fieldStaff.find((s) => s.id === task.assignedToId);
    if (task.status === 'Work Completed' && prevStatus !== 'Work Completed') {
      if (assignedStaff) assignedStaff.tasksCompleted += 1;
      store.notifications.unshift({
        id: `ALT-AD-${Date.now().toString().slice(-6)}`,
        title: `Evidence Ready for Review (${linkedComplaint ? linkedComplaint.id : task.id})`,
        message: `${task.assignedToName} marked "${task.title}" as Work Completed.`,
        severity: 'Important',
        category: 'Verification',
        ward: task.ward,
        audience: 'Admin',
        lat: task.lat,
        lng: task.lng,
        timeLabel: 'Just now',
        createdAt: nowIso,
        isResolved: false,
      });
    } else if (task.status === 'Unable to Complete' && prevStatus !== 'Unable to Complete') {
      store.notifications.unshift({
        id: `ALT-BL-${Date.now().toString().slice(-6)}`,
        title: `Field Blocker Reported (${task.id})`,
        message: `${task.assignedToName} reported unable to complete "${task.title}": ${task.notes || 'Needs dispatch support.'}`,
        severity: 'Important',
        category: 'Escalation',
        ward: task.ward,
        audience: 'Admin',
        lat: task.lat,
        lng: task.lng,
        timeLabel: 'Just now',
        createdAt: nowIso,
        isResolved: false,
      });
    } else if (task.status === 'Rejected' && user.role === 'admin' && assignedStaff) {
      store.notifications.unshift({
        id: `ALT-RJ-${Date.now().toString().slice(-6)}`,
        title: `Rework Requested (${task.id})`,
        message: task.adminReviewNote || `Admin requested updated evidence for "${task.title}".`,
        severity: 'Important',
        category: 'Task',
        ward: task.ward,
        audience: 'Field Team',
        targetUserId: assignedStaff.userId,
        lat: task.lat,
        lng: task.lng,
        timeLabel: 'Just now',
        createdAt: nowIso,
        isResolved: false,
      });
    } else if (task.status === 'Verified' && user.role === 'admin' && assignedStaff) {
      store.notifications.unshift({
        id: `ALT-VF-${Date.now().toString().slice(-6)}`,
        title: `Work Verified (${task.id})`,
        message: `Admin approved and verified your submission for "${task.title}".`,
        severity: 'Resolved',
        category: 'Task',
        ward: task.ward,
        audience: 'Field Team',
        targetUserId: assignedStaff.userId,
        lat: task.lat,
        lng: task.lng,
        timeLabel: 'Just now',
        createdAt: nowIso,
        isResolved: true,
      });
    }

    appendActivity(store, user.name, `Task ${task.status}: ${task.title}`, task.location, 'field');
    saveStore(store);
    res.json({ task });
  });

  // Field worker self attendance check-in / check-out
  app.post('/api/field/attendance/check', requireRole('field', 'admin'), (req, res) => {
    const store = getStore();
    const user = req.user!;
    const staffId =
      user.role === 'admin' && req.body?.staffId
        ? clampString(req.body.staffId, 32)
        : resolveFieldStaffIdForUser(store, user);
    const staff = store.fieldStaff.find((s) => s.id === staffId);
    if (!staff) {
      res.status(404).json({ error: 'Field staff profile not found.' });
      return;
    }
    const action = req.body?.action === 'checkout' ? 'checkout' : 'checkin';
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let record = store.attendance.find((a) => a.staffId === staff.id && a.date === today);
    if (action === 'checkin') {
      staff.status = 'On Duty';
      staff.attendance = 'Present';
      staff.lastPing = 'Just now';
      if (!record) {
        record = {
          id: `ATT-${Date.now()}`,
          staffId: staff.id,
          staffName: staff.name,
          date: today,
          checkIn: nowTime,
          status: 'Present',
        };
        store.attendance.unshift(record);
      } else {
        record.checkIn = record.checkIn || nowTime;
        record.status = 'Present';
      }
    } else {
      staff.status = 'Off Duty';
      staff.lastPing = 'Checked out';
      if (record) record.checkOut = nowTime;
    }
    appendActivity(store, staff.name, action === 'checkin' ? 'Checked in for duty' : 'Checked out from shift', staff.ward, 'field');
    saveStore(store);
    res.json({ staff, record });
  });

  // Legacy admin attendance update
  app.patch('/api/field/staff/:id/attendance', requireRole('admin'), (req, res) => {
    const store = getStore();
    const staff = store.fieldStaff.find((s) => s.id === req.params.id);
    if (!staff) {
      res.status(404).json({ error: 'Staff profile not found.' });
      return;
    }
    if (['On Duty', 'Idle', 'Off Duty', 'On Leave'].includes(req.body?.status)) {
      staff.status = req.body.status;
    }
    staff.lastPing = 'Just now';
    saveStore(store);
    res.json({ staff });
  });

  // Waste Management (Admin only mutations)
  app.post('/api/waste/vehicles/:id/dispatch', requireRole('admin'), (req, res) => {
    const store = getStore();
    const vehicle = store.wasteVehicles.find((v) => v.id === req.params.id);
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    if (['On Route', 'Collecting Waste', 'Idle', 'Maintenance'].includes(req.body?.status)) {
      vehicle.status = req.body.status;
    }
    vehicle.etaMinutes = vehicle.status === 'On Route' ? Math.max(5, Math.round((100 - vehicle.progressPct) / 2)) : 0;
    appendActivity(store, req.user!.name, `Vehicle ${vehicle.id} set to ${vehicle.status}`, vehicle.ward, 'waste');
    saveStore(store);
    res.json({ vehicle });
  });

  app.post('/api/waste/missed', requireRole('admin', 'citizen'), (req, res) => {
    const store = getStore();
    const name = clampString(req.body?.name, 140);
    if (!name) {
      res.status(400).json({ error: 'Please specify the collection location.' });
      return;
    }
    const wardNumber = Math.max(1, Math.min(75, Number(req.body?.wardNumber) || 12));
    const point: WastePoint = {
      id: `WP-${Date.now().toString().slice(-4)}`,
      name,
      ward: `Ward ${wardNumber}`,
      wardNumber,
      status: req.body?.status === 'Hotspot' ? 'Hotspot' : 'Missed',
      tons: Math.max(0.5, Math.min(200, Number(req.body?.tons) || 4.5)),
      lat: safeCoord(req.body?.lat, 25.6115, 25.4, 25.8),
      lng: safeCoord(req.body?.lng, 85.1345, 84.9, 85.4),
      since: 'Just now',
    };
    store.wastePoints.unshift(point);
    saveStore(store);
    res.status(201).json({ point });
  });

  // Projects (Admin only mutations)
  app.post('/api/projects', requireRole('admin'), (req, res) => {
    const store = getStore();
    const name = clampString(req.body?.name, 160);
    if (!name) {
      res.status(400).json({ error: 'Project name is required.' });
      return;
    }
    const project: CityProject = {
      id: `PRJ-${Date.now().toString().slice(-4)}`,
      name,
      department: clampString(req.body?.department, 100, 'Public Works Department'),
      ward: clampString(req.body?.ward, 40, 'Ward 14'),
      location: clampString(req.body?.location, 140, 'Patna Central'),
      contractor: clampString(req.body?.contractor, 140, 'Bihar Urban Infra Ltd.'),
      budgetCr: Math.max(1, Math.min(5000, Number(req.body?.budgetCr) || 50)),
      utilizedCr: 0,
      startDate: clampString(req.body?.startDate, 20, new Date().toISOString().slice(0, 10)),
      deadline: clampString(req.body?.deadline, 20, '2027-03-31'),
      progress: 10,
      status: 'Upcoming',
      description: clampString(req.body?.description, 600, 'Civic infrastructure development initiative in Patna.'),
      lat: safeCoord(req.body?.lat, 25.6093, 25.4, 25.8),
      lng: safeCoord(req.body?.lng, 85.1376, 84.9, 85.4),
      milestones: [{ id: `M-${Date.now()}`, title: 'DPR Approval & Site Survey', dueDate: '2026-08-30', completed: false }],
    };
    store.projects.unshift(project);
    appendActivity(store, req.user!.name, `Created project: ${project.name}`, `₹${project.budgetCr} Cr`, 'project');
    saveStore(store);
    res.status(201).json({ project });
  });

  app.patch('/api/projects/:id', requireRole('admin'), (req, res) => {
    const store = getStore();
    const project = store.projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    if (req.body?.progress !== undefined) {
      project.progress = Math.max(0, Math.min(100, Number(req.body.progress) || 0));
      project.utilizedCr = Number(((project.budgetCr * project.progress) / 100).toFixed(1));
    }
    if (['On Track', 'Delayed', 'In Progress', 'Completed', 'Upcoming'].includes(req.body?.status)) {
      project.status = req.body.status;
    }
    saveStore(store);
    res.json({ project });
  });

  app.delete('/api/projects/:id', requireRole('admin'), (req, res) => {
    const store = getStore();
    const idx = store.projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    store.projects.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // ADMIN USER MANAGEMENT API (blocked for isolated demo sessions)
  app.get('/api/admin/users', requireRole('admin'), rejectDemoAdmin, (_req, res) => {
    const store = getStore();
    res.json({ users: store.users.map(toManagedUser) });
  });

  app.post('/api/admin/users', requireRole('admin'), rejectDemoAdmin, (req, res) => {
    const store = getStore();
    const name = clampString(req.body?.name, 100);
    const email = safeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role: UserRole =
      req.body?.role === 'admin' || req.body?.role === 'field' ? req.body.role : 'citizen';
    const ward = clampString(req.body?.ward, 40, 'Ward 14');
    const department = clampString(req.body?.department, 100, 'Public Works Department');
    const phone = clampString(req.body?.phone, 24);

    if (!name || !email || password.length < 6) {
      res.status(400).json({ error: 'Valid name, email, and password (min 6 chars) are required.' });
      return;
    }
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email already registered.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    let staffId: string | undefined;
    if (role === 'field') {
      staffId = `STF-${Date.now().toString().slice(-3)}`;
      const staffMember: FieldStaff = {
        id: staffId,
        userId: '',
        name,
        code: `PMC-F${Math.floor(200 + Math.random() * 700)}`,
        designation: clampString(req.body?.designation, 80, 'Field Inspector'),
        department,
        team: `${department.split(' ')[0]} Unit`,
        ward,
        status: 'Idle',
        attendance: 'Present',
        phone: phone || '+91 98350 00000',
        tasksAssigned: 0,
        tasksCompleted: 0,
        lat: 25.6093,
        lng: 85.1376,
        lastPing: 'Just created',
      };
      const newUserId = `USR-${Date.now()}`;
      staffMember.userId = newUserId;
      store.fieldStaff.push(staffMember);
      store.users.push({
        id: newUserId,
        email,
        name,
        role,
        designation: staffMember.designation,
        phone,
        ward,
        department,
        staffId,
        isActive: true,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      });
      appendActivity(store, req.user!.name, `Created Field Team account: ${name}`, `${department} · ${ward}`, 'system');
      saveStore(store);
      res.status(201).json({ user: toManagedUser(store.users[store.users.length - 1]) });
      return;
    }

    const newUser = {
      id: `USR-${Date.now()}`,
      email,
      name,
      role,
      designation: role === 'admin' ? 'Municipal Administrator' : `Resident · ${ward}`,
      phone,
      ward,
      department: role === 'admin' ? 'Administration' : undefined,
      isActive: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    store.users.push(newUser);
    appendActivity(store, req.user!.name, `Created ${role} account: ${name}`, email, 'system');
    saveStore(store);
    res.status(201).json({ user: toManagedUser(newUser) });
  });

  app.patch('/api/admin/users/:id', requireRole('admin'), rejectDemoAdmin, (req, res) => {
    const store = getStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (typeof req.body?.isActive === 'boolean') target.isActive = req.body.isActive;
    if (['admin', 'citizen', 'field'].includes(req.body?.role)) target.role = req.body.role;
    if (typeof req.body?.department === 'string') target.department = clampString(req.body.department, 100);
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length >= 6) {
      const { salt, hash } = hashPassword(req.body.newPassword);
      target.passwordSalt = salt;
      target.passwordHash = hash;
    }
    appendActivity(store, req.user!.name, `Updated user ${target.email}`, `active=${target.isActive}`, 'system');
    saveStore(store);
    res.json({ user: toManagedUser(target) });
  });

  // ADMIN DEPARTMENT MANAGEMENT API
  app.get('/api/admin/departments', requireRole('admin'), (_req, res) => {
    res.json({ departments: getStore().departments });
  });

  app.post('/api/admin/departments', requireRole('admin'), (req, res) => {
    const store = getStore();
    const name = clampString(req.body?.name, 120);
    const code = clampString(req.body?.code, 16).toUpperCase();
    if (!name || !code) {
      res.status(400).json({ error: 'Department name and code are required.' });
      return;
    }
    const dept: Department = {
      id: `DEP-${Date.now().toString().slice(-4)}`,
      code,
      name,
      headName: clampString(req.body?.headName, 100, 'TBD'),
      contactEmail: safeEmail(req.body?.contactEmail) || `${code.toLowerCase()}@nagar360.in`,
      staffCount: Math.max(0, Number(req.body?.staffCount) || 5),
      activeIssues: 0,
      resolvedRate: 100,
    };
    store.departments.push(dept);
    if (!store.settings.departments.includes(name)) store.settings.departments.push(name);
    appendActivity(store, req.user!.name, `Created department: ${name}`, dept.headName, 'system');
    saveStore(store);
    res.status(201).json({ department: dept });
  });

  app.patch('/api/admin/departments/:id', requireRole('admin'), (req, res) => {
    const store = getStore();
    const dept = store.departments.find((d) => d.id === req.params.id);
    if (!dept) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    if (typeof req.body?.name === 'string') dept.name = clampString(req.body.name, 120, dept.name);
    if (typeof req.body?.headName === 'string') dept.headName = clampString(req.body.headName, 100, dept.headName);
    if (typeof req.body?.contactEmail === 'string') dept.contactEmail = safeEmail(req.body.contactEmail) || dept.contactEmail;
    if (req.body?.staffCount !== undefined) dept.staffCount = Math.max(0, Number(req.body.staffCount) || 0);
    saveStore(store);
    res.json({ department: dept });
  });

  app.delete('/api/admin/departments/:id', requireRole('admin'), (req, res) => {
    const store = getStore();
    const idx = store.departments.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    store.departments.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // Notifications
  app.post('/api/notifications', requireRole('admin'), (req, res) => {
    const store = getStore();
    const title = clampString(req.body?.title, 160);
    const message = clampString(req.body?.message, 600);
    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    const notif: AlertNotification = {
      id: `ALT-${Date.now().toString().slice(-4)}`,
      title,
      message,
      severity: ['Critical', 'Important', 'Info', 'Resolved'].includes(req.body?.severity) ? req.body.severity : 'Info',
      category: clampString(req.body?.category, 60, 'Advisory'),
      ward: clampString(req.body?.ward, 40, 'All Wards'),
      audience: ['All', 'Citizens', 'Field Team', 'Admin'].includes(req.body?.audience) ? req.body.audience : 'All',
      lat: safeCoord(req.body?.lat, 25.6093, 25.4, 25.8),
      lng: safeCoord(req.body?.lng, 85.1376, 84.9, 85.4),
      timeLabel: req.body?.scheduledFor ? 'Scheduled' : 'Just now',
      createdAt: new Date().toISOString(),
      isResolved: req.body?.severity === 'Resolved',
      scheduledFor: typeof req.body?.scheduledFor === 'string' ? clampString(req.body.scheduledFor, 40) : undefined,
    };
    store.notifications.unshift(notif);
    appendActivity(store, req.user!.name, `Broadcast alert: ${title}`, `${notif.audience} · ${notif.ward}`, 'alert');
    saveStore(store);
    res.status(201).json({ notification: notif });
  });

  app.patch('/api/notifications/:id', requireRole('admin'), (req, res) => {
    const store = getStore();
    const notif = store.notifications.find((n) => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    notif.isResolved = Boolean(req.body?.isResolved ?? true);
    if (notif.isResolved) notif.severity = 'Resolved';
    saveStore(store);
    res.json({ notification: notif });
  });

  // Settings (Admin only)
  app.put('/api/settings', requireRole('admin'), (req, res) => {
    const store = getStore();
    const s = store.settings;
    if (typeof req.body?.cityName === 'string') s.cityName = clampString(req.body.cityName, 60, s.cityName);
    if (typeof req.body?.stateName === 'string') s.stateName = clampString(req.body.stateName, 60, s.stateName);
    if (req.body?.mapStyle === 'streets' || req.body?.mapStyle === 'satellite') s.mapStyle = req.body.mapStyle;
    if (req.body?.language === 'English' || req.body?.language === 'Hindi') s.language = req.body.language;
    if (req.body?.theme === 'light' || req.body?.theme === 'dark') s.theme = req.body.theme;
    if (['Real-time', '30 sec', '1 min', '5 min'].includes(req.body?.refreshRate)) s.refreshRate = req.body.refreshRate;
    if (typeof req.body?.publicTransparencyEnabled === 'boolean') s.publicTransparencyEnabled = req.body.publicTransparencyEnabled;
    if (typeof req.body?.transparencyNote === 'string') s.transparencyNote = clampString(req.body.transparencyNote, 360, s.transparencyNote || '');
    s.lastUpdated = new Date().toISOString();
    appendActivity(store, req.user!.name, 'Platform settings updated', `${s.cityName} · ${s.theme} mode`, 'system');
    saveStore(store);
    res.json({ settings: s });
  });

  // Role-scoped City Assistant (honest rule-based navigation guide — no external LLM or private data leakage)
  app.post('/api/assistant/ask', requireAuth, (req, res) => {
    const user = req.user!;
    const q = clampString(req.body?.message, 400).toLowerCase();
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (user.role === 'citizen') {
      if (q.includes('reopen')) {
        res.json({
          reply: 'To request reopening of a resolved complaint, open "Complaint History & Reopening", pick your resolved complaint, enter the reason, and submit for Admin review.',
          quickLink: { label: 'Open History & Reopen', module: 'reopen' },
          time,
        });
        return;
      }
      if (q.includes('report') || q.includes('file') || q.includes('submit')) {
        res.json({
          reply: 'Open "Report an Issue", enter a clear title and description, choose the category and Patna ward, optionally upload a photo and capture device GPS, and press Submit.',
          quickLink: { label: 'Report an Issue', module: 'report' },
          time,
        });
        return;
      }
      if (q.includes('track') || q.includes('status') || q.includes('receipt') || q.includes('pdf')) {
        res.json({
          reply: 'Open "Track Complaint" and enter your Complaint ID (e.g., NGR-2026-1042) to see the 5-step progress timeline, history log, and print/download your PDF receipt.',
          quickLink: { label: 'Track Complaint', module: 'track' },
          time,
        });
        return;
      }
      if (q.includes('map') || q.includes('gis') || q.includes('nearby')) {
        res.json({
          reply: 'Open "Public GIS Map" to view ward boundaries, public issue hotspots, and search nearby Patna locations (staff locations remain private).',
          quickLink: { label: 'Public GIS Map', module: 'public-map' },
          time,
        });
        return;
      }
      if (q.includes('transparency') || q.includes('project') || q.includes('ward')) {
        res.json({
          reply: 'The Public Transparency Portal displays anonymized ward complaint statistics, public project progress, and completed civic works.',
          quickLink: { label: 'Open Transparency Portal', module: 'transparency' },
          time,
        });
        return;
      }
      if (q.includes('feedback') || q.includes('rate') || q.includes('rating')) {
        res.json({
          reply: 'Once an administrator verifies and marks your complaint Resolved, open "Feedback & Ratings" to give 1–5 stars, pick quick tags, and share comments.',
          quickLink: { label: 'Feedback & Ratings', module: 'feedback' },
          time,
        });
        return;
      }
      if (q.includes('sla') || q.includes('deadline') || q.includes('time') || q.includes('urgent')) {
        res.json({
          reply: 'Priority & SLA targets are assigned automatically: Critical (waterlogging / safety hazards) = 6h, High = 24h, Medium = 48h, Low = 72h. Check live remaining hours in Track Complaint.',
          quickLink: { label: 'Track Complaint', module: 'track' },
          time,
        });
        return;
      }
      if (q.includes('notif') || q.includes('alert') || q.includes('update')) {
        res.json({
          reply: 'Open "Notifications" to see your private complaint status updates and public Patna ward civic advisories.',
          quickLink: { label: 'Notifications', module: 'notifications' },
          time,
        });
        return;
      }
      if (q.includes('help') || q.includes('contact') || q.includes('helpline') || q.includes('phone')) {
        res.json({
          reply: 'For urgent help call the Citizen Helpline at 1800-123-4567 (9 AM – 9 PM), email support@nagar360.in, or open Help & Support for FAQs and chat.',
          quickLink: { label: 'Help & Support', module: 'help' },
          time,
        });
        return;
      }
      if (q.includes('admin') || q.includes('other') || q.includes('staff') || q.includes('password')) {
        res.json({
          reply: 'For privacy and security, Citizen accounts cannot access Admin data, Field Staff locations, or other citizens’ complaints. You can update your own password under My Profile.',
          quickLink: { label: 'My Profile', module: 'profile' },
          time,
        });
        return;
      }
      res.json({
        reply: 'I am the built-in NAGAR360 Citizen Guide (rule-based). I can explain how to report an issue, track status/PDF receipts, request reopening, view the Public GIS Map, or open the Transparency Portal.',
        time,
      });
      return;
    }

    if (user.role === 'field') {
      if (q.includes('evidence') || q.includes('photo')) {
        res.json({
          reply: 'Use "Upload Evidence" to attach before, after, and inspection photos. Marking Work Completed requires at least one valid photo.',
          quickLink: { label: 'Upload Evidence', module: 'upload-evidence' },
          time,
        });
        return;
      }
      if (q.includes('checklist') || q.includes('verify')) {
        res.json({
          reply: 'Open "Work Completion Checklist" to check off on-site safety and restoration items before submitting for Admin supervisor approval.',
          quickLink: { label: 'Open Checklist', module: 'checklist' },
          time,
        });
        return;
      }
      res.json({
        reply: 'Built-in Field Guide (rule-based): use My Tasks for assigned work, Daily Schedule for today’s priorities, Task Map for directions, and Attendance to check in/out.',
        time,
      });
      return;
    }

    // Admin
    res.json({
      reply: 'Built-in Admin Guide (rule-based): use Complaint SLA & Escalation for overdue/duplicate items, Work Verification for supervisor photo reviews, and Audit Logs & Security for login history and JSON backups.',
      quickLink: { label: 'Open Work Verification', module: 'verification' },
      time,
    });
  });

  // Support Chat
  app.post('/api/support/chat', (req, res) => {
    const q = clampString(req.body?.message, 400).toLowerCase();
    let reply =
      'You can use your sidebar menu to manage complaints, view GIS maps, check alerts, or update your profile. Need help with a specific action?';
    if (q.includes('track') || q.includes('status')) {
      reply = "Open 'Track Complaint' and enter your complaint ID (e.g. NGR-2026-1042) to see the live 5-step progress timeline.";
    } else if (q.includes('report') || q.includes('submit')) {
      reply = "Go to 'Report an Issue', attach a photo, capture your GPS location, pick a category and ward, then press Submit.";
    } else if (q.includes('attendance') || q.includes('check')) {
      reply = "Field team members can mark Check-in and Check-out inside the 'Attendance' section of their dashboard.";
    } else if (q.includes('password')) {
      reply = "Update your password under 'My Profile' in your dashboard sidebar.";
    }
    res.json({ reply, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
  });

  // Safe JSON backup export (Real Admin only, excludes passwords)
  app.get('/api/export/backup', requireRole('admin'), rejectDemoAdmin, (_req, res) => {
    const store = getStore();
    res.setHeader('Content-Disposition', 'attachment; filename="nagar360-patna-backup.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      city: store.settings.cityName,
      departments: store.departments,
      complaints: store.complaints,
      projects: store.projects,
      fieldStaff: store.fieldStaff,
      fieldTasks: store.fieldTasks,
      notifications: store.notifications,
      users: store.users.map(toManagedUser),
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAGAR360 RBAC server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NAGAR360 server:', err);
  process.exit(1);
});
