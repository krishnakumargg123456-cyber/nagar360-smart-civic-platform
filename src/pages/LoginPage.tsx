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
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  title: string;
  desc: string;
  buttonLabel: string;
  icon: typeof UserCheck;
  activeBorder: string;
  activeBg: string;
  iconActive: string;
  footerNotice: string;
  placeholder: string;
}[] = [
  {
    role: 'citizen',
    label: 'Citizen',
    title: 'CITIZEN',
    desc: 'Report Issues & Track Complaints',
    buttonLabel: 'Sign In as Citizen',
    icon: UserCheck,
    activeBorder: 'border-[#0B5B43] ring-2 ring-[#0B5B43]/15',
    activeBg: 'bg-[#073D2D]/[0.04]',
    iconActive: 'bg-[#073D2D] text-white',
    footerNotice: 'New to NAGAR360? Create your free Citizen account.',
    placeholder: 'you@example.com',
  },
  {
    role: 'admin',
    label: 'Admin',
    title: 'ADMIN',
    desc: 'Manage Civic Operations & Departments',
    buttonLabel: 'Sign In as Admin',
    icon: ShieldCheck,
    activeBorder: 'border-[#D9A52C] ring-2 ring-[#D9A52C]/20',
    activeBg: 'bg-[#D9A52C]/[0.07]',
    iconActive: 'bg-[#D9A52C] text-[#073D2D]',
    footerNotice: 'Admin accounts are issued by authorised platform administrators.',
    placeholder: 'admin@nagar360.in',
  },
  {
    role: 'field',
    label: 'Field Team',
    title: 'FIELD TEAM',
    desc: 'Manage Assigned Tasks & Field Updates',
    buttonLabel: 'Sign In as Field Team',
    icon: HardHat,
    activeBorder: 'border-[#2476A5] ring-2 ring-[#2476A5]/20',
    activeBg: 'bg-[#2476A5]/[0.06]',
    iconActive: 'bg-[#2476A5] text-white',
    footerNotice: 'Field Team access is provided by your department administrator.',
    placeholder: 'field.staff@nagar360.in',
  },
];

