import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Clock,
  CloudOff,
  Download,
  ExternalLink,
  Eye,
  HardHat,
  Headphones,
  LocateFixed,
  Mail,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RefreshCcw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { NAGAR_ASSETS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import type {
  AlertNotification,
  AttendanceRecord,
  AuthUser,
  FieldModule,
  FieldStaff,
  FieldTask,
  FieldTaskStatus,
  SupportMessage,
} from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';
import { ProfileModule } from './ProfileModule';

interface FieldDashboardProps {
  user: AuthUser;
  activeModule: FieldModule;
  staff: FieldStaff[];
  tasks: FieldTask[];
  attendanceHistory: AttendanceRecord[];
  notifications: AlertNotification[];
  searchQuery: string;
  onSelectModule: (mod: FieldModule) => void;
  onUserUpdated: (u: AuthUser) => void;
  onRefresh: () => Promise<void>;
}

const FIELD_ALLOWED_STATUSES: {
  value: FieldTaskStatus;
  label: string;
  desc: string;
  color: string;
}[] = [
  {
    value: 'Accepted',
    label: 'Accept Task',
    desc: 'Confirm assignment and head to site',
    color: 'bg-indigo-600 hover:bg-indigo-700',
  },
  {
    value: 'In Progress',
    label: 'Mark In Progress',
    desc: 'On-site work or inspection started',
    color: 'bg-blue-600 hover:bg-blue-700',
  },
  {
    value: 'Work Completed',
    label: 'Submit Completed',
    desc: 'Requires photo evidence for Admin review',
    color: 'bg-[#159447] hover:bg-[#117a3a]',
  },
  {
    value: 'Unable to Complete',
    label: 'Unable to Complete',
    desc: 'Flag blocker or access issue to dispatch',
    color: 'bg-red-600 hover:bg-red-700',
  },
];

const QUICK_REMARKS = [
  'Team reached site',
  'Clearing blockage',
  'Material deployed',
  'Traffic diversion set',
  'Awaiting spare part',
  'Area cleaned & safe',
];

const WORKFLOW_STEPS: { key: FieldTaskStatus[]; label: string }[] = [
  { key: ['Pending'], label: 'Assigned' },
  { key: ['Accepted'], label: 'Accepted' },
  { key: ['In Progress'], label: 'In Progress' },
  { key: ['Work Completed'], label: 'Submitted' },
  { key: ['Verified'], label: 'Verified' },
];

const FIELD_SOP_CARDS = [
  {
    title: 'Before & After Photos',
    desc: 'Capture clear daylight frames showing the issue before work and clean finish after completion.',
  },
  {
    title: 'Verified Device GPS',
    desc: 'Tap Capture GPS directly at the Patna site before uploading evidence so Admin verification passes quickly.',
  },
  {
    title: 'Offline Queue Sync',
    desc: 'Low signal on site? Task updates save locally and sync automatically once your connection returns.',
  },
  {
    title: 'Safety & Escalation',
    desc: 'Use "Unable to Complete" with clear remarks if roadblocks, heavy waterlogging, or spares delay work.',
  },
];

const FIELD_FAQS = [
  {
    q: 'Can I mark a civic issue as Resolved directly?',
    a: 'No. Field team members mark tasks as "Work Completed" after uploading completion photos. Final "Resolved" verification is done by an administrator.',
  },
  {
    q: 'How do I upload work evidence?',
    a: 'Open "Upload Evidence", pick your assigned task, attach Before / After / Inspection photos, capture live device GPS, and submit.',
  },
  {
    q: 'What should I do if a task is Rejected for rework?',
    a: 'Check the Supervisor Approvals tab to read the Admin note, revisit the site, fix the pending item, and resubmit fresh evidence photos.',
  },
  {
    q: 'How does daily attendance work?',
    a: 'Open "Attendance" or tap the Shift button on your Dashboard to Check In when starting duty and Check Out after your shift.',
  },
];

const QUICK_SUPPORT_PROMPTS = [
  'How do I resubmit rejected evidence?',
  'GPS capture is not working',
  'Shift check-out issue',
];

function taskStatusBadge(status: FieldTaskStatus): string {
  switch (status) {
    case 'Verified':
    case 'Work Completed':
      return 'bg-emerald-100 text-[#159447]';
    case 'In Progress':
      return 'bg-blue-100 text-blue-700';
    case 'Accepted':
      return 'bg-indigo-100 text-indigo-700';
    case 'Rejected':
    case 'Unable to Complete':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-amber-100 text-amber-800';
  }
}

function priorityBadge(priority: FieldTask['priority']): string {
  switch (priority) {
    case 'Critical':
      return 'bg-red-100 text-red-700';
    case 'High':
      return 'bg-amber-100 text-amber-800';
    case 'Medium':
      return 'bg-blue-100 text-blue-700';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

function evidenceCount(t: FieldTask): number {
  return [t.beforeImageUrl, t.afterImageUrl, t.inspectionImageUrl].filter(Boolean).length;
}

function checklistStats(t: FieldTask): { done: number; total: number; pct: number } {
  const items = t.checklist || [];
  const done = items.filter((i) => i.done).length;
  const total = items.length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

function workflowIndex(status: FieldTaskStatus): number {
  if (status === 'Verified') return 4;
  if (status === 'Work Completed') return 3;
  if (status === 'In Progress') return 2;
  if (status === 'Accepted') return 1;
  return 0;
}

export function FieldDashboard({
  user,
  activeModule,
  staff,
  tasks,
  attendanceHistory,
  notifications,
  searchQuery,
  onSelectModule,
  onUserUpdated,
  onRefresh,
}: FieldDashboardProps) {
  const myStaff = staff[0] || null;
  const [selectedTaskId, setSelectedTaskId] = useState(tasks[0]?.id || '');
  const [inspectTaskId, setInspectTaskId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; label: string } | null>(null);
  const inspectTask = useMemo(
    () => (inspectTaskId ? tasks.find((t) => t.id === inspectTaskId) || null : null),
    [inspectTaskId, tasks]
  );

  // Filters
  const [taskSearch, setTaskSearch] = useState('');
  const [taskTab, setTaskTab] = useState<'all' | 'pending' | 'active' | 'review' | 'rework' | 'verified'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'All' | FieldTask['priority']>('All');
  const [mapFilter, setMapFilter] = useState<'all' | 'open' | 'completed'>('all');
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');
  const [approvalTab, setApprovalTab] = useState<'all' | 'pending' | 'approved' | 'rework'>('all');
  const [notifFilter, setNotifFilter] = useState<'all' | 'Critical' | 'Important' | 'Info' | 'Resolved'>('all');

  // Forms
  const [statusNotes, setStatusNotes] = useState('');
  const [beforePhoto, setBeforePhoto] = useState<string | undefined>(undefined);
  const [afterPhoto, setAfterPhoto] = useState<string | undefined>(undefined);
  const [inspectionPhoto, setInspectionPhoto] = useState<string | undefined>(undefined);
  const [evidenceGps, setEvidenceGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Keep selectedTaskId valid when tasks list refreshes
  useEffect(() => {
    if (tasks.length > 0 && !tasks.some((t) => t.id === selectedTaskId)) {
      setSelectedTaskId(tasks[0].id);
    }
  }, [tasks, selectedTaskId]);

  // Clear draft evidence / GPS / notes when switching to a different task so nothing leaks across tasks
  useEffect(() => {
    setBeforePhoto(undefined);
    setAfterPhoto(undefined);
    setInspectionPhoto(undefined);
    setEvidenceGps(null);
    setGpsNotice(null);
    setStatusNotes('');
  }, [selectedTaskId]);

  // Escape key closes open modals cleanly
  useEffect(() => {
    if (!inspectTaskId && !lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightbox) setLightbox(null);
        else setInspectTaskId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectTaskId, lightbox]);

  // Offline task update queue (non-sensitive task drafts only)
  const OFFLINE_QUEUE_KEY = 'nagar360_field_offline_queue';
  type QueuedTaskUpdate = { id: string; taskId: string; payload: Record<string, unknown>; queuedAt: string };
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [offlineQueue, setOfflineQueue] = useState<QueuedTaskUpdate[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as QueuedTaskUpdate[]) : [];
    } catch {
      return [];
    }
  });
  const [syncingQueue, setSyncingQueue] = useState(false);

  const persistQueue = useCallback((next: QueuedTaskUpdate[]): boolean => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
      setOfflineQueue(next);
      return true;
    } catch {
      setToast({
        type: 'err',
        text: 'Local offline storage is full (large photos). Connect to the internet to upload directly.',
      });
      return false;
    }
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    if (offlineQueue.length === 0 || !navigator.onLine) return;
    setSyncingQueue(true);
    const remaining: QueuedTaskUpdate[] = [];
    let synced = 0;
    for (const item of offlineQueue) {
      try {
        await api.updateFieldTask(item.taskId, item.payload);
        synced += 1;
      } catch {
        remaining.push(item);
      }
    }
    persistQueue(remaining);
    setSyncingQueue(false);
    if (synced > 0) {
      await onRefresh();
      setToast({
        type: 'ok',
        text: `Synced ${synced} offline update${synced > 1 ? 's' : ''}${
          remaining.length ? ` (${remaining.length} remaining)` : ''
        }.`,
      });
    }
  }, [offlineQueue, onRefresh, persistQueue]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOfflineQueue]);

  // Help chat
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<SupportMessage[]>([
    {
      id: 'f-welcome',
      sender: 'support',
      text: 'Welcome to NAGAR360 Field Dispatch Support. How can we assist you on-site?',
      time: 'Now',
    },
  ]);

  const activeTask = tasks.find((t) => t.id === selectedTaskId) || tasks[0] || null;

  const summary = useMemo(() => {
    const total = tasks.length;
    const pending = tasks.filter((t) => t.status === 'Pending' || t.status === 'Accepted').length;
    const inProgress = tasks.filter((t) => t.status === 'In Progress').length;
    const submitted = tasks.filter((t) => t.status === 'Work Completed').length;
    const rework = tasks.filter((t) => t.status === 'Rejected').length;
    const verified = tasks.filter((t) => t.status === 'Verified').length;
    const completed = submitted + verified;
    return { total, pending, inProgress, submitted, rework, verified, completed };
  }, [tasks]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayRecord = attendanceHistory.find((r) => r.date === todayIso);
  const isCheckedIn = Boolean(todayRecord?.checkIn && !todayRecord.checkOut);
  const isShiftDone = Boolean(todayRecord?.checkIn && todayRecord.checkOut);

  const orderedSchedule = useMemo(() => {
    const statusRank: Record<FieldTaskStatus, number> = {
      Rejected: 0,
      'In Progress': 1,
      Accepted: 2,
      Pending: 3,
      'Unable to Complete': 4,
      'Work Completed': 5,
      Verified: 6,
    };
    const priorityRank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    return [...tasks].sort((a, b) => {
      const sr = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
      if (sr !== 0) return sr;
      return (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9);
    });
  }, [tasks]);

  const nextStop = orderedSchedule.find((t) => t.status !== 'Verified' && t.status !== 'Work Completed') || null;
  const reworkTasks = useMemo(() => tasks.filter((t) => t.status === 'Rejected'), [tasks]);

  const readImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (data: string | undefined) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setToast({ type: 'err', text: 'Please select a PNG, JPG, or WEBP photo.' });
      return;
    }
    if (file.size > 1_800_000) {
      setToast({ type: 'err', text: 'Photo must be smaller than 1.8 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleCaptureEvidenceGps = () => {
    if (!navigator.geolocation) {
      setEvidenceGps(null);
      setGpsNotice('Device GPS is not supported on this browser.');
      setToast({ type: 'err', text: 'Device GPS is unavailable on this browser.' });
      return;
    }
    setGpsNotice('Requesting device location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setEvidenceGps({ lat, lng });
        setGpsNotice(`Verified device GPS: ${lat}, ${lng}`);
        setToast({ type: 'ok', text: `On-site GPS captured: ${lat}, ${lng}` });
      },
      (err) => {
        setEvidenceGps(null);
        const reason =
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. No GPS tag will be recorded.'
            : 'Unable to determine device location right now.';
        setGpsNotice(reason);
        setToast({ type: 'err', text: reason });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const enqueueOrSendTaskUpdate = async (
    taskId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    if (!navigator.onLine) {
      const saved = persistQueue([
        ...offlineQueue,
        { id: `q-${Date.now()}`, taskId, payload, queuedAt: new Date().toISOString() },
      ]);
      if (saved) {
        setToast({
          type: 'ok',
          text: `Offline: update for ${taskId} saved locally and will sync when back online.`,
        });
      }
      return saved;
    }
    try {
      await api.updateFieldTask(taskId, payload);
      await onRefresh();
      setToast({ type: 'ok', text: successMsg });
      return true;
    } catch (err) {
      if (err instanceof TypeError) {
        const saved = persistQueue([
          ...offlineQueue,
          { id: `q-${Date.now()}`, taskId, payload, queuedAt: new Date().toISOString() },
        ]);
        if (saved) {
          setToast({
            type: 'ok',
            text: `Network unavailable: update for ${taskId} queued for automatic retry.`,
          });
        }
        return saved;
      }
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update task.',
      });
      return false;
    }
  };

  const handleStatusUpdate = async (status: FieldTaskStatus) => {
    if (!activeTask) return;
    if (status === 'Work Completed' && evidenceCount(activeTask) === 0) {
      setToast({
        type: 'err',
        text: 'Upload at least one evidence photo before marking Work Completed.',
      });
      return;
    }
    setSaving(true);
    setToast(null);
    const ok = await enqueueOrSendTaskUpdate(
      activeTask.id,
      { status, notes: statusNotes.trim() || undefined },
      `Task ${activeTask.id} updated to "${status}".`
    );
    if (ok) setStatusNotes('');
    setSaving(false);
  };

  const handleToggleChecklistItem = async (task: FieldTask, itemId: string) => {
    const current = task.checklist || [];
    const updated = current.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    setSaving(true);
    await enqueueOrSendTaskUpdate(task.id, { checklist: updated }, `Checklist saved for ${task.id}.`);
    setSaving(false);
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask) return;
    if (!beforePhoto && !afterPhoto && !inspectionPhoto && evidenceCount(activeTask) === 0) {
      setToast({ type: 'err', text: 'Please attach at least one evidence photo.' });
      return;
    }
    setSaving(true);
    setToast(null);
    // Match exact server.ts field contract: evidenceGpsLat & evidenceGpsLng
    const payload: Record<string, unknown> = {
      status: 'Work Completed',
      beforeImageUrl: beforePhoto,
      afterImageUrl: afterPhoto,
      inspectionImageUrl: inspectionPhoto,
      notes: statusNotes.trim() || 'Inspection & completion evidence uploaded from field.',
    };
    if (evidenceGps) {
      payload.evidenceGpsLat = evidenceGps.lat;
      payload.evidenceGpsLng = evidenceGps.lng;
    }
    const ok = await enqueueOrSendTaskUpdate(
      activeTask.id,
      payload,
      `Evidence submitted for ${activeTask.id}. Sent for Admin verification.`
    );
    if (ok) {
      setBeforePhoto(undefined);
      setAfterPhoto(undefined);
      setInspectionPhoto(undefined);
      setStatusNotes('');
    }
    setSaving(false);
  };

  const handleAttendance = async (action: 'checkin' | 'checkout') => {
    setSaving(true);
    setToast(null);
    try {
      await api.checkAttendance(action, myStaff?.id);
      await onRefresh();
      setToast({
        type: 'ok',
        text: action === 'checkin' ? 'Checked in for today’s shift.' : 'Checked out successfully.',
      });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to record attendance.',
      });
    } finally {
      setSaving(false);
    }
  };

  const sendSupportText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `fu-${Date.now()}`,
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
        { id: `fs-${Date.now()}`, sender: 'support', text: res.reply, time: res.time },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `fs-${Date.now()}`,
          sender: 'support',
          text: 'Contact your ward supervisor or helpline 1800-123-4567.',
          time: 'Now',
        },
      ]);
    }
  };

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendSupportText(chatInput);
  };

  const filteredTasks = useMemo(() => {
    const q = `${searchQuery} ${taskSearch}`.trim().toLowerCase();
    return tasks.filter((t) => {
      if (taskTab === 'pending' && t.status !== 'Pending' && t.status !== 'Accepted') return false;
      if (taskTab === 'active' && t.status !== 'In Progress') return false;
      if (taskTab === 'review' && t.status !== 'Work Completed') return false;
      if (taskTab === 'rework' && t.status !== 'Rejected') return false;
      if (taskTab === 'verified' && t.status !== 'Verified') return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${t.id} ${t.complaintId || ''} ${t.title} ${t.location} ${t.ward} ${t.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, taskSearch, taskTab, priorityFilter]);

  const mapTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (mapFilter === 'open') return t.status !== 'Verified' && t.status !== 'Work Completed';
      if (mapFilter === 'completed') return t.status === 'Verified' || t.status === 'Work Completed';
      return true;
    });
  }, [tasks, mapFilter]);

  const taskMarkers: MapMarkerItem[] = useMemo(
    () =>
      mapTasks.map((t) => ({
        id: t.id,
        lat: t.lat,
        lng: t.lng,
        title: t.title,
        subtitle: `${t.location} · ${t.dueText}`,
        badge: t.priority,
        meta: t.status,
        color:
          t.status === 'Verified' || t.status === 'Work Completed'
            ? 'green'
            : t.status === 'Rejected' || t.priority === 'Critical'
            ? 'red'
            : 'orange',
        symbol: t.status === 'Verified' ? '✓' : t.status === 'Rejected' ? '!' : String(t.priority[0]),
      })),
    [mapTasks]
  );

  const bannersAndModals = (
    <>
      <div className="mb-4 space-y-2 empty:hidden">
        {(!isOnline || offlineQueue.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <span className="flex items-center gap-2 font-semibold">
              <CloudOff className="h-4 w-4 shrink-0 text-amber-600" />
              {!isOnline
                ? `You are offline. ${offlineQueue.length} update${offlineQueue.length === 1 ? '' : 's'} queued locally.`
                : `${offlineQueue.length} queued offline update${offlineQueue.length === 1 ? '' : 's'} ready to sync.`}
            </span>
            <div className="flex items-center gap-2">
              {isOnline && offlineQueue.length > 0 && (
                <button
                  type="button"
                  disabled={syncingQueue}
                  onClick={() => void syncOfflineQueue()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#071B35] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0E294D]"
                >
                  <RefreshCcw className="h-3 w-3" />
                  {syncingQueue ? 'Syncing...' : 'Sync Now'}
                </button>
              )}
              {offlineQueue.length > 0 && (
                <button
                  type="button"
                  disabled={syncingQueue}
                  onClick={() => {
                    persistQueue([]);
                    setToast({ type: 'ok', text: 'Cleared local offline queue.' });
                  }}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
        {toast && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              toast.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-[#159447]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)} className="ml-4 underline">
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Task Inspect Modal */}
      {inspectTask && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm"
          onClick={() => setInspectTaskId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#159447]">
                  {inspectTask.id}
                  {inspectTask.complaintId ? ` · Complaint ${inspectTask.complaintId}` : ''}
                </p>
                <h3 className="font-display text-lg font-bold text-[#071B35]">{inspectTask.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {inspectTask.location} · {inspectTask.ward} · ~{inspectTask.distanceKm} km
                </p>
              </div>
              <button
                type="button"
                aria-label="Close task details"
                onClick={() => setInspectTaskId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#071B35]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${taskStatusBadge(inspectTask.status)}`}>
                  {inspectTask.status}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${priorityBadge(inspectTask.priority)}`}>
                  {inspectTask.priority} Priority
                </span>
                <span className="text-slate-500 tabular-nums">Due: {inspectTask.dueText}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAFC] p-3">
                <div>
                  <span className="text-slate-500">Assigned Date</span>
                  <strong className="mt-0.5 block tabular-nums text-[#071B35]">{inspectTask.assignedDate}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Site GPS</span>
                  <strong className="mt-0.5 block font-mono text-[11px] text-[#071B35]">
                    {inspectTask.lat.toFixed(4)}, {inspectTask.lng.toFixed(4)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Evidence GPS</span>
                  <strong className="mt-0.5 block font-mono text-[11px] text-[#071B35]">
                    {inspectTask.evidenceGpsLat && inspectTask.evidenceGpsLng
                      ? `${inspectTask.evidenceGpsLat.toFixed(4)}, ${inspectTask.evidenceGpsLng.toFixed(4)}`
                      : 'Not captured yet'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Checklist</span>
                  <strong className="mt-0.5 block tabular-nums text-[#071B35]">
                    {checklistStats(inspectTask).done}/{checklistStats(inspectTask).total} done
                  </strong>
                </div>
              </div>

              {inspectTask.notes && (
                <div className="rounded-xl border border-slate-100 bg-white p-3">
                  <p className="font-semibold text-[#071B35]">Field Notes</p>
                  <p className="mt-1 text-slate-600">{inspectTask.notes}</p>
                </div>
              )}

              {inspectTask.adminReviewNote && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <p className="font-semibold">Supervisor Review Note</p>
                  <p className="mt-1">{inspectTask.adminReviewNote}</p>
                </div>
              )}

              {evidenceCount(inspectTask) > 0 && (
                <div>
                  <p className="mb-2 font-semibold text-[#071B35]">Submitted Evidence Photos</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { label: 'Before', src: inspectTask.beforeImageUrl },
                      { label: 'After', src: inspectTask.afterImageUrl },
                      { label: 'Inspection', src: inspectTask.inspectionImageUrl },
                    ]
                      .filter((item) => Boolean(item.src))
                      .map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setLightbox({ src: item.src!, label: `${inspectTask.id} — ${item.label}` })}
                          className="group relative overflow-hidden rounded-xl border border-slate-200"
                        >
                          <img src={item.src} alt={item.label} className="h-24 w-full object-cover" />
                          <span className="absolute inset-x-0 bottom-0 bg-[#071B35]/75 px-2 py-1 text-[10px] font-semibold text-white">
                            {item.label}
                          </span>
                          <span className="absolute top-1.5 right-1.5 rounded-md bg-white/90 p-1 text-[#071B35] opacity-0 transition-opacity group-hover:opacity-100">
                            <ZoomIn className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${inspectTask.lat},${inspectTask.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-[#071B35] hover:border-[#159447]"
                >
                  <Navigation className="h-3.5 w-3.5" /> Navigate
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTaskId(inspectTask.id);
                    setInspectTaskId(null);
                    onSelectModule('update-status');
                  }}
                  className="flex-1 rounded-xl bg-[#071B35] px-4 py-2 font-semibold text-white hover:bg-[#0E294D]"
                >
                  Update Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTaskId(inspectTask.id);
                    setInspectTaskId(null);
                    onSelectModule('upload-evidence');
                  }}
                  className="flex-1 rounded-xl bg-[#159447] px-4 py-2 font-semibold text-white hover:bg-[#117a3a]"
                >
                  Upload Evidence
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Close image preview"
              onClick={() => setLightbox(null)}
              className="absolute -top-10 right-0 inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" /> Close
            </button>
            <img src={lightbox.src} alt={lightbox.label} className="max-h-[80vh] w-full rounded-2xl object-contain bg-black" />
            <p className="mt-2 text-center text-xs font-semibold text-white/90">{lightbox.label}</p>
          </div>
        </div>
      )}
    </>
  );

  if (activeModule === 'profile') {
    return (
      <div>
        {bannersAndModals}
        <ProfileModule user={user} onUserUpdated={onUserUpdated} />
      </div>
    );
  }

  if (activeModule === 'dashboard') {
    return (
      <div className="space-y-5">
        {bannersAndModals}

        {/* Field Shift Hero Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-[#071B35] p-5 text-white sm:p-6">
          <img
            src={NAGAR_ASSETS.bridgeMobility}
            alt="Patna field corridor"
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071B35] via-[#071B35]/90 to-[#071B35]/65" />
          <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#4ADE80]">
                  <HardHat className="h-4 w-4" /> Field Operations
                </span>
                <span className="text-slate-400">·</span>
                <span className="font-medium text-slate-200">
                  {isCheckedIn
                    ? `On Duty since ${todayRecord?.checkIn}`
                    : isShiftDone
                    ? `Shift completed (${todayRecord?.checkOut})`
                    : 'Not checked in yet'}
                </span>
              </div>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-[26px]">
                {user.name}
              </h1>
              <p className="mt-1 text-xs text-slate-300">
                {myStaff
                  ? `${myStaff.code} · ${myStaff.department} · ${myStaff.ward}`
                  : user.designation}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleAttendance(isCheckedIn ? 'checkout' : 'checkin')}
                className="rounded-xl bg-[#159447] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#117a3a] disabled:opacity-60"
              >
                {isCheckedIn ? 'Check Out Shift' : 'Check In Shift'}
              </button>
              <button
                type="button"
                onClick={() => onSelectModule('upload-evidence')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/25"
              >
                <Camera className="h-3.5 w-3.5" /> Upload Evidence
              </button>
              <button
                type="button"
                onClick={() => onSelectModule('task-map')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <MapIcon className="h-3.5 w-3.5" /> Open Map
              </button>
            </div>
          </div>
        </div>

        {/* Rework Attention Banner */}
        {reworkTasks.length > 0 && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="text-xs font-bold text-red-800">
                  {reworkTasks.length} Task{reworkTasks.length > 1 ? 's' : ''} Returned for Rework
                </p>
                <p className="mt-0.5 text-[11px] text-red-700">
                  Supervisor requested updates on {reworkTasks.map((t) => t.id).join(', ')}. Review notes and resubmit photo evidence.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectModule('approvals')}
              className="shrink-0 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              Review Feedback
            </button>
          </div>
        )}

        {/* Live KPI Row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard
            title="Assigned Tasks"
            value={summary.total}
            subtitle="Active in your queue"
            icon={ClipboardList}
            tone="blue"
            onClick={() => onSelectModule('my-tasks')}
          />
          <KpiCard
            title="Pending / New"
            value={summary.pending}
            subtitle={`${summary.rework} rework`}
            icon={Clock}
            tone="orange"
            onClick={() => onSelectModule('my-tasks')}
          />
          <KpiCard
            title="In Progress"
            value={summary.inProgress}
            subtitle="On-site execution"
            icon={HardHat}
            tone="purple"
            onClick={() => onSelectModule('update-status')}
          />
          <KpiCard
            title="Submitted / Verified"
            value={summary.completed}
            subtitle={`${summary.verified} verified`}
            icon={CheckCircle2}
            tone="green"
            onClick={() => onSelectModule('approvals')}
          />
        </div>

        {/* Next Priority Stop + Active Queue */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 xl:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#071B35]">Next Priority Stop</h2>
              {nextStop && (
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${priorityBadge(nextStop.priority)}`}>
                  {nextStop.priority}
                </span>
              )}
            </div>
            {nextStop ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#F8FAFC] p-4">
                  <p className="font-mono text-[11px] font-semibold text-[#159447]">
                    {nextStop.id} · {nextStop.ward} · ~{nextStop.distanceKm} km
                  </p>
                  <p className="mt-1 text-base font-bold text-[#071B35]">{nextStop.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{nextStop.location}</p>
                  <p className="mt-2 font-mono text-[11px] text-slate-500">
                    GPS: {nextStop.lat.toFixed(4)}, {nextStop.lng.toFixed(4)} · Due: {nextStop.dueText}
                  </p>
                  {nextStop.adminReviewNote && (
                    <p className="mt-2 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                      Admin Note: {nextStop.adminReviewNote}
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${nextStop.lat},${nextStop.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-[#071B35] hover:border-[#159447]"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Navigate
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTaskId(nextStop.id);
                      onSelectModule('update-status');
                    }}
                    className="rounded-xl bg-[#159447] py-2.5 text-xs font-semibold text-white hover:bg-[#117a3a]"
                  >
                    Start / Update
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500">
                All assigned stops are submitted or verified. Great work today!
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 xl:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#071B35]">
                Active Work Queue
                <span className="ml-2 text-xs font-medium text-slate-400 tabular-nums">
                  ({tasks.length})
                </span>
              </h2>
              <button
                type="button"
                onClick={() => onSelectModule('my-tasks')}
                className="text-xs font-semibold text-[#159447] hover:underline"
              >
                View All →
              </button>
            </div>
            {tasks.length === 0 ? (
              <p className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500">
                No tasks currently assigned to you.
              </p>
            ) : (
              <div className="space-y-2.5">
                {orderedSchedule.slice(0, 4).map((t) => {
                  const chk = checklistStats(t);
                  const photos = evidenceCount(t);
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10.5px] font-semibold text-[#159447]">{t.id}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${taskStatusBadge(t.status)}`}>
                            {t.status}
                          </span>
                          <span className="text-[10.5px] text-slate-500 tabular-nums">
                            {chk.total > 0 ? `${chk.done}/${chk.total} checks` : 'No checklist'} · {photos} photo{photos === 1 ? '' : 's'}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-bold text-[#071B35]">{t.title}</p>
                        <p className="text-xs text-slate-500">
                          {t.location} · Due {t.dueText}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInspectTaskId(t.id)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#071B35] hover:bg-slate-50"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTaskId(t.id);
                            onSelectModule('update-status');
                          }}
                          className="rounded-xl bg-[#071B35] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E294D]"
                        >
                          Update
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Quick Field Tools */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Daily Schedule', desc: `${orderedSchedule.length} ordered stops`, mod: 'schedule' as FieldModule, icon: CalendarDays, tone: 'bg-blue-50 text-blue-600' },
            { label: 'Task Map & Nav', desc: 'Open site locations', mod: 'task-map' as FieldModule, icon: MapIcon, tone: 'bg-emerald-50 text-[#159447]' },
            { label: 'Checklist', desc: 'Safety & cleanup steps', mod: 'checklist' as FieldModule, icon: CheckSquare, tone: 'bg-purple-50 text-purple-600' },
            { label: 'Attendance Log', desc: `${attendanceHistory.length} shift records`, mod: 'attendance' as FieldModule, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.mod}
                type="button"
                onClick={() => onSelectModule(tool.mod)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E8EDF4] bg-white p-4 text-left transition-colors hover:border-[#159447]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tool.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#071B35]">{tool.label}</p>
                    <p className="truncate text-[11px] text-slate-500">{tool.desc}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activeModule === 'my-tasks') {
    const tabs: { id: typeof taskTab; label: string; count: number }[] = [
      { id: 'all', label: 'All', count: summary.total },
      { id: 'pending', label: 'Pending', count: summary.pending },
      { id: 'active', label: 'In Progress', count: summary.inProgress },
      { id: 'review', label: 'In Review', count: summary.submitted },
      { id: 'rework', label: 'Rework', count: summary.rework },
      { id: 'verified', label: 'Verified', count: summary.verified },
    ];

    return (
      <div className="space-y-4">
        {bannersAndModals}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35]">My Assigned Tasks</h1>
              <p className="text-xs text-slate-500">
                Only work orders assigned to your field ID are listed here
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Search ID, title, ward..."
                  className="w-52 rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-8 pr-3 text-xs focus:border-[#159447] focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'All' | FieldTask['priority'])}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#071B35]"
              >
                <option value="All">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1 rounded-xl bg-[#F5F8FC] p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTaskTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  taskTab === t.id
                    ? 'bg-[#159447] text-white'
                    : 'text-slate-600 hover:text-[#071B35]'
                }`}
              >
                {t.label} <span className="ml-1 opacity-75 tabular-nums">{t.count}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredTasks.map((t) => {
              const chk = checklistStats(t);
              const photos = evidenceCount(t);
              return (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#159447]">
                        {t.id}
                        {t.complaintId ? ` · ${t.complaintId}` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityBadge(t.priority)}`}>
                          {t.priority}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${taskStatusBadge(t.status)}`}>
                          {t.status}
                        </span>
                      </div>
                    </div>
                    <h2 className="mt-2 text-sm font-bold text-[#071B35]">{t.title}</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      {t.location} · {t.ward} · ~{t.distanceKm} km
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      GPS: {t.lat.toFixed(4)}, {t.lng.toFixed(4)} · Due: {t.dueText}
                    </p>

                    {chk.total > 0 && (
                      <div className="mt-3">
                        <div className="mb-1 flex justify-between text-[11px] text-slate-600">
                          <span>Checklist Progress</span>
                          <span className="font-semibold tabular-nums">{chk.done}/{chk.total}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-[#159447]" style={{ width: `${chk.pct}%` }} />
                        </div>
                      </div>
                    )}

                    <p className="mt-2 text-[11px] text-slate-500">
                      Evidence attached: <strong className="text-[#071B35] tabular-nums">{photos}/3</strong>
                    </p>

                    {t.adminReviewNote && (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                        <strong>Admin Note:</strong> {t.adminReviewNote}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectTaskId(t.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2 text-[11px] font-semibold text-[#071B35] hover:border-[#159447]"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(t.id);
                        onSelectModule('update-status');
                      }}
                      className="rounded-xl bg-[#071B35] py-2 text-[11px] font-semibold text-white hover:bg-[#0E294D]"
                    >
                      Status
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(t.id);
                        onSelectModule('upload-evidence');
                      }}
                      className="rounded-xl bg-[#159447] py-2 text-[11px] font-semibold text-white hover:bg-[#117a3a]"
                    >
                      Evidence
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredTasks.length === 0 && (
              <div className="col-span-full rounded-xl bg-[#F5F8FC] p-10 text-center text-xs text-slate-500">
                <p>No tasks match your current filters.</p>
                {(taskTab !== 'all' || priorityFilter !== 'All' || taskSearch.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTaskTab('all');
                      setPriorityFilter('All');
                      setTaskSearch('');
                    }}
                    className="mt-3 rounded-lg bg-[#159447] px-3.5 py-1.5 font-semibold text-white hover:bg-[#117a3a]"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'schedule') {
    const totalDist = orderedSchedule.reduce((sum, t) => sum + (t.distanceKm || 0), 0);
    const urgentCount = orderedSchedule.filter((t) => t.priority === 'Critical' || t.priority === 'High').length;
    return (
      <div className="space-y-4">
        {bannersAndModals}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard title="Total Stops" value={orderedSchedule.length} icon={CalendarDays} tone="blue" />
          <KpiCard title="Critical / High" value={urgentCount} icon={AlertTriangle} tone="red" />
          <KpiCard title="Est. Distance" value={`${totalDist.toFixed(1)} km`} icon={Navigation} tone="teal" />
          <KpiCard title="Completed" value={summary.completed} icon={CheckCircle2} tone="green" />
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <CalendarDays className="h-5 w-5 text-[#159447]" />
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35]">Daily Task Schedule</h1>
              <p className="text-xs text-slate-500">
                Stops prioritized by rework status, active progress, and urgency across Patna wards
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {orderedSchedule.map((t, idx) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#071B35] text-xs font-bold text-white tabular-nums">
                    {idx + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[#159447]">{t.id}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${priorityBadge(t.priority)}`}>
                        {t.priority}
                      </span>
                      <span className="text-[11px] text-slate-500">Due: {t.dueText}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-[#071B35]">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {t.location} ({t.ward}) · ~{t.distanceKm} km away
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${taskStatusBadge(t.status)}`}>
                    {t.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectTaskId(t.id)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#071B35] hover:border-[#159447]"
                  >
                    Details
                  </button>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#159447] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#117a3a]"
                  >
                    <ExternalLink className="h-3 w-3" /> Navigate
                  </a>
                </div>
              </div>
            ))}
            {orderedSchedule.length === 0 && (
              <p className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500">
                No tasks scheduled today.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'task-map') {
    return (
      <div className="space-y-4">
        {bannersAndModals}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-lg font-bold text-[#071B35]">Task Map & Navigation</h1>
                <p className="text-xs text-slate-500">
                  Tap any marker or stop card to focus and launch turn-by-turn directions
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'all', label: 'All' },
                  { id: 'open', label: 'Open' },
                  { id: 'completed', label: 'Done' },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMapFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      mapFilter === f.id ? 'bg-[#159447] text-white' : 'bg-[#F5F8FC] text-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMapStyle(mapStyle === 'streets' ? 'satellite' : 'streets')}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#071B35]"
                >
                  {mapStyle === 'streets' ? 'Satellite' : 'Street'}
                </button>
              </div>
            </div>
            <PatnaMap
              center={activeTask ? [activeTask.lat, activeTask.lng] : [25.6093, 85.1376]}
              zoom={14}
              markers={taskMarkers}
              styleMode={mapStyle}
              heightClass="h-[460px]"
              onMarkerClick={(m) => setSelectedTaskId(m.id)}
            />
            <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] font-medium text-slate-600">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-600" />Critical / Rework</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />Open Stop</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#159447]" />Submitted / Verified</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-4 xl:col-span-4">
            <h2 className="mb-3 font-display text-sm font-bold text-[#071B35]">
              Assigned Locations
              <span className="ml-2 text-xs font-medium text-slate-400 tabular-nums">({mapTasks.length})</span>
            </h2>
            <div className="custom-scrollbar max-h-[470px] space-y-2.5 overflow-y-auto pr-1">
              {mapTasks.map((t) => {
                const isActive = activeTask?.id === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTaskId(t.id)}
                    className={`cursor-pointer rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-[#159447] bg-emerald-50/60'
                        : 'border-slate-100 bg-[#F8FAFC] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-[#159447]">{t.id}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${taskStatusBadge(t.status)}`}>
                        {t.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#071B35]">{t.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t.ward} · ~{t.distanceKm} km
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#159447] py-1.5 text-[11px] font-semibold text-white"
                      >
                        <Navigation className="h-3 w-3" /> Directions
                      </a>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTaskId(t.id);
                          onSelectModule('update-status');
                        }}
                        className="flex-1 rounded-lg bg-[#071B35] py-1.5 text-[11px] font-semibold text-white"
                      >
                        Update
                      </button>
                    </div>
                  </div>
                );
              })}
              {mapTasks.length === 0 && (
                <p className="py-10 text-center text-xs text-slate-500">No tasks in this map view.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'update-status') {
    const activeStep = activeTask ? workflowIndex(activeTask.status) : 0;
    const photos = activeTask ? evidenceCount(activeTask) : 0;
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {bannersAndModals}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 sm:p-6">
          <h1 className="font-display text-lg font-bold text-[#071B35]">Update Work Status</h1>
          <p className="mt-1 text-xs text-slate-500">
            Keep dispatch and citizens updated. Final &ldquo;Resolved&rdquo; verification is performed by an Administrator.
          </p>

          <div className="mt-4 space-y-4 text-xs">
            <div>
              <label className="mb-1.5 block font-semibold text-[#071B35]">Select Assigned Task</label>
              <select
                value={activeTask?.id || ''}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-3 text-sm font-semibold text-[#071B35] focus:border-[#159447] focus:outline-none"
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} — {t.title} ({t.status})
                  </option>
                ))}
              </select>
            </div>

            {activeTask && (
              <>
                {/* 5-step Workflow Rail */}
                {activeTask.status === 'Rejected' || activeTask.status === 'Unable to Complete' ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <div>
                      <p className="font-bold">
                        {activeTask.status === 'Rejected'
                          ? 'Returned for Rework by Admin Supervisor'
                          : 'Flagged as Unable to Complete'}
                      </p>
                      <p className="mt-0.5">
                        {activeTask.adminReviewNote || activeTask.notes || 'Update remarks and attach updated photo evidence to resubmit.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F5F8FC] p-4">
                    <div className="grid grid-cols-5 gap-1">
                      {WORKFLOW_STEPS.map((step, i) => {
                        const done = i <= activeStep;
                        return (
                          <div key={step.label} className="flex flex-col items-center text-center">
                            <div
                              className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                                done ? 'bg-[#159447] text-white' : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              {i + 1}
                            </div>
                            <span className={`mt-1 text-[10px] font-semibold ${done ? 'text-[#071B35]' : 'text-slate-400'}`}>
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#071B35] text-sm">{activeTask.title}</p>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${taskStatusBadge(activeTask.status)}`}>
                      {activeTask.status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    {activeTask.location} · {activeTask.ward} · Evidence attached: <strong>{photos}/3</strong>
                  </p>
                  {activeTask.adminReviewNote && (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                      <strong>Admin Note:</strong> {activeTask.adminReviewNote}
                    </p>
                  )}
                </div>

                {photos === 0 && activeTask.status !== 'Verified' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                    <span className="font-medium">
                      Attach at least one photo before marking this task <strong>Work Completed</strong>.
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectModule('upload-evidence')}
                      className="rounded-lg bg-[#071B35] px-3 py-1.5 text-[11px] font-semibold text-white"
                    >
                      Upload Evidence
                    </button>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block font-semibold text-[#071B35]">Field Remarks / Progress Notes</label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {QUICK_REMARKS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() =>
                          setStatusNotes((prev) => (prev ? `${prev}; ${chip}` : chip))
                        }
                        className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#159447] hover:text-[#159447]"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={statusNotes}
                    onChange={(e) => setStatusNotes(e.target.value)}
                    placeholder="Add progress note, site conditions, materials used, or blockers..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {FIELD_ALLOWED_STATUSES.map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      disabled={saving || activeTask.status === 'Verified'}
                      onClick={() => handleStatusUpdate(st.value)}
                      className={`rounded-2xl px-4 py-3.5 text-left text-white transition-colors disabled:opacity-50 ${st.color}`}
                    >
                      <p className="text-sm font-bold">{st.label}</p>
                      <p className="mt-0.5 text-[11px] opacity-85">{st.desc}</p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'upload-evidence') {
    const existingSlots = activeTask
      ? [
          { label: 'Before Photo', existing: activeTask.beforeImageUrl, preview: beforePhoto, setter: setBeforePhoto },
          { label: 'After Photo', existing: activeTask.afterImageUrl, preview: afterPhoto, setter: setAfterPhoto },
          { label: 'Inspection Photo', existing: activeTask.inspectionImageUrl, preview: inspectionPhoto, setter: setInspectionPhoto },
        ]
      : [];

    const chk = activeTask ? checklistStats(activeTask) : null;

    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {bannersAndModals}
        <form onSubmit={handleUploadEvidence} className="rounded-2xl border border-[#E8EDF4] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <Camera className="h-5 w-5 text-[#159447]" />
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35]">Upload Work Evidence</h1>
              <p className="text-xs text-slate-500">
                Attach Before, After, and Inspection photos with live device GPS for Admin verification
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-[#071B35]">Select Task</label>
                <select
                  value={activeTask?.id || ''}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm font-semibold text-[#071B35] focus:border-[#159447] focus:outline-none"
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} — {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#071B35]">On-Site Device GPS</label>
                <button
                  type="button"
                  onClick={handleCaptureEvidenceGps}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#159447] bg-emerald-50 py-2.5 font-semibold text-[#159447] hover:bg-emerald-100"
                >
                  <LocateFixed className="h-4 w-4" /> Capture GPS
                </button>
              </div>
            </div>

            {gpsNotice && (
              <div className="flex items-center justify-between rounded-xl bg-[#F5F8FC] px-3 py-2 text-[11px] font-medium text-slate-700">
                <span className="font-mono">{gpsNotice}</span>
                {evidenceGps && (
                  <button
                    type="button"
                    onClick={() => {
                      setEvidenceGps(null);
                      setGpsNotice(null);
                    }}
                    className="text-red-600 underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}

            {chk && chk.total > 0 && chk.done < chk.total && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
                <span>
                  Checklist: <strong>{chk.done}/{chk.total}</strong> completed. Finish pending safety checks if applicable.
                </span>
                <button
                  type="button"
                  onClick={() => onSelectModule('checklist')}
                  className="font-semibold underline"
                >
                  Open Checklist
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {existingSlots.map((slot) => {
                const shown = slot.preview || slot.existing;
                return (
                  <div
                    key={slot.label}
                    className="flex flex-col rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-3 text-center hover:border-[#159447]"
                  >
                    <label className="flex flex-1 cursor-pointer flex-col items-center justify-center">
                      {shown ? (
                        <div className="relative w-full">
                          <img src={shown} alt={slot.label} className="h-28 w-full rounded-lg object-cover" />
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-[#071B35]/80 px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
                            {slot.preview ? 'New photo' : 'On record'}
                          </span>
                        </div>
                      ) : (
                        <div className="py-5">
                          <Upload className="mx-auto h-6 w-6 text-[#159447]" />
                          <span className="mt-1.5 block font-bold text-[#071B35]">{slot.label}</span>
                          <span className="text-[10px] text-slate-500">PNG / JPG / WEBP ≤ 1.8 MB</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => readImageFile(e, slot.setter)}
                        className="hidden"
                      />
                    </label>
                    {slot.preview && (
                      <button
                        type="button"
                        onClick={() => slot.setter(undefined)}
                        className="mt-2 inline-flex items-center justify-center gap-1 rounded-lg bg-white py-1 text-[10.5px] font-semibold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" /> Remove new
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#071B35]">Completion Summary</label>
              <textarea
                rows={3}
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                placeholder="Describe completed work, materials used, and site status..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving || !activeTask}
              className="w-full rounded-2xl bg-[#159447] py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#117a3a] disabled:opacity-60"
            >
              {saving ? 'Uploading Evidence...' : 'Submit Evidence & Mark Work Completed'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (activeModule === 'checklist') {
    const checklist = activeTask?.checklist || [];
    const stats = activeTask ? checklistStats(activeTask) : { done: 0, total: 0, pct: 0 };
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {bannersAndModals}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <CheckSquare className="h-5 w-5 text-[#159447]" />
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35]">Work Completion Checklist</h1>
              <p className="text-xs text-slate-500">
                Verify each site safety and cleanup step before submitting work for Admin approval
              </p>
            </div>
          </div>

          <select
            value={activeTask?.id || ''}
            onChange={(e) => setSelectedTaskId(e.target.value)}
            className="mb-4 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm font-semibold text-[#071B35] focus:border-[#159447] focus:outline-none"
          >
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} — {t.title}
              </option>
            ))}
          </select>

          {activeTask ? (
            checklist.length > 0 ? (
              <div className="space-y-3">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Checklist Progress</span>
                    <span className="text-[#159447] tabular-nums">
                      {stats.done} / {stats.total} done ({stats.pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-[#159447] transition-all" style={{ width: `${stats.pct}%` }} />
                  </div>
                </div>

                <div className="space-y-2.5">
                  {checklist.map((item) => (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-xs font-semibold transition-colors ${
                        item.done
                          ? 'border-emerald-200 bg-emerald-50/60 text-slate-500'
                          : 'border-slate-200 bg-[#F8FAFC] text-[#071B35] hover:border-[#159447]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        disabled={saving}
                        onChange={() => void handleToggleChecklistItem(activeTask, item.id)}
                        className="h-5 w-5 rounded border-slate-300 text-[#159447] focus:ring-[#159447]"
                      />
                      <span className={item.done ? 'line-through' : ''}>{item.label}</span>
                    </label>
                  ))}
                </div>

                {stats.pct === 100 && (
                  <button
                    type="button"
                    onClick={() => onSelectModule('upload-evidence')}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#159447] py-3 text-xs font-bold text-white hover:bg-[#117a3a]"
                  >
                    <Camera className="h-4 w-4" /> Checklist Complete — Upload Evidence Photos
                  </button>
                )}
              </div>
            ) : (
              <p className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500">
                No checklist steps are configured for this task.
              </p>
            )
          ) : (
            <p className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500">
              No assigned tasks available.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (activeModule === 'approvals') {
    const approvalTasks = tasks.filter(
      (t) => ['Work Completed', 'Verified', 'Rejected'].includes(t.status) || Boolean(t.supervisorStatus)
    );
    const filteredApprovals = approvalTasks.filter((t) => {
      if (approvalTab === 'pending') return t.status === 'Work Completed';
      if (approvalTab === 'approved') return t.status === 'Verified';
      if (approvalTab === 'rework') return t.status === 'Rejected';
      return true;
    });

    return (
      <div className="space-y-4">
        {bannersAndModals}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard title="Pending Review" value={summary.submitted} icon={Clock} tone="orange" onClick={() => setApprovalTab('pending')} />
          <KpiCard title="Approved & Verified" value={summary.verified} icon={CheckCircle2} tone="green" onClick={() => setApprovalTab('approved')} />
          <KpiCard title="Rejected / Rework" value={summary.rework} icon={RotateCcw} tone="red" onClick={() => setApprovalTab('rework')} />
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#159447]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#071B35]">Supervisor Approval Status</h1>
                <p className="text-xs text-slate-500">
                  Review Admin verification outcomes and submitted photo evidence
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 rounded-xl bg-[#F5F8FC] p-1">
              {([
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'approved', label: 'Approved' },
                { id: 'rework', label: 'Rework' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setApprovalTab(tab.id)}
                  className={`rounded-lg px-3 py-1 text-[11px] font-semibold ${
                    approvalTab === tab.id ? 'bg-[#159447] text-white' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredApprovals.map((t) => {
              const photos = [
                { label: 'Before', src: t.beforeImageUrl },
                { label: 'After', src: t.afterImageUrl },
                { label: 'Inspection', src: t.inspectionImageUrl },
              ].filter((p) => Boolean(p.src));

              return (
                <div key={t.id} className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10.5px] font-semibold text-[#159447]">
                        {t.id} · {t.ward}
                      </p>
                      <p className="text-sm font-bold text-[#071B35]">{t.title}</p>
                      {t.evidenceGpsLat && t.evidenceGpsLng && (
                        <p className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                          Evidence GPS: {t.evidenceGpsLat.toFixed(4)}, {t.evidenceGpsLng.toFixed(4)}
                        </p>
                      )}
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${taskStatusBadge(t.status)}`}>
                      {t.status === 'Verified'
                        ? 'Approved & Verified'
                        : t.status === 'Rejected'
                        ? 'Rejected — Rework Needed'
                        : 'Pending Admin Review'}
                    </span>
                  </div>

                  {photos.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {photos.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => setLightbox({ src: p.src!, label: `${t.id} — ${p.label}` })}
                          className="group relative h-16 w-20 overflow-hidden rounded-lg border border-slate-200"
                        >
                          <img src={p.src} alt={p.label} className="h-full w-full object-cover" />
                          <span className="absolute inset-x-0 bottom-0 bg-[#071B35]/75 text-[9px] font-semibold text-white">
                            {p.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {t.adminReviewNote && (
                    <p className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] text-slate-700">
                      <strong>Supervisor Note:</strong> {t.adminReviewNote}
                    </p>
                  )}

                  {t.status === 'Rejected' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTaskId(t.id);
                        onSelectModule('upload-evidence');
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-[11px] font-semibold text-white hover:bg-red-700"
                    >
                      <Camera className="h-3.5 w-3.5" /> Fix & Resubmit Evidence
                    </button>
                  )}
                </div>
              );
            })}
            {filteredApprovals.length === 0 && (
              <p className="rounded-xl bg-[#F5F8FC] p-10 text-center text-xs text-slate-500">
                No tasks found in this approval view.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'attendance') {
    const presentCount = attendanceHistory.filter((r) => r.status === 'Present').length;
    const leaveCount = attendanceHistory.filter((r) => r.status === 'On Leave').length;
    const absentCount = attendanceHistory.filter((r) => r.status === 'Absent').length;
    return (
      <div className="space-y-5">
        {bannersAndModals}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard title="Recorded Days" value={attendanceHistory.length} icon={CalendarDays} tone="blue" />
          <KpiCard title="Present" value={presentCount} icon={CheckCircle2} tone="green" />
          <KpiCard title="On Leave" value={leaveCount} icon={Clock} tone="orange" />
          <KpiCard title="Absent" value={absentCount} icon={AlertTriangle} tone="red" />
        </div>

        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35]">Today&rsquo;s Shift Attendance</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                {todayIso} ·{' '}
                {isCheckedIn
                  ? `Checked in at ${todayRecord?.checkIn}`
                  : isShiftDone
                  ? `Completed (${todayRecord?.checkIn} – ${todayRecord?.checkOut})`
                  : 'Not checked in yet'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {attendanceHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `my-shift-attendance-${todayIso}.csv`,
                      ['Date', 'Check In', 'Check Out', 'Status'],
                      attendanceHistory.map((r) => [r.date, r.checkIn || '', r.checkOut || '', r.status])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-[#071B35] hover:border-[#159447]"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              )}
              <button
                type="button"
                disabled={saving || isCheckedIn}
                onClick={() => handleAttendance('checkin')}
                className="rounded-xl bg-[#159447] px-6 py-3 text-sm font-bold text-white hover:bg-[#117a3a] disabled:opacity-50"
              >
                {isShiftDone ? 'Re-check In' : 'Check In'}
              </button>
              <button
                type="button"
                disabled={saving || !isCheckedIn}
                onClick={() => handleAttendance('checkout')}
                className="rounded-xl bg-[#071B35] px-6 py-3 text-sm font-bold text-white hover:bg-[#0E294D] disabled:opacity-50"
              >
                Check Out
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                  <th className="py-2.5 font-semibold">Date</th>
                  <th className="py-2.5 font-semibold">Check In</th>
                  <th className="py-2.5 font-semibold">Check Out</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceHistory.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 font-mono font-semibold tabular-nums text-[#071B35]">{r.date}</td>
                    <td className="py-3 tabular-nums text-slate-700">{r.checkIn || '—'}</td>
                    <td className="py-3 tabular-nums text-slate-700">{r.checkOut || '—'}</td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                          r.status === 'Present'
                            ? 'bg-emerald-100 text-[#159447]'
                            : r.status === 'On Leave'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {attendanceHistory.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No attendance records logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'notifications') {
    const filteredNotifs = notifications.filter((n) =>
      notifFilter === 'all' ? true : n.severity === notifFilter
    );
    return (
      <div className="space-y-4">
        {bannersAndModals}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-5 w-5 text-[#159447]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#071B35]">Field Team Notifications</h1>
                <p className="text-xs text-slate-500">Dispatch alerts, verification decisions, and ward advisories</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 rounded-xl bg-[#F5F8FC] p-1">
              {(['all', 'Critical', 'Important', 'Info', 'Resolved'] as const).map((f) => {
                const count =
                  f === 'all'
                    ? notifications.length
                    : notifications.filter((n) => n.severity === f).length;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setNotifFilter(f)}
                    className={`rounded-lg px-3 py-1 text-[11px] font-semibold capitalize ${
                      notifFilter === f ? 'bg-[#159447] text-white' : 'text-slate-600'
                    }`}
                  >
                    {f} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            {filteredNotifs.map((n) => {
              const idMatch = n.title.match(/(TSK-[A-Z0-9-]+|NGR-\d{4}-\d+)/i);
              const linkedTask = idMatch
                ? tasks.find(
                    (t) =>
                      t.id.toLowerCase() === idMatch[1].toLowerCase() ||
                      (t.complaintId && t.complaintId.toLowerCase() === idMatch[1].toLowerCase())
                  )
                : undefined;
              return (
                <div key={n.id} className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#071B35]">{n.title}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          n.severity === 'Critical'
                            ? 'bg-red-100 text-red-700'
                            : n.severity === 'Important'
                            ? 'bg-amber-100 text-amber-800'
                            : n.severity === 'Resolved'
                            ? 'bg-emerald-100 text-[#159447]'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {n.severity}
                      </span>
                    </div>
                    <span className="text-[10.5px] tabular-nums text-slate-400">
                      {n.ward} · {n.timeLabel}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">{n.message}</p>
                    {linkedTask && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTaskId(linkedTask.id);
                          setInspectTaskId(linkedTask.id);
                        }}
                        className="shrink-0 rounded-lg bg-[#071B35] px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-[#159447]"
                      >
                        Open {linkedTask.id} →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredNotifs.length === 0 && (
              <p className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500">
                No dispatch alerts in this category.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Field Help & Support
  return (
    <div className="space-y-5">
      {bannersAndModals}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {FIELD_SOP_CARDS.map((card, i) => (
          <div key={card.title} className="rounded-2xl border border-[#E8EDF4] bg-white p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#F5F8FC] font-mono text-[11px] font-bold text-[#071B35]">
                0{i + 1}
              </span>
              <BookOpen className="h-4 w-4 text-[#159447]" />
            </div>
            <h2 className="font-display text-sm font-bold text-[#071B35]">{card.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{card.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#E8EDF4] bg-white p-5 lg:col-span-6">
          <div className="flex items-center gap-2.5">
            <Headphones className="h-5 w-5 text-[#159447]" />
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35]">Field Team Help &amp; Support</h1>
              <p className="text-xs text-slate-500">Quick field guides and Patna control room contacts</p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
            {FIELD_FAQS.map((f, i) => (
              <div key={f.q} className="p-3 text-xs">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between text-left font-semibold text-[#071B35]"
                >
                  <span>{f.q}</span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      openFaq === i ? 'rotate-90 text-[#159447]' : 'text-slate-400'
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <p className="mt-1.5 leading-relaxed text-slate-500">{f.a}</p>
                )}
              </div>
            ))}
          </div>
          <div className="relative overflow-hidden rounded-xl bg-[#071B35] p-4 text-white">
            <img
              src={NAGAR_ASSETS.heritageBuilding}
              alt="Patna Control Room"
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="relative z-10 space-y-1.5 text-xs">
              <p className="font-display text-sm font-bold">Dispatch Control Room</p>
              <p className="flex items-center gap-2 text-white/90"><Phone className="h-3.5 w-3.5 text-[#4ADE80]" /> 1800-123-4567 (24×7 Field Line)</p>
              <p className="flex items-center gap-2 text-white/90"><Mail className="h-3.5 w-3.5 text-sky-300" /> dispatch@nagar360.in</p>
              <p className="flex items-center gap-2 text-white/90"><MapPin className="h-3.5 w-3.5 text-amber-300" /> Patna Municipal Corporation</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-5 py-3.5 text-xs font-bold text-[#071B35]">
            <span className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[#159447]" /> Dispatch Support Chat
            </span>
            <span className="text-[11px] font-semibold text-[#159447]">Ready</span>
          </div>
          <div className="custom-scrollbar max-h-[300px] flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-xl px-3.5 py-2 ${
                    m.sender === 'user' ? 'bg-[#159447] text-white' : 'bg-[#F5F8FC] text-[#071B35]'
                  }`}
                >
                  <p>{m.text}</p>
                  <span className="mt-0.5 block text-[9.5px] opacity-70">{m.time}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 bg-[#F8FAFC] px-3 pt-2.5 pb-1">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SUPPORT_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendSupportText(q)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-medium text-slate-600 hover:border-[#159447] hover:text-[#159447]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
          <form onSubmit={handleChatSend} className="flex gap-2 bg-[#F8FAFC] p-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message dispatch..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#071B35] focus:border-[#159447] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#159447] text-white hover:bg-[#117a3a]"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
