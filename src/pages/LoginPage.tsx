import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  HardHat,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NagarLogo } from '../components/NagarLogo';
import { api, setAuthToken } from '../lib/api';
import { NAGAR_ASSETS } from '../lib/assets';
import type { AuthUser, UserRole } from '../types';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'claim-admin';

interface LoginPageProps {
  initialMode?: 'login' | 'register' | 'reset';
  resetToken?: string;
  preferredRole?: UserRole;
  redirectNotice?: string | null;
  onBackHome: () => void;
  onNavigateTransparency?: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onSwitchMode: (mode: 'login' | 'register' | 'reset') => void;
}

const DEFAULT_WARD_OPTIONS = [
  { value: 'Ward 1', label: 'Ward 1 – Gandhi Maidan' },
  { value: 'Ward 9', label: 'Ward 9 – Fraser Road' },
  { value: 'Ward 12', label: 'Ward 12 – East Boring Road' },
  { value: 'Ward 14', label: 'Ward 14 – Kankarbagh' },
  { value: 'Ward 18', label: 'Ward 18 – Bailey Road' },
];

const ROLE_CONFIG: Record<
  UserRole,
  {
    role: UserRole;
    label: string;
    shortLabel: string;
    badge: string;
    accessNote: string;
    buttonLabel: string;
    placeholder: string;
    icon: typeof UserCheck;
    accentColor: string;
    accentBg: string;
    accentBorder: string;
    accentText: string;
    btnClass: string;
    panelTag: string;
    panelHeading: string;
    panelDesc: string;
    highlights: { num: string; title: string; desc: string }[];
  }
> = {
  citizen: {
    role: 'citizen',
    label: 'Citizen',
    shortLabel: 'Citizen',
    badge: 'Sign In / Create Account',
    accessNote: 'Public registration is free and exclusively for Patna Citizen accounts.',
    buttonLabel: 'Sign In as Citizen',
    placeholder: 'you@example.com',
    icon: UserCheck,
    accentColor: '#159447',
    accentBg: 'bg-emerald-50/80',
    accentBorder: 'border-[#159447] ring-2 ring-[#159447]/15',
    accentText: 'text-[#159447]',
    btnClass: 'bg-[#159447] hover:bg-[#117a3a] shadow-emerald-900/20',
    panelTag: 'Citizen Civic Access',
    panelHeading: 'Your Ward. Your Voice. Real-Time Tracking.',
    panelDesc:
      'Report civic issues with photos and exact Patna GPS pins, track every milestone live, download official receipts, and rate verified resolutions.',
    highlights: [
      {
        num: '01',
        title: 'Geo-Tagged Issue Reporting',
        desc: 'Pin locations on the Patna GIS map with optional photo evidence in under a minute.',
      },
      {
        num: '02',
        title: '5-Step Live Status Tracking',
        desc: 'Follow every update from Submitted to Verified Resolution with printable PDF receipts.',
      },
      {
        num: '03',
        title: 'Feedback & Reopening Rights',
        desc: 'Rate completed works or request reopening directly if an issue returns.',
      },
    ],
  },
  field: {
    role: 'field',
    label: 'Field Team',
    shortLabel: 'Field Team',
    badge: 'Login Only',
    accessNote: 'Field Team accounts are issued strictly by your department administrator.',
    buttonLabel: 'Sign In as Field Team',
    placeholder: 'field.staff@nagar360.in',
    icon: HardHat,
    accentColor: '#2563EB',
    accentBg: 'bg-blue-50/80',
    accentBorder: 'border-[#2563EB] ring-2 ring-[#2563EB]/15',
    accentText: 'text-[#2563EB]',
    btnClass: 'bg-[#2563EB] hover:bg-blue-700 shadow-blue-900/20',
    panelTag: 'Field Operations Portal',
    panelHeading: 'On-Ground Action, Connected Live.',
    panelDesc:
      'Access assigned tasks, daily route schedules, GPS navigation, safety checklists, shift attendance, and photo evidence uploads from one mobile-ready portal.',
    highlights: [
      {
        num: '01',
        title: 'Assigned Tasks & Daily Schedule',
        desc: 'See only your assigned work orders ordered by priority and rework urgency.',
      },
      {
        num: '02',
        title: 'GPS & Photo Evidence Sync',
        desc: 'Submit before/after/inspection photos with live device coordinates for supervisor review.',
      },
      {
        num: '03',
        title: 'Offline-Ready Shift Logging',
        desc: 'Check in/out seamlessly and queue updates when mobile signal drops on site.',
      },
    ],
  },
  admin: {
    role: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    badge: 'Login Only',
    accessNote: 'Administrator access is restricted to authorized municipal officials.',
    buttonLabel: 'Sign In as Admin',
    placeholder: 'admin@nagar360.in',
    icon: ShieldCheck,
    accentColor: '#071B35',
    accentBg: 'bg-amber-50/80',
    accentBorder: 'border-[#071B35] ring-2 ring-[#071B35]/15',
    accentText: 'text-[#071B35]',
    btnClass: 'bg-[#071B35] hover:bg-[#0E294D] shadow-slate-900/25',
    panelTag: 'Municipal Command Center',
    panelHeading: 'One City. One Map. Full Control.',
    panelDesc:
      'Monitor live citizen complaints, verify field evidence, manage SLA escalations, oversee Patna wards, departments, waste fleets, and audit logs.',
    highlights: [
      {
        num: '01',
        title: 'Live Citizen & Field Records',
        desc: 'Every new report, feedback rating, task update, and check-in syncs automatically.',
      },
      {
        num: '02',
        title: 'Work Verification & SLA Control',
        desc: 'Inspect before/after photos before resolving complaints or escalating overdue SLAs.',
      },
      {
        num: '03',
        title: 'Governance, Audits & Backups',
        desc: 'Provision staff accounts, review login history, and export safe JSON backups.',
      },
    ],
  },
};

