import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronRight,
  Download,
  Globe2,
  Headphones,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { NAGAR_ASSETS } from '../../lib/assets';
import { downloadJson, downloadTextFile } from '../../lib/export';
import type { ActivityLog, CitySettings, DashboardModule, SupportMessage } from '../../types';

interface SettingsHelpModuleProps {
  settings: CitySettings;
  activityLogs: ActivityLog[];
  onSettingsUpdated: (next: CitySettings) => void;
  focusSection?: 'settings' | 'help';
  onSelectModule?: (module: DashboardModule) => void;
}

const ADMIN_RUNBOOKS = [
  {
    title: 'Issue Triage & Dispatch',
    steps: 'Open Civic Issues, inspect GPS & photo evidence, set priority, assign a department and field staff member.',
  },
  {
    title: 'SLA Escalation & Reopens',
    steps: 'Monitor overdue tickets in SLA & Escalations. Approve or decline citizen reopen requests with clear notes.',
  },
  {
    title: 'Work Verification Gate',
    steps: 'Review before/after photos and GPS tags in Work Verification before marking any ticket Resolved.',
  },
  {
    title: 'Public Transparency Notice',
    steps: 'Publish city-wide advisories or toggle public transparency visibility inside Public Transparency settings.',
  },
];

const FAQS = [
  {
    q: 'How do I verify completed field work?',
    a: 'Open Work Verification from the Assets & Field group, zoom the before/after photos, check the completion checklist and GPS tag, then click Approve or return with a rejection reason.',
  },
  {
    q: 'How do I add or disable staff accounts?',
    a: 'Go to User Management under Governance. Admins can create Citizen, Field Team, or Admin accounts, reset passwords, and disable accounts inline.',
  },
  {
    q: 'How do SLA escalations work?',
    a: 'Tickets approaching or exceeding their target hours appear in SLA & Escalations. You can reassign staff, escalate to a 12-hour deadline, or extend to 48 hours.',
  },
  {
    q: 'Can I export backups without exposing credentials?',
    a: 'Yes. The Backups & Logs tab downloads a safe JSON snapshot from the backend that automatically excludes password hashes.',
  },
  {
    q: 'How do I change the Admin console theme?',
    a: 'Under Platform Settings → Display & Map, switch Appearance between Light and Dark mode, then save to persist city-wide configuration.',
  },
  {
    q: 'Where do I broadcast city-wide advisories?',
    a: 'Open Alerts & Notifications, pick a quick advisory template or write a custom message, choose audience and ward, and publish.',
  },
];