const FEATURE_HIGHLIGHTS = [
  {
    num: '01',
    title: 'Smart Civic Reporting',
    desc: 'Submit geo-tagged complaints with optional photo evidence.',
  },
  {
    num: '02',
    title: 'Transparent Tracking',
    desc: 'Follow complaint progress from submission to verified closure.',
  },
  {
    num: '03',
    title: 'Spatial Intelligence',
    desc: 'Connect civic issues, ward information and municipal operations through one platform.',
  },
];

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
    return { score: 2, label: 'Fair', barClass: 'bg-[#D9A52C]', textClass: 'text-[#9F7313]', hasMinLen, hasNumber, hasMix };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-[#2476A5]', textClass: 'text-[#2476A5]', hasMinLen, hasNumber, hasMix };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-[#0B5B43]', textClass: 'text-[#0B5B43]', hasMinLen, hasNumber, hasMix };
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
  const [selectedRole, setSelectedRole] = useState<UserRole>(preferredRole);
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

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setSelectedRole(preferredRole);
  }, [preferredRole]);

  useEffect(() => {
    if (initialResetToken) {
      setTokenInput(initialResetToken);
    }
  }, [initialResetToken]);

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

  // Automatically validate URL-supplied reset token when entering reset mode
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

  const activeRoleMeta = useMemo(
    () => ROLE_OPTIONS.find((r) => r.role === selectedRole) || ROLE_OPTIONS[0],
    [selectedRole]
  );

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
    if (next === 'login' || next === 'register' || next === 'reset') {
      onSwitchMode(next);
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
      setError(
        err instanceof Error ? err.message : 'Invalid email or password.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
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
      window.setTimeout(() => {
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
        email: email.trim() || 'admin@nagar360.in',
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
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-[#F3F6F4] px-3 py-6 text-[#173B35] sm:px-6 lg:py-10">
      {/* Subtle Civic Ambient Gradient */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 8% 12%, rgba(7,61,45,0.08) 0%, transparent 40%), radial-gradient(circle at 92% 88%, rgba(217,165,44,0.10) 0%, transparent 42%), radial-gradient(circle at 75% 15%, rgba(36,118,165,0.07) 0%, transparent 38%)',
        }}
      />

      {/* Main Two-Column Premium Container */}
      <div className="relative z-10 grid w-full max-w-[1160px] grid-cols-1 overflow-hidden rounded-[28px] border border-[#073D2D]/10 bg-white shadow-[0_28px_80px_rgba(7,61,45,0.14)] lg:grid-cols-12">
        {/* LEFT SIDE – BRANDING & PATNA AERIAL VISUAL */}
        <div className="relative flex min-h-[380px] flex-col justify-between overflow-hidden bg-[#073D2D] p-7 text-white sm:p-9 lg:col-span-5 lg:min-h-[680px] lg:p-10">
          {/* Primary Patna Aerial Photograph */}
          <img
            src={NAGAR_ASSETS.heroAerial}
            alt="Aerial photograph of Patna, Bihar"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
          />
          {/* Deep Civic Green Overlay */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(165deg, rgba(7,61,45,0.92) 0%, rgba(11,91,67,0.82) 50%, rgba(7,61,45,0.96) 100%)',
            }}
          />
          {/* Subtle Patna Heritage Architecture Texture */}
          <img
            src={NAGAR_ASSETS.heritageBuilding}
            alt="Patna heritage architecture"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute right-0 bottom-0 h-44 w-full object-cover opacity-15 mix-blend-luminosity"
          />

          <div className="relative z-10">
            {/* Top Navigation Bar inside Visual Panel */}
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                  className="text-[11px] font-semibold text-[#F4D27B] transition-opacity hover:underline"
                >
                  Transparency Portal →
                </button>
              )}
            </div>

            {/* Original NAGAR360 Emblem */}
            <div className="mt-8">
              <NagarLogo variant="dark" onClick={onBackHome} />
            </div>

            {/* Gold Accent Divider */}
            <div className="mt-6 flex items-center gap-2">
              <span className="h-0.5 w-8 rounded-full bg-[#D9A52C]" />
              <span className="text-[10.5px] font-bold tracking-[0.14em] text-[#F4D27B] uppercase">
                Patna, Bihar · Smart Civic Platform
              </span>
            </div>

            {/* Main Heading & Description */}
            <h1 className="mt-4 font-display text-2xl leading-[1.18] font-bold tracking-tight text-white sm:text-[30px]">
              {mode === 'register'
                ? 'Join a Smarter, Cleaner Patna'
                : 'Your Ward. Your Voice. Real-Time Tracking.'}
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-[#DCE8E3]">
              {mode === 'register'
                ? 'Create your free Citizen account and become part of a more connected and transparent civic ecosystem.'
                : 'Report civic issues, monitor field operations and connect with a smarter, more transparent urban governance system.'}
            </p>
          </div>

          {/* 3 Numbered Feature Highlights */}
          <div className="relative z-10 mt-8 space-y-3">
            {FEATURE_HIGHLIGHTS.map((item) => (
              <div
                key={item.num}
                className="flex items-start gap-3.5 rounded-2xl border border-white/15 bg-white/[0.08] p-3.5 backdrop-blur-sm"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D9A52C]/40 bg-[#D9A52C]/15 font-mono text-xs font-bold text-[#F4D27B]">
                  {item.num}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-[#D6E4DE]">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-white/15 pt-4 text-[11px] text-[#CBE0D7]">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#D9A52C]" />
                Patna Municipal Pilot
              </span>
              <span>Role-Verified Access</span>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE – SIGN IN / REGISTRATION / RECOVERY CARD */}
        <div className="flex flex-col justify-center bg-gradient-to-br from-white via-[#FCFDFC] to-[#F3F6F4]/70 p-6 sm:p-9 lg:col-span-7 lg:p-11">
          <div className="mx-auto w-full max-w-[510px]">
            {/* Register Success Confirmation View */}
            {registerSuccessUser && (
              <div className="rounded-3xl border border-[#0B5B43]/20 bg-[#073D2D]/[0.04] p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#073D2D] text-[#D9A52C] shadow-lg shadow-[#073D2D]/20">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-[#073D2D]">
                  Welcome, {registerSuccessUser.name}!
                </h2>
                <p className="mt-2 text-sm text-[#173B35]/80">
                  Your free Citizen account for <strong>{registerSuccessUser.ward}</strong> has been
                  created and authenticated. Opening your Citizen Dashboard...
                </p>
                <button
                  type="button"
                  onClick={() => onAuthenticated(registerSuccessUser)}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#073D2D] px-6 py-3 text-sm font-bold text-white hover:bg-[#0B5B43]"
                >
                  Open Citizen Dashboard
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* SIGN IN VIEW */}
            {!registerSuccessUser && mode === 'login' && (
              <div>
                <div>
                  <h2 className="font-display text-[28px] font-bold tracking-tight text-[#073D2D]">
                    Welcome Back
                  </h2>
                  <p className="mt-1 text-sm text-[#173B35]/70">
                    Sign in to access your NAGAR360 workspace.
                  </p>
                </div>

                {redirectNotice && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#2476A5]/25 bg-[#2476A5]/8 px-3.5 py-2.5 text-xs font-medium text-[#173B35]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2476A5]" />
                    <span>{redirectNotice}</span>
                  </div>
                )}

                {/* Three Differentiated Role Options */}
                <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {ROLE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = selectedRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        onClick={() => {
                          setSelectedRole(opt.role);
                          setError(null);
                        }}
                        className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all ${
                          active
                            ? `${opt.activeBorder} ${opt.activeBg}`
                            : 'border-[#DCE4DF] bg-white hover:border-[#0B5B43]/40'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                              active ? opt.iconActive : 'bg-[#F3F6F4] text-[#173B35]/65'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          {active && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#073D2D] text-[#D9A52C]">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="mt-2.5 text-[11px] font-extrabold tracking-[0.08em] text-[#073D2D]">
                          {opt.title}
                        </span>
                        <span className="mt-0.5 text-[10.5px] leading-snug text-[#173B35]/70">
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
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

                <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4" noValidate>
                  <div>
                    <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#173B35]">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={activeRoleMeta.placeholder}
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white py-3 pr-4 pl-10 text-sm text-[#173B35] placeholder:text-slate-400 transition-colors focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[#173B35]">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white py-3 pr-10 pl-10 text-sm text-[#173B35] placeholder:text-slate-400 transition-colors focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-3 -translate-y-1/2 text-[#173B35]/45 hover:text-[#073D2D]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <label className="flex cursor-pointer items-center gap-2 font-medium text-[#173B35]/80">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-[#BFCFC6] text-[#0B5B43] focus:ring-[#0B5B43]"
                      />
                      Remember Me
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        switchMode('forgot');
                      }}
                      className="font-semibold text-[#2476A5] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#073D2D] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#073D2D]/20 transition-all hover:bg-[#0B5B43] disabled:opacity-60"
                  >
                    {loading ? 'Verifying credentials...' : activeRoleMeta.buttonLabel}
                    {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                  </button>
                </form>

                {/* Role-specific registration information */}
                <div className="mt-6 rounded-2xl border border-[#DCE4DF] bg-[#F3F6F4] p-4 text-center text-xs text-[#173B35]">
                  <p>{activeRoleMeta.footerNotice}</p>
                  {selectedRole === 'citizen' && (
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="mt-2 inline-flex items-center gap-1 font-bold text-[#0B5B43] hover:text-[#073D2D] hover:underline"
                    >
                      Create Citizen Account
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {selectedRole === 'admin' && !adminClaimed && (
                    <button
                      type="button"
                      onClick={() => switchMode('claim-admin')}
                      className="mt-2 inline-flex items-center gap-1 font-bold text-[#0B5B43] hover:underline"
                    >
                      First-Time Administrator Setup →
                    </button>
                  )}
                </div>

                <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#173B35]/60">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0B5B43]" />
                  Protected by server-side role verification.
                </p>
              </div>
            )}

            {/* SEPARATE CITIZEN REGISTRATION VIEW */}
            {!registerSuccessUser && mode === 'register' && (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0B5B43]/20 bg-[#073D2D]/[0.05] px-3 py-1 text-[10.5px] font-bold tracking-wide text-[#0B5B43] uppercase">
                    Free Citizen Account
                  </span>
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs font-semibold text-[#2476A5] hover:underline"
                  >
                    Back to Sign In
                  </button>
                </div>

                <h2 className="mt-3 font-display text-[26px] font-bold tracking-tight text-[#073D2D]">
                  Join a Smarter, Cleaner Patna
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#173B35]/75 sm:text-[13px]">
                  Create your free Citizen account and become part of a more connected and transparent civic ecosystem.
                </p>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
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

                <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-3.5" noValidate>
                  <div>
                    <label htmlFor="reg-name" className="mb-1 block text-xs font-semibold text-[#173B35]">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                      <input
                        id="reg-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Rahul Kumar"
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white py-2.5 pr-4 pl-10 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-email" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                        <input
                          id="reg-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-xl border border-[#D4DFD8] bg-white py-2.5 pr-3 pl-10 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Mobile Number
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                        <input
                          id="reg-phone"
                          type="tel"
                          required
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98350 XXXXX"
                          className="w-full rounded-xl border border-[#D4DFD8] bg-white py-2.5 pr-3 pl-10 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-ward" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Patna Ward
                      </label>
                      <select
                        id="reg-ward"
                        value={ward}
                        onChange={(e) => setWard(e.target.value)}
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3 py-2.5 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                      >
                        {wardOptions.map((w) => (
                          <option key={w.value} value={w.value}>
                            {w.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="reg-address" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Locality / Street Address
                      </label>
                      <div className="relative">
                        <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                        <input
                          id="reg-address"
                          type="text"
                          required
                          autoComplete="street-address"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="e.g., Road No. 4, Kankarbagh"
                          className="w-full rounded-xl border border-[#D4DFD8] bg-white py-2.5 pr-3 pl-9 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reg-password" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Create password"
                          className="w-full rounded-xl border border-[#D4DFD8] bg-white py-2.5 pr-9 pl-9 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#173B35]/45 hover:text-[#073D2D]"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reg-confirm" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                        <input
                          id="reg-confirm"
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className={`w-full rounded-xl border bg-white py-2.5 pr-9 pl-9 text-sm text-[#173B35] focus:ring-2 focus:outline-none ${
                            passwordsMismatch
                              ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                              : passwordsMatch
                              ? 'border-[#0B5B43] focus:border-[#0B5B43] focus:ring-[#0B5B43]/15'
                              : 'border-[#D4DFD8] focus:border-[#0B5B43] focus:ring-[#0B5B43]/15'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#173B35]/45 hover:text-[#073D2D]"
                        >
                          {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Password Strength Meter */}
                  {password.length > 0 && (
                    <div className="rounded-xl border border-[#DCE4DF] bg-[#F3F6F4] p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#173B35]">Password Strength</span>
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
                        <span className={pwStrength.hasMinLen ? 'font-semibold text-[#0B5B43]' : 'text-slate-500'}>
                          {pwStrength.hasMinLen ? '✓' : '·'} 6+ chars
                        </span>
                        <span className={pwStrength.hasNumber ? 'font-semibold text-[#0B5B43]' : 'text-slate-500'}>
                          {pwStrength.hasNumber ? '✓' : '·'} Number
                        </span>
                        <span className={pwStrength.hasMix ? 'font-semibold text-[#0B5B43]' : 'text-slate-500'}>
                          {pwStrength.hasMix ? '✓' : '·'} Uppercase / symbol
                        </span>
                        {confirmPassword.length > 0 && (
                          <span className={passwordsMatch ? 'font-semibold text-[#0B5B43]' : 'font-semibold text-red-600'}>
                            {passwordsMatch ? '✓ Passwords match' : '✕ Passwords differ'}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Terms & Privacy Checkbox */}
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DCE4DF] bg-[#F3F6F4]/70 px-3 py-2.5 text-[11.5px] leading-snug text-[#173B35]/85">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#BFCFC6] text-[#0B5B43] focus:ring-[#0B5B43]"
                    />
                    <span>
                      I agree to the{' '}
                      <button
                        type="button"
                        onClick={() => setTermsModal(true)}
                        className="font-semibold text-[#0B5B43] underline"
                      >
                        Terms and Conditions
                      </button>{' '}
                      and acknowledge the{' '}
                      <button
                        type="button"
                        onClick={() => setPrivacyModal(true)}
                        className="font-semibold text-[#2476A5] underline"
                      >
                        Privacy Policy
                      </button>
                      . This creates a Citizen account only.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#073D2D] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#073D2D]/20 transition-all hover:bg-[#0B5B43] disabled:opacity-60"
                  >
                    {loading ? 'Creating your account...' : 'Create My Citizen Account'}
                    {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                  </button>
                </form>

                <p className="mt-5 text-center text-xs text-[#173B35]/80">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-[#0B5B43] hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            )}

            {/* FORGOT PASSWORD VIEW */}
            {!registerSuccessUser && mode === 'forgot' && (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2476A5] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#073D2D]/8 text-[#073D2D]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-[#073D2D]">
                  Reset Your Password
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#173B35]/75">
                  Enter your registered email address to request a single-use password reset link valid for 15 minutes.
                </p>

                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                {forgotSent && (
                  <div className="mt-4 rounded-2xl border border-[#0B5B43]/25 bg-[#073D2D]/[0.05] p-4 text-xs text-[#173B35]">
                    <p className="font-bold text-[#073D2D]">Request Received</p>
                    <p className="mt-1 leading-relaxed">{forgotSent.message}</p>
                    {!forgotSent.smtpConfigured && (
                      <p className="mt-2 rounded-lg border border-[#D9A52C]/40 bg-[#D9A52C]/10 p-2.5 text-[11px] text-[#5B4108]">
                        Automated email delivery is not configured in this pilot environment. For immediate recovery, contact <strong>support@nagar360.in</strong> (1800-123-4567) or open the reset link issued by your server administrator.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="mt-3 font-bold text-[#2476A5] hover:underline"
                    >
                      Already have a reset token? Enter it here →
                    </button>
                  </div>
                )}

                <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#173B35]">
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                      <input
                        id="forgot-email"
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white py-3 pr-4 pl-10 text-sm text-[#173B35] focus:border-[#0B5B43] focus:ring-2 focus:ring-[#0B5B43]/15 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#073D2D] py-3 text-sm font-bold text-white hover:bg-[#0B5B43] disabled:opacity-60"
                  >
                    {loading ? 'Generating reset link...' : 'Send Password Reset Link'}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="mt-4 block w-full text-center text-xs font-semibold text-[#2476A5] hover:underline"
                >
                  Have a reset token? Reset password directly
                </button>
              </div>
            )}

            {/* RESET PASSWORD WITH TOKEN VIEW */}
            {!registerSuccessUser && mode === 'reset' && (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2476A5] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <h2 className="mt-4 font-display text-2xl font-bold text-[#073D2D]">
                  Set a New Password
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#173B35]/75">
                  Paste your single-use reset token (or open the link directly) to choose a new password.
                </p>

                {tokenStatus === 'checking' && (
                  <p className="mt-4 text-xs font-medium text-[#2476A5]">Validating reset link...</p>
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
                  <div className="mt-5 rounded-2xl border border-[#0B5B43]/25 bg-[#073D2D]/[0.05] p-5 text-center text-xs">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-[#0B5B43]" />
                    <p className="mt-2 font-bold text-[#073D2D]">{resetDoneMsg}</p>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="mt-4 rounded-xl bg-[#073D2D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#0B5B43]"
                    >
                      Proceed to Sign In
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleResetSubmit} className="mt-5 space-y-3.5">
                    <div>
                      <label htmlFor="reset-token" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Reset Token
                      </label>
                      <input
                        id="reset-token"
                        type="text"
                        required
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                        placeholder="Paste token from reset link"
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3.5 py-2.5 font-mono text-xs text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reset-pw" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        New Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#173B35]/45" />
                        <input
                          id="reset-pw"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full rounded-xl border border-[#D4DFD8] bg-white py-2.5 pr-9 pl-9 text-sm text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#173B35]/45"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="reset-confirm" className="mb-1 block text-xs font-semibold text-[#173B35]">
                        Confirm New Password
                      </label>
                      <input
                        id="reset-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3.5 py-2.5 text-sm text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-xl bg-[#073D2D] py-3 text-sm font-bold text-white hover:bg-[#0B5B43] disabled:opacity-60"
                    >
                      {loading ? 'Updating password...' : 'Update Password'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* FIRST-RUN ADMIN SETUP (shown ONLY if no admin credentials exist yet) */}
            {!registerSuccessUser && mode === 'claim-admin' && (
              <div>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2476A5] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </button>
                <h2 className="mt-4 font-display text-2xl font-bold text-[#073D2D]">
                  Initialize Super Administrator
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#173B35]/75">
                  One-time initial setup: define your administrator email and strong password (8+ characters). This screen locks automatically once claimed.
                </p>

                {error && (
                  <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleClaimAdmin} className="mt-5 space-y-3.5">
                  <div>
                    <label htmlFor="claim-name" className="mb-1 block text-xs font-semibold text-[#173B35]">
                      Administrator Name
                    </label>
                    <input
                      id="claim-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Krishna Gupta"
                      className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3.5 py-2.5 text-sm text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="claim-email" className="mb-1 block text-xs font-semibold text-[#173B35]">
                      Administrator Email
                    </label>
                    <input
                      id="claim-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@nagar360.in"
                      className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3.5 py-2.5 text-sm text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="claim-pw" className="mb-1 block text-xs font-semibold text-[#173B35]">
                      Password (min 8 chars)
                    </label>
                    <input
                      id="claim-pw"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Strong password"
                      className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3.5 py-2.5 text-sm text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="claim-confirm" className="mb-1 block text-xs font-semibold text-[#173B35]">
                      Confirm Password
                    </label>
                    <input
                      id="claim-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-[#D4DFD8] bg-white px-3.5 py-2.5 text-sm text-[#173B35] focus:border-[#0B5B43] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-[#073D2D] py-3 text-sm font-bold text-white hover:bg-[#0B5B43] disabled:opacity-60"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#073D2D]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-[#073D2D]">
                Citizen Privacy Policy
              </h3>
              <button type="button" onClick={() => setPrivacyModal(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#173B35]/85">
              <p>Your name, email, mobile number, ward, and street address are used exclusively for civic issue reporting, verification updates, and municipal coordination.</p>
              <p>Public Transparency views publish only anonymized ward totals, department metrics, and infrastructure progress — never private citizen records.</p>
              <p>Passwords are stored with salted cryptographic hashing, and active sessions stay strictly in memory with server-verified role checks.</p>
            </div>
            <button
              type="button"
              onClick={() => setPrivacyModal(false)}
              className="mt-5 w-full rounded-xl bg-[#073D2D] py-2.5 text-xs font-semibold text-white hover:bg-[#0B5B43]"
            >
              Understood
            </button>
          </div>
        </div>
      )}

      {/* Terms Modal */}
      {termsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#073D2D]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-[#073D2D]">
                Terms and Conditions
              </h3>
              <button type="button" onClick={() => setTermsModal(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#173B35]/85">
              <p>Public registration is reserved exclusively for Patna residents creating free Citizen accounts. Admin and Field Team roles require municipal authorization.</p>
              <p>Submitted civic reports should accurately reflect real locations and conditions. Misleading submissions or unauthorized access attempts may result in account suspension.</p>
              <p>Evaluation dashboards operate with isolated sample data clearly marked as DEMO ENVIRONMENT.</p>
            </div>
            <button
              type="button"
              onClick={() => setTermsModal(false)}
              className="mt-5 w-full rounded-xl bg-[#073D2D] py-2.5 text-xs font-semibold text-white hover:bg-[#0B5B43]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