const ROLE_ORDER: UserRole[] = ['citizen', 'field', 'admin'];

function getPasswordStrength(pw: string) {
  const hasMinLen = pw.length >= 6;
  const hasStrongLen = pw.length >= 8;
  const hasNumber = /\d/.test(pw);
  const hasMix = /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw);
  let score = 0;
  if (hasMinLen) score += 1;
  if (hasStrongLen) score += 1;
  if (hasNumber) score += 1;
  if (hasMix) score += 1;

  if (!pw) {
    return { score: 0, label: '', barClass: 'bg-slate-200', textClass: 'text-slate-400', hasMinLen, hasNumber, hasMix };
  }
  if (score <= 1) {
    return { score: 1, label: 'Weak', barClass: 'bg-red-500', textClass: 'text-red-600', hasMinLen, hasNumber, hasMix };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-amber-500', textClass: 'text-amber-700', hasMinLen, hasNumber, hasMix };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-blue-600', textClass: 'text-blue-700', hasMinLen, hasNumber, hasMix };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-[#159447]', textClass: 'text-[#159447]', hasMinLen, hasNumber, hasMix };
}

export function LoginPage({
  initialMode = 'login',
  resetToken: initialResetToken = '',
  preferredRole = 'citizen',
  redirectNotice = null,
  onBackHome,
  onNavigateTransparency,
  onAuthenticated,
  onSwitchMode,
}: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    initialMode === 'register' ? 'citizen' : preferredRole
  );
  const [wardOptions, setWardOptions] = useState(DEFAULT_WARD_OPTIONS);

  // Sign-in & registration fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [ward, setWard] = useState('Ward 14');
  const [address, setAddress] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Forgot / Reset Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState<{ message: string; smtpConfigured: boolean } | null>(null);
  const [tokenInput, setTokenInput] = useState(initialResetToken);
  const [tokenStatus, setTokenStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [resetDoneMsg, setResetDoneMsg] = useState<string | null>(null);

  // Status & dialogs
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [registerSuccessUser, setRegisterSuccessUser] = useState<AuthUser | null>(null);
  const [privacyModal, setPrivacyModal] = useState(false);
  const [termsModal, setTermsModal] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setMode(initialMode);
    if (initialMode === 'register') {
      setSelectedRole('citizen');
    }
  }, [initialMode]);

  useEffect(() => {
    if (initialMode !== 'register') {
      setSelectedRole(preferredRole);
    }
  }, [preferredRole, initialMode]);

  useEffect(() => {
    if (initialResetToken) {
      setTokenInput(initialResetToken);
    }
  }, [initialResetToken]);

  useEffect(() => {
    if (!privacyModal && !termsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPrivacyModal(false);
        setTermsModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [privacyModal, termsModal]);

  useEffect(() => {
    api
      .getAuthStatus()
      .then((res) => setAdminClaimed(res.adminClaimed))
      .catch(() => {});
    api
      .getPublicWards()
      .then((res) => {
        if (res.wards && res.wards.length > 0) {
          setWardOptions(res.wards.map((w) => ({ value: w.value, label: w.label })));
        }
      })
      .catch(() => {});
  }, []);

  // Validate URL-supplied reset token automatically
  useEffect(() => {
    if (mode === 'reset' && tokenInput.trim().length >= 16) {
      let cancelled = false;
      setTokenStatus('checking');
      setTokenError(null);
      api
        .validateResetToken(tokenInput.trim())
        .then((res) => {
          if (cancelled) return;
          if (res.valid) setTokenStatus('valid');
          else {
            setTokenStatus('invalid');
            setTokenError(res.error || 'This reset link is invalid or has expired.');
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setTokenStatus('invalid');
          setTokenError(err instanceof Error ? err.message : 'This reset link is invalid or has expired.');
        });
      return () => {
        cancelled = true;
      };
    }
    if (mode === 'reset' && !tokenInput.trim()) {
      setTokenStatus('idle');
    }
  }, [mode, tokenInput]);

  const roleMeta = ROLE_CONFIG[selectedRole];
  const pwStrength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setForgotSent(null);
    setResetDoneMsg(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (next === 'register') {
      setSelectedRole('citizen');
    }
    if (next === 'login' || next === 'register' || next === 'reset') {
      onSwitchMode(next);
    }
  };

  const handleSelectRole = (nextRole: UserRole) => {
    setSelectedRole(nextRole);
    setError(null);
    // STRICT RULE: Admin & Field Team are Login Only — force back to login if currently on register
    if (nextRole !== 'citizen' && mode === 'register') {
      setMode('login');
      onSwitchMode('login');
    }
    if (nextRole !== 'admin' && mode === 'claim-admin') {
      setMode('login');
      onSwitchMode('login');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login({
        email: email.trim(),
        password,
        rememberMe,
        expectedRole: selectedRole,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/\D/g, '');
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (digits.length < 10 || digits.length > 15) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (address.trim().length < 5) {
      setError('Please enter your locality or street address in Patna.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms and Conditions to create your Citizen account.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.registerCitizen({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        ward,
        address: address.trim(),
        password,
        confirmPassword,
        acceptedTerms: true,
      });
      setAuthToken(res.token);
      setRegisterSuccessUser(res.user);
      if (redirectTimerRef.current !== null) window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = window.setTimeout(() => {
        redirectTimerRef.current = null;
        onAuthenticated(res.user);
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid administrator email address.');
      return;
    }
    if (password.length < 8) {
      setError('Administrator password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.claimAdmin({
        name: name.trim() || 'Municipal Administrator',
        email: email.trim(),
        password,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize administrator account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotSent(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.forgotPassword(forgotEmail.trim());
      setForgotSent({ message: res.message, smtpConfigured: res.smtpConfigured });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process reset request.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetDoneMsg(null);
    if (tokenInput.trim().length < 16) {
      setError('Please enter a valid password reset token.');
      return;
    }
    if (password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('New password and Confirm Password do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.resetPassword({
        token: tokenInput.trim(),
        newPassword: password,
        confirmPassword,
      });
      setResetDoneMsg(res.message);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-[#F5F8FC] px-3 py-6 text-[#071B35] sm:px-6 lg:py-10">
      {/* Subtle Brand Ambient Mesh */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 10% 15%, rgba(21,148,71,0.10) 0%, transparent 42%), radial-gradient(circle at 90% 85%, rgba(7,27,53,0.10) 0%, transparent 44%), radial-gradient(circle at 72% 18%, rgba(37,99,235,0.06) 0%, transparent 36%)',
        }}
      />

      {/* Split Card */}
      <div className="relative z-10 grid w-full max-w-[1180px] grid-cols-1 overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_30px_90px_rgba(7,27,53,0.14)] lg:grid-cols-12">
        {/* LEFT SHOWCASE PANEL */}
        <div className="relative flex min-h-[360px] flex-col justify-between overflow-hidden bg-[#071B35] p-7 text-white sm:p-9 lg:col-span-5 lg:min-h-[700px] lg:p-10">
          <img
            src={NAGAR_ASSETS.heroAerial}
            alt="Aerial view of Patna, Bihar"
            referrerPolicy="no-referrer"
            fetchPriority="high"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                selectedRole === 'field'
                  ? 'linear-gradient(165deg, rgba(7,27,53,0.95) 0%, rgba(29,78,216,0.78) 55%, rgba(7,27,53,0.97) 100%)'
                  : selectedRole === 'admin'
                  ? 'linear-gradient(165deg, rgba(7,27,53,0.96) 0%, rgba(14,41,77,0.88) 55%, rgba(7,27,53,0.98) 100%)'
                  : 'linear-gradient(165deg, rgba(7,27,53,0.94) 0%, rgba(16,89,47,0.82) 55%, rgba(7,27,53,0.97) 100%)',
            }}
          />
          <img
            src={NAGAR_ASSETS.heritageBuilding}
            alt="Patna heritage architecture"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute right-0 bottom-0 h-44 w-full object-cover opacity-15 mix-blend-luminosity"
          />

          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Homepage
              </button>
              {onNavigateTransparency && (
                <button
                  type="button"
                  onClick={onNavigateTransparency}
                  className="text-[11px] font-semibold text-[#4ADE80] hover:underline"
                >
                  Transparency Portal →
                </button>
              )}
            </div>

            <div className="mt-7">
              <NagarLogo variant="dark" onClick={onBackHome} />
            </div>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10.5px] font-bold tracking-[0.1em] text-[#4ADE80] uppercase backdrop-blur-xs">
              <Sparkles className="h-3 w-3" />
              {mode === 'register' ? 'Free Citizen Account' : roleMeta.panelTag}
            </div>

            <h1 className="mt-4 font-display text-2xl leading-[1.18] font-extrabold tracking-tight text-white sm:text-[31px]">
              {mode === 'register' ? 'Join a Smarter, Cleaner Patna.' : roleMeta.panelHeading}
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-slate-200">
              {mode === 'register'
                ? 'Create your free Citizen account in under a minute to report local issues and track verified resolutions across Patna.'
                : roleMeta.panelDesc}
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-2.5">
            {roleMeta.highlights.map((item) => (
              <div
                key={item.num}
                className="flex items-start gap-3.5 rounded-2xl border border-white/12 bg-white/[0.08] p-3.5 backdrop-blur-sm transition-colors hover:bg-white/[0.11]"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/12 font-mono text-xs font-bold text-[#4ADE80]">
                  {item.num}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-slate-200/90">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-white/15 pt-4 text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#4ADE80]" />
                Patna, Bihar · Team CipherNova
              </span>
              <span className="flex items-center gap-1 font-medium text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                RBAC Protected
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT AUTH PANEL */}
        <div className="flex flex-col justify-center bg-gradient-to-br from-white via-white to-[#F5F8FC]/70 p-6 sm:p-9 lg:col-span-7 lg:p-11">
          <div className="mx-auto w-full max-w-[500px]">
            {/* SUCCESS CONFIRMATION AFTER CITIZEN REGISTRATION */}
            {registerSuccessUser && (
              <div className="animate-nagar-modal rounded-3xl border border-emerald-200 bg-emerald-50/70 p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#159447] text-white shadow-lg shadow-emerald-900/20">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-[#071B35]">
                  Welcome, {registerSuccessUser.name}!
                </h2>
                <p className="mt-2 text-sm text-[#263445]/85">
                  Your free Citizen account for <strong>{registerSuccessUser.ward}</strong> is ready.
                  Opening your Citizen Dashboard...
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (redirectTimerRef.current !== null) {
                      window.clearTimeout(redirectTimerRef.current);
                      redirectTimerRef.current = null;
                    }
                    onAuthenticated(registerSuccessUser);
                  }}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#159447] px-6 py-3 text-sm font-bold text-white hover:bg-[#117a3a]"
                >
                  Open Citizen Dashboard
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* SHARED HEADER & ROLE SWITCHER (for Login & Register modes) */}
            {!registerSuccessUser && (mode === 'login' || mode === 'register') && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-[27px] font-extrabold tracking-tight text-[#071B35]">
                      {mode === 'register' ? 'Create Citizen Account' : 'Sign In to NAGAR360'}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 sm:text-[13px]">
                      {mode === 'register'
                        ? 'Citizens only — report issues & track live updates across Patna.'
                        : 'Select your portal role and enter your credentials.'}
                    </p>
                  </div>
                </div>

                {redirectNotice && mode === 'login' && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-2.5 text-xs font-medium text-[#071B35]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>{redirectNotice}</span>
                  </div>
                )}

                {/* 3 Role Selector Cards */}
                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  {ROLE_ORDER.map((rKey) => {
                    const opt = ROLE_CONFIG[rKey];
                    const Icon = opt.icon;
                    const active = selectedRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => handleSelectRole(opt.role)}
                        className={`relative flex flex-col items-center rounded-2xl border px-2.5 py-3 text-center transition-all ${
                          active
                            ? `${opt.accentBorder} ${opt.accentBg}`
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        {active && (
                          <span
                            className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: opt.accentColor }}
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        )}
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                            active ? 'text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                          style={active ? { backgroundColor: opt.accentColor } : undefined}
                        >
                          <Icon className="h-4.5 w-4.5" />
                        </span>
                        <span className="mt-2 text-xs font-bold text-[#071B35]">
                          {opt.shortLabel}
                        </span>
                        <span className="mt-0.5 hidden text-[10px] font-medium text-slate-500 sm:block">
                          {opt.role === 'citizen' ? 'Login & Signup' : 'Login Only'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* STRICT: Sign In / Create Account Tab Switch ONLY for Citizen */}
                {selectedRole === 'citizen' ? (
                  <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl bg-[#F1F5F9] p-1">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
                        mode === 'login'
                          ? 'bg-white text-[#071B35] shadow-sm'
                          : 'text-slate-500 hover:text-[#071B35]'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${
                        mode === 'register'
                          ? 'bg-[#159447] text-white shadow-sm'
                          : 'text-slate-500 hover:text-[#071B35]'
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Create Account
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-[11.5px] font-semibold text-[#263445]">
                    <Lock className="h-3.5 w-3.5 text-slate-500" />
                    <span>{roleMeta.label} Portal — Authorized Login Only</span>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="animate-nagar-dropdown mt-4 flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                  >
                    <span className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </span>
                    <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* SIGN IN FORM (All 3 roles) */}
                {mode === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="animate-nagar-dropdown mt-5 space-y-4" noValidate>
                    <div>
                      <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#071B35]">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="login-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={roleMeta.placeholder}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 pr-4 pl-10 text-sm text-[#071B35] placeholder:text-slate-400 transition-colors focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[#071B35]">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 pr-10 pl-10 text-sm text-[#071B35] placeholder:text-slate-400 transition-colors focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-[#071B35]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <label className="flex cursor-pointer items-center gap-2 font-medium text-[#263445]/85">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-[#159447] focus:ring-[#159447]"
                        />
                        Keep me signed in (7 days)
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(email);
                          switchMode('forgot');
                        }}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className={`group flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-lg transition-all disabled:opacity-60 ${roleMeta.btnClass}`}
                    >
                      {loading ? 'Verifying credentials...' : roleMeta.buttonLabel}
                      {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                    </button>

                    <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 text-center text-xs text-slate-600">
                      <p>{roleMeta.accessNote}</p>
                      {selectedRole === 'citizen' && (
                        <button
                          type="button"
                          onClick={() => switchMode('register')}
                          className="mt-1.5 inline-flex items-center gap-1 font-bold text-[#159447] hover:underline"
                        >
                          New here? Create your free Citizen Account
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {selectedRole === 'admin' && !adminClaimed && (
                        <button
                          type="button"
                          onClick={() => switchMode('claim-admin')}
                          className="mt-1.5 inline-flex items-center gap-1 font-bold text-[#071B35] hover:underline"
                        >
                          First-Time Administrator Setup →
                        </button>
                      )}
                    </div>
                  </form>
                )}

                {/* CITIZEN-ONLY REGISTRATION FORM */}
                {mode === 'register' && selectedRole === 'citizen' && (
                  <form onSubmit={handleRegisterSubmit} className="animate-nagar-dropdown mt-4 space-y-3.5" noValidate>
                    <div>
                      <label htmlFor="reg-name" className="mb-1 block text-xs font-semibold text-[#071B35]">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="reg-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g., Rahul Kumar"
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-4 pl-10 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-email" className="mb-1 block text-xs font-semibold text-[#071B35]">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="reg-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-3 pl-10 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="reg-phone" className="mb-1 block text-xs font-semibold text-[#071B35]">
                          Mobile Number
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="reg-phone"
                            type="tel"
                            required
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98350 XXXXX"
                            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-3 pl-10 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-ward" className="mb-1 block text-xs font-semibold text-[#071B35]">
                          Patna Ward
                        </label>
                        <select
                          id="reg-ward"
                          value={ward}
                          onChange={(e) => setWard(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                        >
                          {wardOptions.map((w) => (
                            <option key={w.value} value={w.value}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-address" className="mb-1 block text-xs font-semibold text-[#071B35]">
                          Locality / Street Address
                        </label>
                        <div className="relative">
                          <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="reg-address"
                            type="text"
                            required
                            autoComplete="street-address"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Road No. 4, Kankarbagh"
                            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-3 pl-9 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-password" className="mb-1 block text-xs font-semibold text-[#071B35]">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="reg-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-9 pl-9 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-[#071B35]"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label htmlFor="reg-confirm" className="mb-1 block text-xs font-semibold text-[#071B35]">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="reg-confirm"
                            type={showConfirmPassword ? 'text' : 'password'}
                            required
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                            className={`w-full rounded-xl border bg-[#F8FAFC] py-2.5 pr-9 pl-9 text-sm text-[#071B35] focus:bg-white focus:ring-2 focus:outline-none ${
                              passwordsMismatch
                                ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                : passwordsMatch
                                ? 'border-[#159447] focus:border-[#159447] focus:ring-[#159447]/15'
                                : 'border-slate-200 focus:border-[#159447] focus:ring-[#159447]/15'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-[#071B35]"
                          >
                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {password.length > 0 && (
                      <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#071B35]">Password Strength</span>
                          <span className={`font-bold ${pwStrength.textClass}`}>{pwStrength.label}</span>
                        </div>
                        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((step) => (
                            <div
                              key={step}
                              className={`h-1.5 rounded-full transition-colors ${
                                pwStrength.score >= step ? pwStrength.barClass : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px]">
                          <span className={pwStrength.hasMinLen ? 'font-semibold text-[#159447]' : 'text-slate-500'}>
                            {pwStrength.hasMinLen ? '✓' : '·'} 6+ chars
                          </span>
                          <span className={pwStrength.hasNumber ? 'font-semibold text-[#159447]' : 'text-slate-500'}>
                            {pwStrength.hasNumber ? '✓' : '·'} Number
                          </span>
                          <span className={pwStrength.hasMix ? 'font-semibold text-[#159447]' : 'text-slate-500'}>
                            {pwStrength.hasMix ? '✓' : '·'} Uppercase / symbol
                          </span>
                          {confirmPassword.length > 0 && (
                            <span className={passwordsMatch ? 'font-semibold text-[#159447]' : 'font-semibold text-red-600'}>
                              {passwordsMatch ? '✓ Passwords match' : '✕ Passwords differ'}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-[11.5px] leading-snug text-[#263445]">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#159447] focus:ring-[#159447]"
                      />
                      <span>
                        I agree to the{' '}
                        <button
                          type="button"
                          onClick={() => setTermsModal(true)}
                          className="font-semibold text-[#159447] underline"
                        >
                          Terms &amp; Conditions
                        </button>{' '}
                        and{' '}
                        <button
                          type="button"
                          onClick={() => setPrivacyModal(true)}
                          className="font-semibold text-blue-600 underline"
                        >
                          Privacy Policy
                        </button>
                        . This creates a <strong>Citizen account only</strong>.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={loading}
                      className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#159447] py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 transition-all hover:bg-[#117a3a] disabled:opacity-60"
                    >
                      {loading ? 'Creating your account...' : 'Create Citizen Account'}
                      {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                    </button>
                  </form>
                )}

                <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#159447]" />
                  Protected by salted scrypt hashing &amp; server-side role verification.
                </p>
                <p className="mt-2 text-center text-[11px] text-slate-400">
                  Created by <strong className="text-[#071B35]">Team CipherNova</strong> · Designed by{' '}
                  <strong className="text-[#071B35]">Krishna &amp; Minakshi</strong>
                </p>
              </div>
            )}

            {/* FORGOT PASSWORD VIEW */}
            {!registerSuccessUser && mode === 'forgot' && (
              <div className="animate-nagar-dropdown">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-[#159447]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-[#071B35]">
                  Reset Your Password
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Enter your registered email address to request a single-use password reset link valid for 15 minutes.
                </p>

                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                {forgotSent && (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-[#071B35]">
                    <p className="font-bold text-[#159447]">Request Received</p>
                    <p className="mt-1 leading-relaxed">{forgotSent.message}</p>
                    {!forgotSent.smtpConfigured && (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                        Automated email delivery is not configured in this local pilot. Contact <strong>support@nagar360.in</strong> (1800-123-4567) or use the reset link issued in server logs.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="mt-3 font-bold text-blue-600 hover:underline"
                    >
                      Already have a reset token? Enter it here →
                    </button>
                  </div>
                )}

                <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#071B35]">
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="forgot-email"
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-3 pr-4 pl-10 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:ring-2 focus:ring-[#159447]/15 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#071B35] py-3 text-sm font-bold text-white hover:bg-[#0E294D] disabled:opacity-60"
                  >
                    {loading ? 'Generating reset link...' : 'Send Password Reset Link'}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="mt-4 block w-full text-center text-xs font-semibold text-blue-600 hover:underline"
                >
                  Have a reset token? Reset password directly
                </button>
              </div>
            )}

            {/* RESET PASSWORD WITH TOKEN VIEW */}
            {!registerSuccessUser && mode === 'reset' && (
              <div className="animate-nagar-dropdown">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <h2 className="mt-4 font-display text-2xl font-bold text-[#071B35]">
                  Set a New Password
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Paste your single-use reset token (or open the link directly) to choose a new password.
                </p>

                {tokenStatus === 'checking' && (
                  <p className="mt-4 text-xs font-medium text-blue-600">Validating reset link...</p>
                )}
                {tokenStatus === 'invalid' && tokenError && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {tokenError}
                  </div>
                )}
                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}
                {resetDoneMsg ? (
                  <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center text-xs">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-[#159447]" />
                    <p className="mt-2 font-bold text-[#071B35]">{resetDoneMsg}</p>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="mt-4 rounded-xl bg-[#159447] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#117a3a]"
                    >
                      Proceed to Sign In
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleResetSubmit} className="mt-5 space-y-3.5">
                    <div>
                      <label htmlFor="reset-token" className="mb-1 block text-xs font-semibold text-[#071B35]">
                        Reset Token
                      </label>
                      <input
                        id="reset-token"
                        type="text"
                        required
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                        placeholder="Paste token from reset link"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-xs text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reset-pw" className="mb-1 block text-xs font-semibold text-[#071B35]">
                        New Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="reset-pw"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-9 pl-9 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reset-confirm" className="mb-1 block text-xs font-semibold text-[#071B35]">
                        Confirm New Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="reset-confirm"
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className={`w-full rounded-xl border bg-[#F8FAFC] py-2.5 pr-9 pl-9 text-sm text-[#071B35] focus:bg-white focus:outline-none ${
                            passwordsMismatch ? 'border-red-300' : passwordsMatch ? 'border-[#159447]' : 'border-slate-200'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-xl bg-[#071B35] py-3 text-sm font-bold text-white hover:bg-[#0E294D] disabled:opacity-60"
                    >
                      {loading ? 'Updating password...' : 'Update Password'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* FIRST-RUN ADMIN SETUP (only when no admin exists yet) */}
            {!registerSuccessUser && mode === 'claim-admin' && (
              <div className="animate-nagar-dropdown">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <h2 className="mt-4 font-display text-2xl font-bold text-[#071B35]">
                  Initialize Super Administrator
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  One-time initial setup: define your administrator email and strong password (8+ characters). This screen locks automatically once claimed.
                </p>

                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleClaimAdmin} className="mt-5 space-y-3.5">
                  <div>
                    <label htmlFor="claim-name" className="mb-1 block text-xs font-semibold text-[#071B35]">
                      Administrator Name
                    </label>
                    <input
                      id="claim-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Krishna Gupta"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#071B35] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="claim-email" className="mb-1 block text-xs font-semibold text-[#071B35]">
                      Administrator Email
                    </label>
                    <input
                      id="claim-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@nagar360.in"
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#071B35] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="claim-pw" className="mb-1 block text-xs font-semibold text-[#071B35]">
                      Password (min 8 chars)
                    </label>
                    <div className="relative">
                      <input
                        id="claim-pw"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Strong password"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-9 pl-3.5 text-sm text-[#071B35] focus:border-[#071B35] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="claim-confirm" className="mb-1 block text-xs font-semibold text-[#071B35]">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <input
                        id="claim-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className={`w-full rounded-xl border bg-[#F8FAFC] py-2.5 pr-9 pl-3.5 text-sm text-[#071B35] focus:bg-white focus:outline-none ${
                          passwordsMismatch ? 'border-red-300' : passwordsMatch ? 'border-[#159447]' : 'border-slate-200'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-[#071B35] py-3 text-sm font-bold text-white hover:bg-[#0E294D] disabled:opacity-60"
                  >
                    {loading ? 'Initializing...' : 'Create Admin Account & Sign In'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Privacy Policy Modal */}
      {privacyModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPrivacyModal(false)}
          className="animate-nagar-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#071B35]/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-nagar-modal w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-[#071B35]">
                Citizen Privacy Policy
              </h3>
              <button
                type="button"
                aria-label="Close privacy policy"
                onClick={() => setPrivacyModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#263445]">
              <p>Your name, email, mobile number, ward, and street address are used exclusively for civic issue reporting, verification updates, and municipal coordination.</p>
              <p>Public Transparency views publish only anonymized ward totals, department metrics, and infrastructure progress — never private citizen records.</p>
              <p>Passwords are stored with salted scrypt hashing, and active sessions stay strictly in memory with server-verified role checks.</p>
            </div>
            <button
              type="button"
              onClick={() => setPrivacyModal(false)}
              className="mt-5 w-full rounded-xl bg-[#071B35] py-2.5 text-xs font-semibold text-white hover:bg-[#0E294D]"
            >
              Understood
            </button>
          </div>
        </div>
      )}

      {/* Terms Modal */}
      {termsModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setTermsModal(false)}
          className="animate-nagar-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#071B35]/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-nagar-modal w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-[#071B35]">
                Terms and Conditions
              </h3>
              <button
                type="button"
                aria-label="Close terms"
                onClick={() => setTermsModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#263445]">
              <p>Public registration is reserved exclusively for Patna residents creating free Citizen accounts. Admin and Field Team roles require municipal authorization.</p>
              <p>Submitted civic reports should accurately reflect real locations and conditions. Misleading submissions or unauthorized access attempts may result in account suspension.</p>
              <p>This pilot workspace operates with illustrative Patna municipal records for workflow evaluation.</p>
            </div>
            <button
              type="button"
              onClick={() => setTermsModal(false)}
              className="mt-5 w-full rounded-xl bg-[#159447] py-2.5 text-xs font-semibold text-white hover:bg-[#117a3a]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
