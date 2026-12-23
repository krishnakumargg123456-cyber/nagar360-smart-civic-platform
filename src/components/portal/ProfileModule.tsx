import { Eye, EyeOff, KeyRound, Mail, MapPin, Phone, Save, Shield, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, setAuthToken } from '../../lib/api';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import type { AuthUser } from '../../types';

const CITIZEN_WARD_OPTIONS = PATNA_WARD_OPTIONS;

interface ProfileModuleProps {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
}

export function ProfileModule({ user, onUserUpdated }: ProfileModuleProps) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [address, setAddress] = useState(user.address || '');
  const [ward, setWard] = useState(user.ward || 'Ward 14');
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setName(user.name);
    setPhone(user.phone || '');
    setAddress(user.address || '');
    if (user.ward) setWard(user.ward);
  }, [user.name, user.phone, user.address, user.ward]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileMsg(null);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...(user.role === 'citizen' ? { ward } : {}),
      });
      if (res.token) setAuthToken(res.token);
      onUserUpdated(res.user);
      setProfileMsg({ type: 'ok', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setPwSaving(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg({ type: 'ok', text: 'Password changed successfully.' });
    } catch (err) {
      setPwMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to change password.',
      });
    } finally {
      setPwSaving(false);
    }
  };

  const roleLabel =
    user.role === 'admin'
      ? 'Administrator'
      : user.role === 'field'
      ? 'Field Team Member'
      : 'Citizen';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Account Details */}
      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#071B35] text-lg font-bold text-white dark:bg-[#159447]">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
              My Profile
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {roleLabel} · {user.designation}
            </p>
          </div>
        </div>

        {/* Read-only Role & Staff Metadata */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#F5F8FC] p-3 text-xs dark:bg-slate-900">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
              <Shield className="h-3.5 w-3.5 text-[#159447]" /> Assigned Role
            </p>
            <p className="mt-1 font-bold text-[#071B35] dark:text-white">{roleLabel}</p>
          </div>
          {user.staffId && (
            <div className="rounded-xl bg-[#F5F8FC] p-3 text-xs dark:bg-slate-900">
              <p className="text-[11px] font-medium text-slate-500">Staff ID</p>
              <p className="mt-1 font-mono font-bold text-[#071B35] dark:text-white">{user.staffId}</p>
            </div>
          )}
          {user.department && (
            <div className="rounded-xl bg-[#F5F8FC] p-3 text-xs dark:bg-slate-900">
              <p className="text-[11px] font-medium text-slate-500">Department</p>
              <p className="mt-1 font-bold text-[#071B35] dark:text-white">{user.department}</p>
            </div>
          )}
          {user.ward && (
            <div className="rounded-xl bg-[#F5F8FC] p-3 text-xs dark:bg-slate-900">
              <p className="text-[11px] font-medium text-slate-500">Ward</p>
              <p className="mt-1 font-bold text-[#071B35] dark:text-white">{user.ward}</p>
            </div>
          )}
        </div>

        {profileMsg && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              profileMsg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-[#159447]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-3 pl-9 text-sm focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
              Email Address (Read-only)
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                readOnly
                value={user.email}
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-2.5 pr-3 pl-9 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
              Mobile Number
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98350 XXXXX"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-3 pl-9 text-sm focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          {user.role === 'citizen' && (
            <div>
              <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
                Patna Ward
              </label>
              <select
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              >
                {CITIZEN_WARD_OPTIONS.map((w) => (
                  <option key={w.value} value={w.value}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
              Address
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Locality, Ward, Patna"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pr-3 pl-9 text-sm focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#159447] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#117a3a] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Password Update */}
      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#071B35] dark:text-white">
              Change Password
            </h2>
            <p className="text-xs text-slate-500">Keep your NAGAR360 account secure</p>
          </div>
        </div>

        {user.isDemo && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Demo preview accounts cannot modify their password. Register a personal account to test password updates.
          </div>
        )}

        {pwMsg && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              pwMsg.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-[#159447]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {pwMsg.text}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="mt-4 space-y-3.5 text-xs">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-semibold text-[#263445] dark:text-slate-200">
                Current Password
              </label>
              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#159447] hover:underline"
              >
                {showPasswords ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {showPasswords ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              disabled={user.isDemo}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm focus:border-[#159447] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
              New Password
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              disabled={user.isDemo}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm focus:border-[#159447] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#263445] dark:text-slate-200">
              Confirm New Password
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              minLength={6}
              disabled={user.isDemo}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm focus:border-[#159447] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={pwSaving || user.isDemo}
            className="w-full rounded-xl bg-[#071B35] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0E294D] disabled:opacity-50 dark:bg-[#159447]"
          >
            {pwSaving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