export function SettingsHelpModule({
  settings,
  activityLogs,
  onSettingsUpdated,
  focusSection = 'settings',
  onSelectModule,
}: SettingsHelpModuleProps) {
  const [draft, setDraft] = useState<CitySettings>(settings);
  const [tab, setTab] = useState<'General' | 'Display & Map' | 'Governance' | 'Backups & Logs'>('General');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [savedToast, setSavedToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<SupportMessage[]>([
    {
      id: 'm1',
      sender: 'support',
      text: 'Hello Admin! Need help with triage workflows, backups, or portal settings?',
      time: 'Now',
    },
  ]);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    setSavedToast(null);
    try {
      const res = await api.saveSettings(draft);
      onSettingsUpdated(res.settings);
      setSavedToast({ kind: 'ok', text: 'Platform configuration saved successfully.' });
    } catch (err) {
      onSettingsUpdated(draft);
      setSavedToast({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to persist settings right now.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSafeBackup = async () => {
    setBackingUp(true);
    try {
      const backup = await api.adminDownloadBackup();
      downloadJson('nagar360-admin-backup.json', backup);
      setSavedToast({ kind: 'ok', text: 'Safe JSON backup downloaded (password hashes excluded).' });
    } catch {
      downloadJson('nagar360-settings-backup.json', {
        settings: draft,
        activityLogs: activityLogs.slice(0, 50),
      });
      setSavedToast({ kind: 'ok', text: 'Configuration & recent logs backup downloaded.' });
    } finally {
      setBackingUp(false);
    }
  };

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        sender: 'user',
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setChatInput('');
    try {
      const res = await api.sendSupportChat(text);
      setMessages((prev) => [
        ...prev,
        { id: `s-${Date.now()}`, sender: 'support', text: res.reply, time: res.time },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          sender: 'support',
          text: 'Please review the Admin Runbooks or call the control room desk on 1800-123-4567.',
          time: 'Now',
        },
      ]);
    }
  };

  if (focusSection === 'help') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#159447] dark:bg-emerald-950/50 dark:text-emerald-300">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                Admin Support & Operations Guide
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standard operating runbooks, admin FAQs, control room contacts, and live help
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                'NAGAR360-Admin-Operations-Manual.txt',
                [
                  'NAGAR360 – Admin Operations Manual',
                  '1. Issue Triage: Review new reports in Civic Issues, verify GPS, assign department & staff.',
                  '2. SLA Control: Monitor overdue and expiring tickets in SLA & Escalations.',
                  '3. Work Verification: Inspect before/after photos and checklist before resolving.',
                  '4. Governance: Manage users, departments, audit logs, and public transparency notices.',
                  '5. Backups: Export safe JSON snapshots inside Platform Settings -> Backups & Logs.',
                ].join('\n')
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B35] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0E294D] dark:bg-[#159447] dark:hover:bg-[#117a3a]"
          >
            <Download className="h-3.5 w-3.5" /> Download Admin Manual
          </button>
        </div>

        {/* Runbooks */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {ADMIN_RUNBOOKS.map((rb, idx) => (
            <div
              key={rb.title}
              className="rounded-2xl border border-[#E8EDF4] bg-white p-4 dark:border-slate-800 dark:bg-[#0D213B]"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#F5F8FC] font-mono text-[11px] font-bold text-[#071B35] dark:bg-slate-800 dark:text-emerald-300">
                  0{idx + 1}
                </span>
                <BookOpen className="h-4 w-4 text-[#159447]" />
              </div>
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">{rb.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{rb.steps}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* FAQ Accordion */}
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 xl:col-span-7 dark:border-slate-800 dark:bg-[#0D213B]">
            <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {FAQS.map((f, i) => (
                <div key={f.q} className="p-3.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="flex w-full items-center justify-between gap-3 text-left font-semibold text-[#071B35] dark:text-white"
                  >
                    <span>{f.q}</span>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        openFaq === i ? 'rotate-90 text-[#159447]' : 'text-slate-400'
                      }`}
                    />
                  </button>
                  {openFaq === i && (
                    <p className="mt-2 leading-relaxed text-slate-500 dark:text-slate-300">{f.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Support Chat + Contact */}
          <div className="flex flex-col gap-4 xl:col-span-5">
            <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white dark:border-slate-800 dark:bg-[#0D213B]">
              <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-4 py-3 text-xs font-bold text-[#071B35] dark:border-slate-800 dark:bg-slate-800/70 dark:text-white">
                <span className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-[#159447]" /> Operations Help Desk
                </span>
                <span className="text-[11px] font-semibold text-[#159447]">Ready</span>
              </div>
              <div className="custom-scrollbar max-h-[240px] flex-1 space-y-2.5 overflow-y-auto bg-white p-4 text-xs dark:bg-[#0D213B]">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 ${
                        m.sender === 'user'
                          ? 'bg-[#159447] text-white'
                          : 'bg-[#F5F8FC] text-[#071B35] dark:bg-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <p>{m.text}</p>
                      <span className="mt-0.5 block text-[10px] opacity-70">{m.time}</span>
                    </div>
                  </div>
                ))}
              </div>
              <form
                onSubmit={handleChatSend}
                className="flex gap-2 border-t border-slate-100 bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about SLA, backups, verification..."
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#071B35] focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  aria-label="Send support message"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#159447] text-white transition-colors hover:bg-[#117a3a]"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-[#071B35] p-4 text-white">
              <img
                src={NAGAR_ASSETS.heritageBuilding}
                alt="Patna Municipal Corporation"
                className="absolute inset-0 h-full w-full object-cover opacity-30"
              />
              <div className="relative z-10 space-y-2 text-xs">
                <p className="font-display text-sm font-bold">Patna Command Support Desk</p>
                <p className="flex items-center gap-2 text-white/90">
                  <Phone className="h-3.5 w-3.5 text-emerald-300" /> 1800-123-4567 (9 AM – 9 PM)
                </p>
                <p className="flex items-center gap-2 text-white/90">
                  <Mail className="h-3.5 w-3.5 text-sky-300" /> support@nagar360.in
                </p>
                <p className="flex items-center gap-2 text-white/90">
                  <MapPin className="h-3.5 w-3.5 text-amber-300" /> Patna Municipal Corporation, Bihar
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dedicated Admin Platform Settings workspace
  const governanceLinks: { label: string; desc: string; module: DashboardModule; icon: typeof Users }[] = [
    { label: 'User Management', desc: 'Create staff, reset passwords, disable accounts', module: 'users', icon: Users },
    { label: 'Departments', desc: 'Heads, active caseload, and resolution rates', module: 'departments', icon: Building2 },
    { label: 'Public Transparency', desc: 'Control public notice and dashboard visibility', module: 'transparency-admin', icon: Globe2 },
    { label: 'Audit & Security Logs', desc: 'Review login history and system actions', module: 'audit', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F8FC] text-[#071B35] dark:bg-slate-800 dark:text-emerald-300">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
              Admin Platform Settings
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              City configuration, GIS display preferences, governance shortcuts, and safe data backups
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-xl bg-[#159447] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#117a3a] disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {savedToast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            savedToast.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#159447] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
          }`}
        >
          <span>{savedToast.text}</span>
          <button type="button" onClick={() => setSavedToast(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-4 dark:border-slate-800">
          {(['General', 'Display & Map', 'Governance', 'Backups & Logs'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tab === t
                  ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                  : 'bg-[#F5F8FC] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'General' && (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="mb-1.5 block font-bold text-[#071B35] dark:text-white">City Name</label>
              <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">Displayed across headers, reports, and GIS maps</p>
              <input
                type="text"
                value={draft.cityName}
                onChange={(e) => setDraft({ ...draft, cityName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="mb-1.5 block font-bold text-[#071B35] dark:text-white">State / Region</label>
              <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">Primary administrative state jurisdiction</p>
              <input
                type="text"
                value={draft.stateName}
                onChange={(e) => setDraft({ ...draft, stateName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="mb-1.5 block font-bold text-[#071B35] dark:text-white">Language & Region</label>
              <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">Default portal interface language</p>
              <select
                value={draft.language}
                onChange={(e) => setDraft({ ...draft, language: e.target.value as 'English' | 'Hindi' })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
              </select>
            </div>

            <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="mb-1.5 block font-bold text-[#071B35] dark:text-white">Data Refresh Interval</label>
              <p className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">Preferred cadence for command telemetry</p>
              <select
                value={draft.refreshRate}
                onChange={(e) => setDraft({ ...draft, refreshRate: e.target.value as CitySettings['refreshRate'] })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option>Real-time</option>
                <option>30 sec</option>
                <option>1 min</option>
                <option>5 min</option>
              </select>
            </div>
          </div>
        )}

        {tab === 'Display & Map' && (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="mb-1.5 block font-bold text-[#071B35] dark:text-white">Admin Console Appearance</label>
              <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">Preview Light or Dark mode immediately</p>
              <div className="flex gap-2">
                {(['light', 'dark'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      const updated = { ...draft, theme: mode };
                      setDraft(updated);
                      onSettingsUpdated(updated);
                    }}
                    className={`flex-1 rounded-xl border px-4 py-2.5 text-xs font-semibold capitalize transition-colors ${
                      draft.theme === mode
                        ? 'border-[#159447] bg-[#159447] text-white'
                        : 'border-slate-200 bg-white text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {mode} Mode
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <label className="mb-1.5 block font-bold text-[#071B35] dark:text-white">Default GIS Basemap</label>
              <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">Initial tile style for command maps</p>
              <div className="flex gap-2">
                {([
                  { id: 'streets', label: 'Street Map' },
                  { id: 'satellite', label: 'Satellite Imagery' },
                ] as const).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, mapStyle: m.id })}
                    className={`flex-1 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
                      draft.mapStyle === m.id
                        ? 'border-[#071B35] bg-[#071B35] text-white dark:border-[#159447] dark:bg-[#159447]'
                        : 'border-slate-200 bg-white text-[#071B35] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'Governance' && (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {governanceLinks.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.module}
                  type="button"
                  onClick={() => onSelectModule?.(item.module)}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-left transition-colors hover:border-[#159447] hover:bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#071B35] dark:bg-slate-900 dark:text-emerald-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#071B35] dark:text-white">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              );
            })}
          </div>
        )}

        {tab === 'Backups & Logs' && (
          <div className="mt-5 space-y-4 text-xs">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={backingUp}
                onClick={handleSafeBackup}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 font-semibold text-[#071B35] transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <Download className="h-4 w-4 text-blue-600" />
                {backingUp ? 'Preparing Backup...' : 'Download Safe JSON Backup'}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'nagar360-activity-log.txt',
                    activityLogs.map((a) => `[${a.createdAt}] ${a.actor}: ${a.action} (${a.detail})`).join('\n')
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 font-semibold text-[#071B35] transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <Download className="h-4 w-4 text-[#159447]" /> Export Activity Log (.txt)
              </button>
            </div>

            <div>
              <p className="mb-2 font-bold text-[#071B35] dark:text-white">
                Recent System Activity
                <span className="ml-2 text-[11px] font-medium text-slate-400 tabular-nums">
                  (showing {Math.min(12, activityLogs.length)} of {activityLogs.length})
                </span>
              </p>
              <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100 bg-[#F8FAFC] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {activityLogs.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">No system logs recorded yet.</p>
                ) : (
                  activityLogs.slice(0, 12).map((l) => (
                    <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#071B35] dark:text-white">{l.action}</p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {l.actor} · {l.detail}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                        {l.timeLabel}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
