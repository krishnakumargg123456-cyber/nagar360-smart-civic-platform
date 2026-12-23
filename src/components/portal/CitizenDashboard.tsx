import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Download,
  Droplets,
  Eye,
  FilePlus2,
  Filter,
  Headphones,
  Hourglass,
  Info,
  Lamp,
  LocateFixed,
  Mail,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  RotateCcw,
  Route,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { NAGAR_ASSETS, PATNA_LOCATIONS } from '../../lib/assets';
import { downloadCsv } from '../../lib/export';
import { PATNA_WARD_OPTIONS } from '../../lib/patnaWards';
import { PublicTransparencyPage } from '../../pages/PublicTransparencyPage';
import type {
  AlertNotification,
  AuthUser,
  CitizenModule,
  Complaint,
  ComplaintCategory,
  PublicIssuePin,
  SupportMessage,
  WardBoundary,
} from '../../types';
import { KpiCard } from '../KpiCard';
import { PatnaMap, type MapMarkerItem } from '../PatnaMap';
import { CityAssistantPanel } from './CityAssistantPanel';
import { ProfileModule } from './ProfileModule';

interface CitizenDashboardProps {
  user: AuthUser;
  activeModule: CitizenModule;
  complaints: Complaint[];
  publicIssues: PublicIssuePin[];
  notifications: AlertNotification[];
  wards: WardBoundary[];
  selectedCity: string;
  searchQuery: string;
  onSelectModule: (mod: CitizenModule) => void;
  onUserUpdated: (u: AuthUser) => void;
  onRefresh: () => Promise<void>;
}

const CITIZEN_CATEGORIES: {
  value: ComplaintCategory;
  label: string;
  hint: string;
  sla: string;
  icon: typeof Route;
  accent: string;
}[] = [
  {
    value: 'Waterlogging',
    label: 'Waterlogging',
    hint: 'Flooded roads & low spots',
    sla: '6h Critical SLA',
    icon: Droplets,
    accent: 'text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:border-blue-900',
  },
  {
    value: 'Road Damage',
    label: 'Road Damage',
    hint: 'Potholes, cracks, broken curb',
    sla: '24h High SLA',
    icon: Route,
    accent: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-900',
  },
  {
    value: 'Drainage Problems',
    label: 'Drainage',
    hint: 'Blocked drains & open slabs',
    sla: '24h High SLA',
    icon: AlertTriangle,
    accent: 'text-indigo-600 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/40 dark:border-indigo-900',
  },
  {
    value: 'Garbage Overflow',
    label: 'Garbage',
    hint: 'Missed pickup or dumping',
    sla: '24–48h SLA',
    icon: Trash2,
    accent: 'text-[#159447] bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900',
  },
  {
    value: 'Streetlight Failure',
    label: 'Streetlight',
    hint: 'Dark stretches & faulty poles',
    sla: '24–48h SLA',
    icon: Lamp,
    accent: 'text-yellow-600 bg-yellow-50 border-yellow-200 dark:bg-yellow-950/40 dark:border-yellow-900',
  },
  {
    value: 'Public Infrastructure',
    label: 'Infrastructure',
    hint: 'Parks, benches, public assets',
    sla: '48h SLA',
    icon: Wrench,
    accent: 'text-slate-700 bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200',
  },
  {
    value: 'Other Issues',
    label: 'Other Issue',
    hint: 'Any other civic concern',
    sla: '48h SLA',
    icon: MessageSquare,
    accent: 'text-purple-600 bg-purple-50 border-purple-200 dark:bg-purple-950/40 dark:border-purple-900',
  },
];

const WARD_OPTIONS = PATNA_WARD_OPTIONS;

const TRACK_STEPS = [
  { label: 'Submitted', sub: 'Logged in system' },
  { label: 'Under Review', sub: 'Admin check' },
  { label: 'Assigned', sub: 'Dept & crew' },
  { label: 'In Progress', sub: 'Field action' },
  { label: 'Resolved', sub: 'Verified fix' },
] as const;

const RATING_LABELS: Record<number, string> = {
  1: 'Very Poor',
  2: 'Poor',
  3: 'Satisfactory',
  4: 'Good',
  5: 'Excellent',
};

const QUICK_FEEDBACK_TAGS = [
  'Fast response',
  'Properly cleaned',
  'Good communication',
  'Needs better quality',
  'Took longer than expected',
];

const QUICK_REOPEN_REASONS = [
  'Issue returned after rain',
  'Only partially fixed',
  'Garbage/debris not cleared',
  'Site is still unsafe',
];

const CITIZEN_FAQS = [
  {
    q: 'How do I report a civic issue with photo and GPS?',
    a: 'Open "Report an Issue", select a category card, describe the problem, optionally attach a photo (PNG/JPG/WEBP under 1.8 MB), tap "Capture GPS" for your device location, and submit to receive a unique Complaint ID.',
  },
  {
    q: 'How do SLA deadlines and automatic priorities work?',
    a: 'NAGAR360 assigns priority and an SLA resolution target based on issue type and keywords (for example, waterlogging near main roads is prioritized faster). You can see the target deadline inside "Track Complaint".',
  },
  {
    q: 'What if a complaint is marked Resolved but the problem is still there?',
    a: 'Open "History & Reopening", locate the Resolved complaint, enter a short reason (or tap a quick chip), and submit a reopening request. An administrator reviews every request directly.',
  },
  {
    q: 'Can I download a receipt or copy of my complaints?',
    a: 'Yes. Open "Track Complaint" to print or save a PDF receipt for any report, or go to "My Complaints" and click "Export CSV" to download all your submissions.',
  },
  {
    q: 'Are my phone number, email, and address shown publicly?',
    a: 'No. Your personal contact details are strictly visible only to you and authorized municipal administrators. The Public GIS Map and Transparency Portal show anonymized civic issue locations and ward summaries only.',
  },
  {
    q: 'Where can I check overall Patna ward progress?',
    a: 'Open "Transparency Portal" inside your menu to view ward-wise resolution counts, waste efficiency, ongoing public projects, and recently completed civic works.',
  },
];

function getCategoryMeta(cat: ComplaintCategory) {
  return CITIZEN_CATEGORIES.find((c) => c.value === cat) || CITIZEN_CATEGORIES[6];
}

function getStepIndex(status: Complaint['status']): number {
  if (status === 'Submitted') return 0;
  if (status === 'Under Review') return 1;
  if (status === 'Assigned') return 2;
  if (status === 'In Progress' || status === 'Work Completed') return 3;
  if (status === 'Resolved') return 4;
  return 0;
}

function getStatusBadge(status: Complaint['status']) {
  if (status === 'Resolved') {
    return { text: 'Resolved', cls: 'bg-emerald-100 text-[#159447] dark:bg-emerald-950/50 dark:text-emerald-300' };
  }
  if (status === 'Work Completed') {
    return { text: 'Verifying Fix', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' };
  }
  if (status === 'In Progress' || status === 'Assigned') {
    return { text: status, cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300' };
  }
  if (status === 'Rejected') {
    return { text: 'Rejected', cls: 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300' };
  }
  return { text: status, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' };
}

function getSlaSummary(c: Complaint): { text: string; urgent: boolean } | null {
  if (c.status === 'Resolved' || c.status === 'Rejected') return null;
  if (!c.slaDeadline) return c.slaHours ? { text: `${c.slaHours}h SLA`, urgent: false } : null;
  const hrs = Math.round((new Date(c.slaDeadline).getTime() - Date.now()) / (1000 * 60 * 60));
  if (hrs < 0) return { text: `Overdue ${Math.abs(hrs)}h`, urgent: true };
  if (hrs <= 6) return { text: `${hrs}h left`, urgent: true };
  return { text: `${hrs}h left`, urgent: false };
}

export function CitizenDashboard({
  user,
  activeModule,
  complaints,
  publicIssues,
  notifications,
  wards,
  selectedCity,
  searchQuery,
  onSelectModule,
  onUserUpdated,
  onRefresh,
}: CitizenDashboardProps) {
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Report Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Waterlogging');
  const [description, setDescription] = useState('');
  const [wardNumber, setWardNumber] = useState(() => {
    const m = user.ward?.match(/\d+/);
    return m ? Number(m[0]) : 14;
  });
  const [address, setAddress] = useState(user.address || '');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(() => {
    const m = user.ward?.match(/\d+/);
    const num = m ? Number(m[0]) : 14;
    const match = WARD_OPTIONS.find((w) => w.number === num) || WARD_OPTIONS.find((w) => w.number === 14) || WARD_OPTIONS[0];
    return { lat: match.lat, lng: match.lng };
  });
  const [gpsStatus, setGpsStatus] = useState<'default' | 'device' | 'pinned' | 'denied'>('default');
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // My Complaints filters
  const [statusTab, setStatusTab] = useState<'all' | 'pending' | 'active' | 'resolved'>('all');
  const [catFilter, setCatFilter] = useState<'All' | ComplaintCategory>('All');

  // Tracking / Details state
  const [trackQuery, setTrackQuery] = useState(complaints[0]?.id || '');
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(
    complaints[0] || null
  );
  const [duplicateAlert, setDuplicateAlert] = useState<string | null>(null);

  // Reopen state
  const [reopenFilter, setReopenFilter] = useState<'all' | 'resolved' | 'pending-reopen'>('all');
  const [reopenReasons, setReopenReasons] = useState<Record<string, string>>({});
  const [reopenBusyId, setReopenBusyId] = useState<string | null>(null);

  // Public map filters
  const [mapSearch, setMapSearch] = useState('');
  const [mapStyle, setMapStyle] = useState<'streets' | 'satellite'>('streets');
  const [mapCategory, setMapCategory] = useState<'All' | ComplaintCategory>('All');
  const [mapActiveOnly, setMapActiveOnly] = useState(false);
  const [mapFocus, setMapFocus] = useState<[number, number] | null>(null);

  // Notifications filter
  const [notifFilter, setNotifFilter] = useState<'All' | 'Critical' | 'Important' | 'Info' | 'Resolved'>('All');

  // Feedback state
  const [feedbackRatings, setFeedbackRatings] = useState<Record<string, number>>({});
  const [feedbackNotes, setFeedbackNotes] = useState<Record<string, string>>({});
  const [feedbackBusyId, setFeedbackBusyId] = useState<string | null>(null);

  // Help & Support state
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<SupportMessage[]>([
    {
      id: 'c-welcome',
      sender: 'support',
      text: `Hello ${user.name.split(' ')[0]}! Ask anything about filing a complaint, checking your SLA timeline, printing receipts, or reopening a resolved report.`,
      time: 'Now',
    },
  ]);

  // Derived metrics
  const totalMine = complaints.length;
  const pendingMine = complaints.filter((c) => ['Submitted', 'Under Review'].includes(c.status)).length;
  const inProgressMine = complaints.filter((c) =>
    ['Assigned', 'In Progress', 'Work Completed'].includes(c.status)
  ).length;
  const resolvedMine = complaints.filter((c) => c.status === 'Resolved').length;
  const resolutionRate = totalMine > 0 ? Math.round((resolvedMine / totalMine) * 100) : 0;

  const citizenWardNumber = (() => {
    const m = user.ward?.match(/\d+/);
    return m ? Number(m[0]) : 14;
  })();
  const myWardInfo = wards.find((w) => w.wardNumber === citizenWardNumber) || wards[0] || null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setToast({ type: 'err', text: 'Please upload a PNG, JPG, or WEBP image.' });
      return;
    }
    if (file.size > 1_800_000) {
      setToast({ type: 'err', text: 'Photo must be smaller than 1.8 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      setToast({ type: 'ok', text: `Complaint ID: ${id}` });
    }
  };

  const handleWardSelectChange = (nextWardNum: number) => {
    setWardNumber(nextWardNum);
    if (gpsStatus !== 'device') {
      const wardMeta = WARD_OPTIONS.find((w) => w.number === nextWardNum);
      if (wardMeta) {
        setCoords({ lat: wardMeta.lat, lng: wardMeta.lng });
        setGpsStatus('default');
      }
    }
  };

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      setToast({
        type: 'err',
        text: 'Device geolocation is unavailable. Please enter your exact Patna landmark below.',
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setCoords({ lat, lng });
        setGpsStatus('device');
        setToast({ type: 'ok', text: `Device GPS captured: ${lat}, ${lng}` });
      },
      () => {
        setGpsStatus('denied');
        setToast({
          type: 'err',
          text: 'Location permission denied. Using ward center — please include a clear landmark.',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setToast({ type: 'err', text: 'Please provide both a complaint title and description.' });
      return;
    }
    setSubmitting(true);
    setToast(null);
    setDuplicateAlert(null);
    try {
      const res = await api.createComplaint({
        title: title.trim(),
        category,
        description: description.trim(),
        wardNumber,
        address: address.trim() || `Ward ${wardNumber}, Patna`,
        locationName: address.trim() || `Ward ${wardNumber}, Patna`,
        lat: coords.lat,
        lng: coords.lng,
        imageUrl: photoPreview,
      });
      await onRefresh();
      setTitle('');
      setDescription('');
      setPhotoPreview(undefined);
      setTrackQuery(res.complaint.id);
      setSelectedComplaint(res.complaint);
      if (res.duplicateWarning) setDuplicateAlert(res.duplicateWarning);
      setToast({
        type: 'ok',
        text: `Complaint ${res.complaint.id} submitted successfully!`,
      });
      onSelectModule('track');
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit complaint.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReopen = async (c: Complaint) => {
    const reason = (reopenReasons[c.id] || '').trim();
    if (reason.length < 5) {
      setToast({
        type: 'err',
        text: 'Please describe why this complaint should be reopened (min 5 characters).',
      });
      return;
    }
    setReopenBusyId(c.id);
    setToast(null);
    try {
      await api.requestReopenComplaint(c.id, reason);
      await onRefresh();
      setReopenReasons((prev) => ({ ...prev, [c.id]: '' }));
      setToast({ type: 'ok', text: `Reopening request sent to Admin for ${c.id}.` });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit reopening request.',
      });
    } finally {
      setReopenBusyId(null);
    }
  };

  const handleSubmitFeedback = async (c: Complaint) => {
    const rating = feedbackRatings[c.id] || c.citizenRating || 5;
    const text = feedbackNotes[c.id] ?? c.citizenFeedback ?? '';
    setFeedbackBusyId(c.id);
    setToast(null);
    try {
      await api.updateComplaint(c.id, {
        citizenRating: rating,
        citizenFeedback: text,
      });
      await onRefresh();
      setToast({ type: 'ok', text: `Thank you! Feedback saved for ${c.id}.` });
    } catch (err) {
      setToast({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save feedback.',
      });
    } finally {
      setFeedbackBusyId(null);
    }
  };

  const handleExportMyCsv = () => {
    downloadCsv(
      'my-nagar360-complaints.csv',
      ['Complaint ID', 'Title', 'Category', 'Ward', 'Location', 'Priority', 'Status', 'Department', 'SLA Hours', 'My Rating', 'Submitted Date'],
      complaints.map((c) => [
        c.id,
        c.title,
        c.category,
        c.ward,
        c.locationName,
        c.priority,
        c.status,
        c.department,
        c.slaHours ?? '',
        c.citizenRating ?? '',
        new Date(c.createdAt).toLocaleDateString(),
      ])
    );
  };

  const handleChatSend = async (promptText?: string) => {
    const text = (promptText ?? chatInput).trim();
    if (!text) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `cu-${Date.now()}`,
        sender: 'user',
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    if (!promptText) setChatInput('');
    try {
      const res = await api.sendSupportChat(text);
      setMessages((prev) => [
        ...prev,
        { id: `cs-${Date.now()}`, sender: 'support', text: res.reply, time: res.time },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `cs-${Date.now()}`,
          sender: 'support',
          text: 'Please review the FAQs or reach our helpline at 1800-123-4567 (9 AM – 9 PM).',
          time: 'Now',
        },
      ]);
    }
  };

  const filteredMyComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusTab === 'pending' && !['Submitted', 'Under Review'].includes(c.status)) return false;
      if (
        statusTab === 'active' &&
        !['Assigned', 'In Progress', 'Work Completed'].includes(c.status)
      )
        return false;
      if (statusTab === 'resolved' && c.status !== 'Resolved') return false;
      if (catFilter !== 'All' && c.category !== catFilter) return false;
      return (
        !q ||
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q) ||
        c.ward.toLowerCase().includes(q)
      );
    });
  }, [complaints, searchQuery, statusTab, catFilter]);

  const trimmedTrackQuery = trackQuery.trim().toLowerCase();
  const trackedComplaint = trimmedTrackQuery
    ? complaints.find((c) => c.id.toLowerCase() === trimmedTrackQuery) || null
    : selectedComplaint
    ? complaints.find((c) => c.id === selectedComplaint.id) || complaints[0] || null
    : complaints[0] || null;

  const activeLocation =
    PATNA_LOCATIONS.find((l) => l.name === selectedCity) || PATNA_LOCATIONS[0];

  const filteredPublicIssues = useMemo(() => {
    const q = (mapSearch || searchQuery).trim().toLowerCase();
    return publicIssues.filter((p) => {
      if (mapCategory !== 'All' && p.category !== mapCategory) return false;
      if (mapActiveOnly && p.status === 'Resolved') return false;
      return (
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.ward.toLowerCase().includes(q) ||
        p.locationName.toLowerCase().includes(q)
      );
    });
  }, [publicIssues, mapCategory, mapActiveOnly, mapSearch, searchQuery]);

  const publicMapMarkers: MapMarkerItem[] = useMemo(
    () =>
      filteredPublicIssues.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        title: p.title,
        subtitle: `${p.ward} · ${p.locationName}`,
        badge: p.category,
        meta: p.status,
        color:
          p.status === 'Resolved'
            ? 'green'
            : p.priority === 'Critical'
            ? 'red'
            : p.priority === 'High'
            ? 'orange'
            : 'blue',
        symbol: p.status === 'Resolved' ? '✓' : '!',
      })),
    [filteredPublicIssues]
  );

  const publicHotspots = useMemo(
    () =>
      filteredPublicIssues
        .filter((p) => p.status !== 'Resolved' && (p.priority === 'Critical' || p.priority === 'High'))
        .map((p) => ({
          lat: p.lat,
          lng: p.lng,
          radius: p.priority === 'Critical' ? 420 : 280,
          color: p.priority === 'Critical' ? '#DC2626' : '#F59E0B',
          label: `${p.category} hotspot`,
        })),
    [filteredPublicIssues]
  );

  const reportPinMarkers: MapMarkerItem[] = useMemo(
    () => [
      {
        id: 'report-pin',
        lat: coords.lat,
        lng: coords.lng,
        title: title.trim() || 'Selected Issue Location',
        subtitle: address.trim() || `Ward ${wardNumber}, Patna`,
        badge: category,
        color: 'red',
        symbol: '!',
      },
    ],
    [coords.lat, coords.lng, title, address, wardNumber, category]
  );

  const overviewMapMarkers: MapMarkerItem[] = useMemo(() => {
    const mine: MapMarkerItem[] = complaints.slice(0, 6).map((c) => ({
      id: `my-${c.id}`,
      lat: c.lat,
      lng: c.lng,
      title: `${c.id}: ${c.title}`,
      subtitle: `${c.ward} · ${c.status}`,
      badge: 'My Report',
      color: c.status === 'Resolved' ? 'green' : c.priority === 'Critical' ? 'red' : 'blue',
      symbol: c.status === 'Resolved' ? '✓' : '★',
    }));
    const mineIds = new Set(complaints.map((c) => c.id));
    const nearby: MapMarkerItem[] = publicIssues
      .filter((p) => !mineIds.has(p.id) && p.status !== 'Resolved')
      .slice(0, 6)
      .map((p) => ({
        id: `pub-${p.id}`,
        lat: p.lat,
        lng: p.lng,
        title: p.title,
        subtitle: `${p.ward} · Public Alert`,
        badge: p.category,
        color: p.priority === 'Critical' ? 'red' : 'orange',
        symbol: '!',
      }));
    return [...mine, ...nearby];
  }, [complaints, publicIssues]);

  const resolvedComplaints = complaints.filter((c) => c.status === 'Resolved');
  const pendingReviewsCount = resolvedComplaints.filter((c) => !c.citizenRating).length;
  const avgMyRating = (() => {
    const rated = resolvedComplaints.filter((c) => typeof c.citizenRating === 'number');
    if (rated.length === 0) return null;
    return (rated.reduce((s, c) => s + (c.citizenRating || 0), 0) / rated.length).toFixed(1);
  })();

  const banner = toast && (
    <div
      role="status"
      className={`no-print mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xs ${
        toast.type === 'ok'
          ? 'border-emerald-200 bg-emerald-50 text-[#159447] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
          : 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
      }`}
    >
      <span className="flex items-center gap-2">
        {toast.type === 'ok' ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0" />
        )}
        {toast.text}
      </span>
      <button
        type="button"
        onClick={() => setToast(null)}
        aria-label="Dismiss notification"
        className="rounded-md p-0.5 hover:bg-black/5"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );

  // -------------------------------------------------------------------------
  // Profile
  // -------------------------------------------------------------------------
  if (activeModule === 'profile') {
    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl bg-[#071B35] p-5 text-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[#4ADE80]">Citizen Account Settings</p>
              <h1 className="mt-0.5 font-display text-xl font-bold">{user.name}</h1>
              <p className="text-xs text-slate-300">
                Manage your contact details, Patna ward address, and account password.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-[#4ADE80]" />
              <span>Private Citizen Profile</span>
            </div>
          </div>
        </div>
        <ProfileModule user={user} onUserUpdated={onUserUpdated} />
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Public Transparency (Embedded)
  // -------------------------------------------------------------------------
  if (activeModule === 'transparency') {
    return <PublicTransparencyPage embedded />;
  }

  // -------------------------------------------------------------------------
  // City Assistant (Rule-Based Guide)
  // -------------------------------------------------------------------------
  if (activeModule === 'assistant') {
    return (
      <CityAssistantPanel
        role="citizen"
        onNavigate={(mod) => onSelectModule(mod as CitizenModule)}
      />
    );
  }

  // -------------------------------------------------------------------------
  // 1. CITIZEN DASHBOARD OVERVIEW
  // -------------------------------------------------------------------------
  if (activeModule === 'dashboard') {
    const firstName = user.name.split(' ')[0];
    return (
      <div className="space-y-5">
        {banner}

        {/* Premium Welcome Hero */}
        <div className="relative overflow-hidden rounded-[22px] bg-[#071B35] p-6 text-white shadow-lg sm:p-7">
          <img
            src={NAGAR_ASSETS.heroAerial}
            alt="Patna aerial view"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(7,27,53,0.96) 0%, rgba(7,27,53,0.84) 55%, rgba(16,66,38,0.72) 100%)',
            }}
          />
          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#159447]/90 px-3 py-1 text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3" />
                  Citizen Civic Portal
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-slate-100">
                  <MapPin className="h-3 w-3 text-[#4ADE80]" />
                  {user.ward || 'Patna, Bihar'}
                </span>
              </div>
              <h1 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Welcome back, {firstName}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                Report issues in your neighborhood, monitor live resolution milestones, download
                official receipts, and hold Patna civic services accountable.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelectModule('report')}
                className="inline-flex items-center gap-2 rounded-full bg-[#159447] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/40 transition-all hover:-translate-y-0.5 hover:bg-[#117a3a]"
              >
                <FilePlus2 className="h-4 w-4" />
                Report an Issue
              </button>
              <button
                type="button"
                onClick={() => onSelectModule('track')}
                className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                <Search className="h-4 w-4" />
                Track Status
              </button>
            </div>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            title="My Total Complaints"
            value={totalMine}
            icon={MessageSquare}
            tone="blue"
            onClick={() => {
              setStatusTab('all');
              onSelectModule('my-complaints');
            }}
          />
          <KpiCard
            title="Pending Review"
            value={pendingMine}
            icon={Hourglass}
            tone="purple"
            onClick={() => {
              setStatusTab('pending');
              onSelectModule('my-complaints');
            }}
          />
          <KpiCard
            title="In Progress"
            value={inProgressMine}
            icon={Clock}
            tone="orange"
            onClick={() => {
              setStatusTab('active');
              onSelectModule('my-complaints');
            }}
          />
          <KpiCard
            title="Resolved"
            value={resolvedMine}
            trend={totalMine > 0 ? `${resolutionRate}%` : undefined}
            trendPositive
            icon={CheckCircle2}
            tone="green"
            onClick={() => {
              setStatusTab('resolved');
              onSelectModule('my-complaints');
            }}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Active & Recent Complaints */}
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-8 dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                  My Active &amp; Recent Complaints
                </h2>
                <p className="text-[11.5px] text-slate-500">
                  Live 5-step progress tracking across your submitted reports
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStatusTab('all');
                  onSelectModule('my-complaints');
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#159447] hover:underline"
              >
                View All ({totalMine}) <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {complaints.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-7 text-center dark:border-slate-700 dark:bg-slate-900">
                <FilePlus2 className="mx-auto h-9 w-9 text-[#159447]" />
                <h3 className="mt-2.5 font-display text-sm font-bold text-[#071B35] dark:text-white">
                  No complaints submitted yet
                </h3>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                  Spotted waterlogging, potholes, or garbage overflow in Patna? Pick a quick
                  category below to file your first geo-tagged report.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {(['Waterlogging', 'Road Damage', 'Garbage Overflow'] as ComplaintCategory[]).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCategory(cat);
                          onSelectModule('report');
                        }}
                        className="rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#159447] hover:bg-emerald-50"
                      >
                        + Report {cat}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {complaints.slice(0, 4).map((c) => {
                  const catMeta = getCategoryMeta(c.category);
                  const CatIcon = catMeta.icon;
                  const badge = getStatusBadge(c.status);
                  const step = getStepIndex(c.status);
                  const pct = Math.round(((step + 1) / TRACK_STEPS.length) * 100);
                  const sla = getSlaSummary(c);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedComplaint(c);
                        setTrackQuery(c.id);
                        onSelectModule('track');
                      }}
                      className="group w-full rounded-2xl border border-slate-100 bg-[#F8FAFC] p-4 text-left transition-all hover:border-[#159447]/40 hover:bg-white hover:shadow-xs dark:border-slate-700 dark:bg-slate-900/60"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${catMeta.accent}`}
                          >
                            <CatIcon className="h-4.5 w-4.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10.5px] font-bold text-[#159447]">
                                {c.id}
                              </span>
                              {sla && (
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    sla.urgent
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {sla.text}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-sm font-bold text-[#071B35] dark:text-white">
                              {c.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {c.category} · {c.ward} · Updated{' '}
                              {new Date(c.updatedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${badge.cls}`}>
                            {badge.text}
                          </span>
                          <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#159447]" />
                        </div>
                      </div>

                      {/* Mini 5-step progress rail */}
                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                          <div
                            className="h-full rounded-full bg-[#159447] transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="shrink-0 text-[10.5px] font-semibold text-slate-500 tabular-nums">
                          Step {step + 1}/5 · {TRACK_STEPS[step].label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Quick Services + Ward Snapshot */}
          <div className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
              <h2 className="mb-3 font-display text-sm font-bold text-[#071B35] dark:text-white">
                Citizen Quick Services
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Report Issue', icon: FilePlus2, mod: 'report' as CitizenModule, accent: 'bg-emerald-50 text-[#159447] hover:bg-emerald-100 dark:bg-emerald-950/40' },
                  { label: 'Track ID', icon: Search, mod: 'track' as CitizenModule, accent: 'bg-[#F5F8FC] text-[#071B35] hover:bg-slate-200/70 dark:bg-slate-800 dark:text-white' },
                  { label: 'Public Map', icon: MapIcon, mod: 'public-map' as CitizenModule, accent: 'bg-[#F5F8FC] text-[#071B35] hover:bg-slate-200/70 dark:bg-slate-800 dark:text-white' },
                  { label: 'Reopen Issue', icon: RotateCcw, mod: 'reopen' as CitizenModule, accent: 'bg-[#F5F8FC] text-[#071B35] hover:bg-slate-200/70 dark:bg-slate-800 dark:text-white' },
                  { label: 'Transparency', icon: Eye, mod: 'transparency' as CitizenModule, accent: 'bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300' },
                  { label: 'City Guide', icon: Compass, mod: 'assistant' as CitizenModule, accent: 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300' },
                ].map((q) => {
                  const Icon = q.icon;
                  return (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => onSelectModule(q.mod)}
                      className={`flex flex-col items-start gap-2 rounded-xl p-3 text-left font-semibold transition-colors ${q.accent}`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-[11.5px]">{q.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {myWardInfo && (
              <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#159447]" />
                    <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                      Your Ward Snapshot
                    </h2>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#159447]">
                    Ward {myWardInfo.wardNumber}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {myWardInfo.name} · {myWardInfo.zone}
                </p>
                <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#F5F8FC] p-3 dark:bg-slate-900">
                    <p className="text-[10.5px] text-slate-500">Waste Efficiency</p>
                    <p className="mt-0.5 font-display text-lg font-bold text-[#159447] tabular-nums">
                      {myWardInfo.wasteEfficiency}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F5F8FC] p-3 dark:bg-slate-900">
                    <p className="text-[10.5px] text-slate-500">Open Civic Issues</p>
                    <p className="mt-0.5 font-display text-lg font-bold text-amber-600 tabular-nums">
                      {myWardInfo.issuesCount}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectModule('transparency')}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-[11.5px] font-semibold text-[#071B35] transition-colors hover:border-[#159447] hover:text-[#159447] dark:border-slate-700 dark:text-white"
                >
                  Open Ward Transparency Data <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Pending Feedback Prompt + Neighborhood Map */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-8 dark:border-slate-800 dark:bg-[#0D213B]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapIcon className="h-4 w-4 text-[#159447]" />
                <div>
                  <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                    My Neighborhood Map — Patna
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Your submitted reports (★) and active public ward issues
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectModule('public-map')}
                className="text-xs font-semibold text-[#159447] hover:underline"
              >
                Full GIS Map →
              </button>
            </div>
            <PatnaMap
              center={myWardInfo?.center || [activeLocation.lat, activeLocation.lng]}
              zoom={13}
              markers={overviewMapMarkers}
              wards={wards}
              showWards
              heightClass="h-[220px]"
            />
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#159447]" />
                  <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                    Ward Alerts
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectModule('notifications')}
                  className="text-xs font-semibold text-[#159447] hover:underline"
                >
                  All →
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="rounded-xl bg-[#F5F8FC] p-3.5 text-xs text-slate-500 dark:bg-slate-900">
                  No recent civic advisories for your ward.
                </p>
              ) : (
                <div className="space-y-2">
                  {notifications.slice(0, 2).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onSelectModule('notifications')}
                      className="w-full rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 text-left text-xs transition-colors hover:border-[#159447]/40 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-[#071B35] dark:text-white">
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-400">{n.timeLabel}</span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[11px] text-slate-600 dark:text-slate-300">
                        {n.message}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div>
                <div className="flex items-center gap-2 text-[#159447]">
                  <Star className="h-4 w-4 fill-current" />
                  <h2 className="font-display text-sm font-bold">Resolution Feedback</h2>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-700 dark:text-slate-200">
                  {pendingReviewsCount > 0
                    ? `${pendingReviewsCount} resolved report${
                        pendingReviewsCount === 1 ? '' : 's'
                      } ready for your rating.`
                    : 'Rate completed works to help improve Patna civic response.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectModule('feedback')}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-bold text-white hover:bg-[#117a3a]"
              >
                {pendingReviewsCount > 0 ? 'Rate Now' : 'View Feedback'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2. REPORT AN ISSUE
  // -------------------------------------------------------------------------
  if (activeModule === 'report') {
    const activeCatMeta = getCategoryMeta(category);
    const ActiveCatIcon = activeCatMeta.icon;
    return (
      <div className="space-y-4">
        {banner}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Guided Form */}
          <form
            onSubmit={handleSubmitComplaint}
            className="space-y-5 rounded-2xl border border-[#E8EDF4] bg-white p-6 shadow-sm xl:col-span-8 dark:border-slate-800 dark:bg-[#0D213B]"
          >
            <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
              <h1 className="font-display text-xl font-bold text-[#071B35] dark:text-white">
                Report a Civic Issue
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Submit a geo-tagged report in under 60 seconds. You will receive a trackable
                Complaint ID immediately.
              </p>
            </div>

            {/* Visual Category Picker */}
            <div>
              <label className="mb-2 block text-xs font-bold text-[#263445] dark:text-slate-200">
                1. Choose Issue Category
              </label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {CITIZEN_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const active = category === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setCategory(cat.value)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                        active
                          ? 'border-[#159447] bg-emerald-50 ring-2 ring-[#159447]/20 dark:bg-emerald-950/40'
                          : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/60'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${cat.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="mt-2 text-xs font-bold text-[#071B35] dark:text-white">
                        {cat.label}
                      </span>
                      <span className="text-[10px] text-slate-500">{cat.sla}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Issue Details */}
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block font-bold text-[#263445] dark:text-slate-200">
                    2. Complaint Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Waterlogging near Gandhi Maidan Gate 4"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-bold text-[#263445] dark:text-slate-200">
                    Patna Ward
                  </label>
                  <select
                    value={wardNumber}
                    onChange={(e) => handleWardSelectChange(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {WARD_OPTIONS.map((w) => (
                      <option key={w.number} value={w.number}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-bold text-[#263445] dark:text-slate-200">
                    3. Describe the Issue
                  </label>
                  <span className="text-[10.5px] text-slate-400">{description.length} chars</span>
                </div>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share severity, nearby shop/landmark, and how long this issue has existed..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block font-bold text-[#263445] dark:text-slate-200">
                    4. Address / Landmark
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, colony, or nearest landmark in Patna"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#071B35] focus:border-[#159447] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-bold text-[#263445] dark:text-slate-200">
                    GPS Location
                  </label>
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#159447] bg-emerald-50 py-2.5 text-xs font-bold text-[#159447] transition-colors hover:bg-emerald-100"
                  >
                    <LocateFixed className="h-4 w-4" />
                    Capture GPS
                  </button>
                  <p className="mt-1 text-center font-mono text-[10px] text-slate-500">
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}{' '}
                    {gpsStatus === 'device'
                      ? '(Device GPS)'
                      : gpsStatus === 'pinned'
                      ? '(Map Pin)'
                      : gpsStatus === 'denied'
                      ? '(Default Ward)'
                      : '(Ward Center)'}
                  </p>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="font-bold text-[#263445] dark:text-slate-200">
                    Drop Exact Location Pin on Map (Click Anywhere)
                  </label>
                  <span className="text-[10.5px] font-semibold text-[#159447]">
                    Interactive Patna GIS
                  </span>
                </div>
                <PatnaMap
                  center={[coords.lat, coords.lng]}
                  zoom={14}
                  markers={reportPinMarkers}
                  wards={wards}
                  showWards
                  heightClass="h-[220px]"
                  onMapClick={(lat, lng) => {
                    setCoords({ lat, lng });
                    setGpsStatus('pinned');
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block font-bold text-[#263445] dark:text-slate-200">
                  5. Photo Evidence (Optional but Recommended)
                </label>
                {photoPreview ? (
                  <div className="relative overflow-hidden rounded-xl border border-slate-200">
                    <img
                      src={photoPreview}
                      alt="Uploaded civic issue preview"
                      className="h-48 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoPreview(undefined)}
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#071B35]/85 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-600"
                    >
                      <X className="h-3.5 w-3.5" /> Remove Photo
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center transition-colors hover:border-[#159447] hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-[#159447]">
                      <Upload className="h-5 w-5" />
                    </div>
                    <span className="mt-2 text-xs font-bold text-[#071B35] dark:text-white">
                      Click to upload a clear photo
                    </span>
                    <span className="mt-0.5 text-[10.5px] text-slate-500">
                      PNG, JPG, or WEBP · max 1.8 MB
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#159447] py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition-colors hover:bg-[#117a3a] disabled:opacity-60"
            >
              <FilePlus2 className="h-4 w-4" />
              {submitting ? 'Submitting Complaint...' : 'Submit Complaint & Generate ID'}
            </button>
          </form>

          {/* Right Live Preview & Tips Sidebar */}
          <div className="space-y-4 xl:col-span-4">
            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Live Report Preview
              </p>
              <div className="mt-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${activeCatMeta.accent}`}
                  >
                    <ActiveCatIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#071B35] dark:text-white">
                      {title.trim() || 'Your complaint title'}
                    </p>
                    <p className="text-[10.5px] text-slate-500">
                      {category} · Ward {wardNumber}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 line-clamp-3 text-[11px] text-slate-600 dark:text-slate-300">
                  {description.trim() || 'Your description will appear here for municipal review.'}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-[10.5px] dark:border-slate-700">
                  <span className="font-semibold text-[#159447]">Expected: {activeCatMeta.sla}</span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                    Auto-Prioritized
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm text-xs dark:border-slate-800 dark:bg-[#0D213B]">
              <h2 className="font-display text-sm font-bold text-[#071B35] dark:text-white">
                Tips for Faster Resolution
              </h2>
              <ul className="mt-3 space-y-2.5 text-[11.5px] text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#159447]" />
                  Upload a wide-angle daylight photo showing the surrounding road or landmark.
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#159447]" />
                  Mention a nearby crossing, pole number, or recognizable Patna landmark.
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#159447]" />
                  Your mobile number and address stay strictly private and never appear publicly.
                </li>
              </ul>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-[#071B35] text-white shadow-sm">
              <img
                src={NAGAR_ASSETS.roadPothole}
                alt="Sample field inspection"
                className="h-32 w-full object-cover opacity-75"
              />
              <div className="p-4 text-xs">
                <p className="font-bold text-[#4ADE80]">Duplicate Detection Active</p>
                <p className="mt-1 text-[11px] text-slate-300">
                  If a similar issue in the same ward is already open, NAGAR360 will flag it so
                  departments can prioritize hotspots faster.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3. MY COMPLAINTS
  // -------------------------------------------------------------------------
  if (activeModule === 'my-complaints') {
    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                My Complaints
              </h1>
              <p className="text-xs text-slate-500">
                Private register showing only issues submitted by your account ({totalMine} total).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {complaints.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportMyCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:border-[#159447] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelectModule('report')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-bold text-white hover:bg-[#117a3a]"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                New Complaint
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'All', count: totalMine },
                { id: 'pending' as const, label: 'Pending', count: pendingMine },
                { id: 'active' as const, label: 'In Progress', count: inProgressMine },
                { id: 'resolved' as const, label: 'Resolved', count: resolvedMine },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusTab(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    statusTab === t.id
                      ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                      : 'bg-[#F5F8FC] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
                      statusTab === t.id ? 'bg-white/20 text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'All' | ComplaintCategory)}
                aria-label="Filter by category"
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="All">All Categories</option>
                {CITIZEN_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredMyComplaints.length === 0 ? (
            <div className="mt-5 rounded-xl bg-[#F5F8FC] p-10 text-center text-xs text-slate-500 dark:bg-slate-900">
              <p>No complaints match your selected filters.</p>
              {(statusTab !== 'all' || catFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusTab('all');
                    setCatFilter('All');
                  }}
                  className="mt-3 rounded-lg bg-[#159447] px-3.5 py-1.5 font-semibold text-white hover:bg-[#117a3a]"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="mt-3 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[740px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                      <th className="py-2.5 font-semibold">Complaint</th>
                      <th className="py-2.5 font-semibold">Submitted</th>
                      <th className="py-2.5 font-semibold">Department</th>
                      <th className="py-2.5 font-semibold">SLA</th>
                      <th className="py-2.5 font-semibold">Status</th>
                      <th className="py-2.5 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredMyComplaints.map((c) => {
                      const catMeta = getCategoryMeta(c.category);
                      const CatIcon = catMeta.icon;
                      const badge = getStatusBadge(c.status);
                      const sla = getSlaSummary(c);
                      return (
                        <tr key={c.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${catMeta.accent}`}
                              >
                                <CatIcon className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold text-[#159447]">
                                  {c.id}
                                  {c.duplicateOfId && (
                                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[9px] font-semibold text-amber-800">
                                      Linked
                                    </span>
                                  )}
                                </p>
                                <p className="truncate font-bold text-[#071B35] dark:text-white">
                                  {c.title}
                                </p>
                                <p className="text-[10.5px] text-slate-500">
                                  {c.category} · {c.ward}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 text-slate-600 dark:text-slate-300">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 text-slate-600 dark:text-slate-300">
                            {c.department || 'Pending Routing'}
                          </td>
                          <td className="py-3">
                            {sla ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  sla.urgent
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {sla.text}
                              </span>
                            ) : (
                              <span className="text-[10.5px] text-slate-400">Closed</span>
                            )}
                          </td>
                          <td className="py-3">
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${badge.cls}`}>
                              {badge.text}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedComplaint(c);
                                  setTrackQuery(c.id);
                                  onSelectModule('track');
                                }}
                                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-[#071B35] hover:border-[#159447] hover:text-[#159447] dark:border-slate-700 dark:text-white"
                              >
                                Track
                              </button>
                              {c.status === 'Resolved' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onSelectModule('feedback')}
                                    className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-[#159447] hover:bg-emerald-100"
                                  >
                                    Rate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onSelectModule('reopen')}
                                    className="rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-700 hover:bg-amber-100"
                                  >
                                    Reopen
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="mt-4 space-y-3 md:hidden">
                {filteredMyComplaints.map((c) => {
                  const badge = getStatusBadge(c.status);
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#159447]">{c.id}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                          {badge.text}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#071B35] dark:text-white">
                        {c.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {c.category} · {c.ward} · {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedComplaint(c);
                            setTrackQuery(c.id);
                            onSelectModule('track');
                          }}
                          className="flex-1 rounded-lg bg-[#071B35] py-2 font-semibold text-white dark:bg-[#159447]"
                        >
                          Track Status
                        </button>
                        {c.status === 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => onSelectModule('feedback')}
                            className="rounded-lg border border-[#159447] px-3 py-2 font-semibold text-[#159447]"
                          >
                            Rate
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 4. TRACK COMPLAINT
  // -------------------------------------------------------------------------
  if (activeModule === 'track') {
    const stepIndex = trackedComplaint ? getStepIndex(trackedComplaint.status) : 0;
    const trackedBadge = trackedComplaint ? getStatusBadge(trackedComplaint.status) : null;
    const trackedSla = trackedComplaint ? getSlaSummary(trackedComplaint) : null;
    return (
      <div className="space-y-5">
        {banner}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                Track Complaint &amp; Receipt
              </h1>
              <p className="text-xs text-slate-500">
                Follow live status updates, view verification photos, or print an official receipt.
              </p>
            </div>
            <div className="no-print flex w-full flex-wrap gap-2 sm:w-auto">
              <div className="relative flex-1 sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  placeholder="NGR-2026-1042"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pr-3 pl-9 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              {complaints.length > 0 && (
                <select
                  value={trackedComplaint?.id || ''}
                  onChange={(e) => {
                    setTrackQuery(e.target.value);
                    const found = complaints.find((c) => c.id === e.target.value) || null;
                    setSelectedComplaint(found);
                  }}
                  aria-label="Choose complaint"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {complaints.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id}
                    </option>
                  ))}
                </select>
              )}
              {trackedComplaint && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#071B35] px-4 py-2 text-xs font-bold text-white hover:bg-[#0E294D]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt
                </button>
              )}
            </div>
          </div>

          {duplicateAlert && (
            <div className="no-print mt-4 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                {duplicateAlert}
              </span>
              <button
                type="button"
                onClick={() => setDuplicateAlert(null)}
                className="font-bold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {!trackedComplaint ? (
            <div className="mt-6 rounded-xl bg-[#F5F8FC] p-10 text-center text-xs text-slate-500 dark:bg-slate-900">
              <p>
                {trimmedTrackQuery
                  ? `No complaint found with ID "${trackQuery.trim()}" in your account.`
                  : 'No complaints found in your account yet. Submit a new issue to receive a tracking ID.'}
              </p>
              {complaints.length > 0 && trimmedTrackQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setTrackQuery(complaints[0].id);
                    setSelectedComplaint(complaints[0]);
                  }}
                  className="mt-3 rounded-lg bg-[#071B35] px-4 py-1.5 font-semibold text-white hover:bg-[#159447]"
                >
                  View Latest ({complaints[0].id})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectModule('report')}
                  className="mt-3 rounded-lg bg-[#159447] px-4 py-1.5 font-semibold text-white hover:bg-[#117a3a]"
                >
                  Report an Issue
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {/* Printable Official Receipt Header */}
              <div className="hidden border-b-2 border-[#071B35] pb-4 print:block">
                <h2 className="text-xl font-bold text-[#071B35]">
                  NAGAR360 — Official Citizen Complaint Receipt
                </h2>
                <p className="text-xs text-slate-600">
                  Patna Municipal Pilot · Reported by: {user.name} ({user.email}) · Printed:{' '}
                  {new Date().toLocaleString()}
                </p>
              </div>

              {/* Rejected Banner or Connected 5-Step Progress Timeline */}
              {trackedComplaint.status === 'Rejected' ? (
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div>
                    <p className="text-sm font-bold">Complaint Marked Rejected</p>
                    <p className="mt-1 leading-relaxed">
                      {trackedComplaint.resolutionNotes ||
                        'This report could not be processed. Please review the activity history below or submit a new report with clearer details and photo evidence.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-100 bg-[#F8FAFC] p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="relative grid grid-cols-5 gap-2">
                  <div className="pointer-events-none absolute top-5 right-[10%] left-[10%] h-0.5 bg-slate-200 dark:bg-slate-700" />
                  <div
                    className="pointer-events-none absolute top-5 left-[10%] h-0.5 bg-[#159447] transition-all"
                    style={{ width: `${(stepIndex / (TRACK_STEPS.length - 1)) * 80}%` }}
                  />
                  {TRACK_STEPS.map((st, idx) => {
                    const reached = idx <= stepIndex;
                    return (
                      <div key={st.label} className="relative z-10 flex flex-col items-center text-center">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold transition-all ${
                            reached
                              ? idx === stepIndex
                                ? 'bg-[#159447] text-white ring-4 ring-emerald-200 dark:ring-emerald-900/50'
                                : 'bg-[#159447] text-white'
                              : 'border border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-800'
                          }`}
                        >
                          {reached && idx < stepIndex ? (
                            <CheckCircle2 className="h-5 w-5" />
                          ) : (
                            idx + 1
                          )}
                        </div>
                        <p className="mt-2 text-[11px] font-bold text-[#071B35] dark:text-slate-100">
                          {st.label}
                        </p>
                        <p className="hidden text-[9.5px] text-slate-400 sm:block">{st.sub}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Details & Evidence */}
                <div className="space-y-4 lg:col-span-7">
                  <div className="rounded-2xl border border-slate-100 p-5 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyId(trackedComplaint.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-[#159447] hover:bg-emerald-100"
                        title="Copy Complaint ID"
                      >
                        {trackedComplaint.id}
                        {copiedId === trackedComplaint.id ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {trackedSla && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                              trackedSla.urgent
                                ? 'bg-red-100 text-red-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            SLA: {trackedSla.text}
                          </span>
                        )}
                        {trackedBadge && (
                          <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${trackedBadge.cls}`}>
                            {trackedBadge.text}
                          </span>
                        )}
                      </div>
                    </div>

                    <h2 className="mt-2 font-display text-lg font-bold text-[#071B35] dark:text-white">
                      {trackedComplaint.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {trackedComplaint.description}
                    </p>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAFC] p-3.5 text-xs dark:bg-slate-900">
                      <p className="text-slate-500">
                        Category:{' '}
                        <strong className="text-[#071B35] dark:text-white">
                          {trackedComplaint.category}
                        </strong>
                      </p>
                      <p className="text-slate-500">
                        Ward:{' '}
                        <strong className="text-[#071B35] dark:text-white">
                          {trackedComplaint.ward}
                        </strong>
                      </p>
                      <p className="text-slate-500">
                        Location:{' '}
                        <strong className="text-[#071B35] dark:text-white">
                          {trackedComplaint.locationName}
                        </strong>
                      </p>
                      <p className="text-slate-500">
                        Department:{' '}
                        <strong className="text-[#071B35] dark:text-white">
                          {trackedComplaint.department}
                        </strong>
                      </p>
                      <p className="text-slate-500">
                        Priority:{' '}
                        <strong className="text-[#071B35] dark:text-white">
                          {trackedComplaint.priority}
                        </strong>
                      </p>
                      <p className="text-slate-500">
                        Target SLA:{' '}
                        <strong className="text-[#071B35] dark:text-white">
                          {trackedComplaint.slaHours || 24} hours
                        </strong>
                      </p>
                    </div>

                    {trackedComplaint.autoPriorityReason && (
                      <p className="mt-2.5 text-[11px] text-slate-500">
                        <Info className="mr-1 inline h-3.5 w-3.5 text-[#159447]" />
                        Priority rule: {trackedComplaint.autoPriorityReason}
                      </p>
                    )}

                    {/* Quick Contextual Actions */}
                    <div className="no-print mt-4 flex flex-wrap gap-2">
                      {trackedComplaint.status === 'Resolved' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectModule('feedback')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#159447] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#117a3a]"
                          >
                            <Star className="h-3.5 w-3.5" /> Rate Resolution
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectModule('reopen')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Request Reopen
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectModule('assistant')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#071B35] hover:border-[#159447] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#159447]" /> Ask City Guide
                      </button>
                    </div>
                  </div>

                  {/* Resolution Evidence Photos */}
                  {(trackedComplaint.imageUrl ||
                    trackedComplaint.beforeImageUrl ||
                    trackedComplaint.afterImageUrl) && (
                    <div className="rounded-2xl border border-slate-100 p-5 dark:border-slate-800">
                      <h3 className="mb-3 text-xs font-bold text-[#071B35] dark:text-white">
                        Complaint &amp; Verified Resolution Photos
                      </h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {(trackedComplaint.beforeImageUrl || trackedComplaint.imageUrl) && (
                          <div>
                            <p className="mb-1 text-[10.5px] font-semibold text-slate-500">
                              Before / Reported Photo
                            </p>
                            <img
                              src={trackedComplaint.beforeImageUrl || trackedComplaint.imageUrl}
                              alt="Reported issue"
                              className="h-40 w-full rounded-xl object-cover"
                            />
                          </div>
                        )}
                        {trackedComplaint.afterImageUrl && (
                          <div>
                            <p className="mb-1 text-[10.5px] font-semibold text-[#159447]">
                              After / Verified Resolution
                            </p>
                            <img
                              src={trackedComplaint.afterImageUrl}
                              alt="Resolution evidence"
                              className="h-40 w-full rounded-xl object-cover"
                            />
                          </div>
                        )}
                      </div>
                      {trackedComplaint.resolutionNotes && (
                        <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-[#159447]">
                          <strong>Resolution Note:</strong> {trackedComplaint.resolutionNotes}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Activity Updates Timeline + Mini Location Map */}
                <div className="space-y-4 lg:col-span-5">
                  <div className="no-print rounded-2xl border border-slate-100 p-4 dark:border-slate-800">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#071B35] dark:text-white">
                      <MapPin className="h-3.5 w-3.5 text-[#159447]" /> Reported Location
                    </p>
                    <PatnaMap
                      center={[trackedComplaint.lat, trackedComplaint.lng]}
                      zoom={15}
                      markers={[
                        {
                          id: trackedComplaint.id,
                          lat: trackedComplaint.lat,
                          lng: trackedComplaint.lng,
                          title: trackedComplaint.title,
                          subtitle: trackedComplaint.locationName,
                          badge: trackedComplaint.status,
                          color: trackedComplaint.status === 'Resolved' ? 'green' : 'red',
                          symbol: trackedComplaint.status === 'Resolved' ? '✓' : '!',
                        },
                      ]}
                      heightClass="h-[180px]"
                    />
                  </div>
                  <div className="rounded-2xl border border-slate-100 p-5 dark:border-slate-800">
                    <h3 className="mb-4 text-xs font-bold text-[#071B35] dark:text-white">
                      Activity &amp; Status History
                    </h3>
                    <div className="space-y-4">
                      {(trackedComplaint.history && trackedComplaint.history.length > 0
                        ? [...trackedComplaint.history].reverse()
                        : [
                            {
                              status: trackedComplaint.status,
                              note: 'Complaint recorded in NAGAR360.',
                              at: trackedComplaint.updatedAt,
                              by: 'System',
                            },
                          ]
                      ).map((h, i) => (
                        <div key={`${h.at}-${i}`} className="relative flex gap-3 text-xs">
                          <div className="flex flex-col items-center">
                            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#159447] ring-4 ring-emerald-100 dark:ring-emerald-950" />
                            <span className="mt-1 w-px flex-1 bg-slate-200 dark:bg-slate-700" />
                          </div>
                          <div className="pb-2">
                            <p className="font-bold text-[#071B35] dark:text-white">{h.status}</p>
                            <p className="mt-0.5 text-slate-600 dark:text-slate-300">{h.note}</p>
                            <p className="mt-1 text-[10px] text-slate-400">
                              {new Date(h.at).toLocaleString()} · {h.by}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 5. COMPLAINT HISTORY & REOPENING
  // -------------------------------------------------------------------------
  if (activeModule === 'reopen') {
    const rq = searchQuery.trim().toLowerCase();
    const reopenList = complaints.filter((c) => {
      if (reopenFilter === 'resolved' && c.status !== 'Resolved') return false;
      if (reopenFilter === 'pending-reopen' && !(c.reopenRequested && c.reopenDecision === 'Pending')) {
        return false;
      }
      return (
        !rq ||
        c.id.toLowerCase().includes(rq) ||
        c.title.toLowerCase().includes(rq) ||
        c.ward.toLowerCase().includes(rq)
      );
    });
    return (
      <div className="space-y-5">
        {banner}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RotateCcw className="h-5 w-5 text-[#159447]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                  Complaint History &amp; Reopening
                </h1>
                <p className="text-xs text-slate-500">
                  Review complete audit timelines. If a Resolved issue persists, request reopening
                  for Admin verification.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all' as const, label: 'All History' },
                { key: 'resolved' as const, label: 'Resolved' },
                { key: 'pending-reopen' as const, label: 'Pending Reopen' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setReopenFilter(f.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    reopenFilter === f.key
                      ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                      : 'bg-[#F5F8FC] text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {reopenList.length === 0 ? (
            <div className="mt-5 rounded-xl bg-[#F5F8FC] p-10 text-center text-xs text-slate-500 dark:bg-slate-900">
              No complaints match this history filter yet.
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {reopenList.map((c) => {
                const badge = getStatusBadge(c.status);
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 dark:border-slate-700 dark:bg-slate-900/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10.5px] font-bold text-[#159447]">
                          {c.id}
                        </span>
                        <h2 className="text-sm font-bold text-[#071B35] dark:text-white">
                          {c.title}
                        </h2>
                        <p className="text-[11px] text-slate-500">
                          {c.category} · {c.ward} · SLA Target: {c.slaHours || 24}h
                          {c.duplicateOfId && ` · Linked to ${c.duplicateOfId}`}
                        </p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </div>

                    {/* Timeline */}
                    <div className="mt-3 space-y-1.5 border-l-2 border-emerald-200 pl-3 text-[11px] dark:border-emerald-900">
                      {(c.history || []).map((h, i) => (
                        <div key={`${c.id}-h-${i}`}>
                          <strong className="text-[#071B35] dark:text-slate-100">{h.status}</strong>{' '}
                          <span className="text-slate-600 dark:text-slate-300">— {h.note}</span>{' '}
                          <span className="text-[10px] text-slate-400">
                            ({new Date(h.at).toLocaleString()})
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Reopen Controls */}
                    {c.status === 'Resolved' && (
                      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900">
                        {c.reopenRequested && c.reopenDecision === 'Pending' ? (
                          <p className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300">
                            <Clock className="h-4 w-4 shrink-0" />
                            Reopening request pending Admin review: &ldquo;{c.reopenReason}&rdquo;
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {c.reopenDecision === 'Rejected' && (
                              <p className="text-[11px] font-semibold text-red-600">
                                Previous reopening request was rejected by Admin.
                              </p>
                            )}
                            {c.reopenDecision === 'Approved' && (
                              <p className="text-[11px] font-semibold text-[#159447]">
                                Previous reopening request was approved by Admin.
                              </p>
                            )}
                            <label className="block text-[11px] font-bold text-[#263445] dark:text-slate-200">
                              Issue not fixed properly? Request reopening:
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_REOPEN_REASONS.map((qr) => (
                                <button
                                  key={qr}
                                  type="button"
                                  onClick={() =>
                                    setReopenReasons({ ...reopenReasons, [c.id]: qr })
                                  }
                                  className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[10.5px] font-medium text-slate-600 hover:border-[#159447] hover:text-[#159447] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  {qr}
                                </button>
                              ))}
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <input
                                type="text"
                                value={reopenReasons[c.id] || ''}
                                onChange={(e) =>
                                  setReopenReasons({ ...reopenReasons, [c.id]: e.target.value })
                                }
                                placeholder="Explain why the issue needs to be reopened..."
                                className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-800"
                              />
                              <button
                                type="button"
                                disabled={reopenBusyId === c.id}
                                onClick={() => handleRequestReopen(c)}
                                className="shrink-0 rounded-xl bg-[#071B35] px-4 py-2 text-xs font-bold text-white hover:bg-[#159447] disabled:opacity-50"
                              >
                                {reopenBusyId === c.id ? 'Sending...' : 'Request Reopen'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 6. PUBLIC GIS MAP
  // -------------------------------------------------------------------------
  if (activeModule === 'public-map') {
    const activeIssueCount = filteredPublicIssues.filter((p) => p.status !== 'Resolved').length;
    const resolvedIssueCount = filteredPublicIssues.filter((p) => p.status === 'Resolved').length;
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                Public GIS Map — Patna
              </h1>
              <p className="text-xs text-slate-500">
                Explore civic issue hotspots across Patna wards (personal details and staff GPS are
                kept strictly private).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={mapSearch}
                  onChange={(e) => setMapSearch(e.target.value)}
                  placeholder="Search area or issue..."
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pr-7 pl-8 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
                {mapSearch && (
                  <button
                    type="button"
                    onClick={() => setMapSearch('')}
                    aria-label="Clear map search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-[#071B35]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMapActiveOnly(!mapActiveOnly)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  mapActiveOnly
                    ? 'border-[#159447] bg-emerald-50 text-[#159447]'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {mapActiveOnly ? 'Active Only ✓' : 'Show All'}
              </button>
              <button
                type="button"
                onClick={() => setMapStyle(mapStyle === 'streets' ? 'satellite' : 'streets')}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
              >
                {mapStyle === 'streets' ? 'Satellite' : 'Street Map'}
              </button>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {(['All', 'Waterlogging', 'Road Damage', 'Garbage Overflow', 'Drainage Problems', 'Streetlight Failure'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMapCategory(cat)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    mapCategory === cat
                      ? 'bg-[#159447] text-white'
                      : 'bg-[#F5F8FC] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cat === 'Drainage Problems' ? 'Drainage' : cat}
                </button>
              )
            )}
            <span className="ml-auto text-[11px] font-semibold text-slate-500">
              {activeIssueCount} active · {resolvedIssueCount} resolved
            </span>
          </div>

          <PatnaMap
            center={mapFocus || [activeLocation.lat, activeLocation.lng]}
            zoom={mapFocus ? 15 : activeLocation.zoom}
            styleMode={mapStyle}
            markers={publicMapMarkers}
            wards={wards}
            showWards
            hotspots={publicHotspots}
            heightClass="h-[460px]"
          />

          {/* Quick Jump Patna Wards + Legend */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 font-medium text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-500" />Critical</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />High Priority</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-500" />In Progress</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#159447]" />Resolved</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {mapFocus && (
                <button
                  type="button"
                  onClick={() => setMapFocus(null)}
                  className="rounded-lg bg-[#071B35] px-2.5 py-1 font-semibold text-white hover:bg-[#159447]"
                >
                  All Patna
                </button>
              )}
              <select
                value=""
                aria-label="Jump to any Patna ward"
                onChange={(e) => {
                  const wNum = Number(e.target.value);
                  const found = wards.find((w) => w.wardNumber === wNum);
                  if (found) setMapFocus(found.center);
                }}
                className="rounded-lg border border-slate-200 bg-[#F5F8FC] px-2.5 py-1 text-[11px] font-semibold text-[#071B35] focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="">Jump to Ward (1–{wards.length})...</option>
                {wards.map((w) => (
                  <option key={w.wardNumber} value={w.wardNumber}>
                    Ward {w.wardNumber} · {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 7. NOTIFICATIONS
  // -------------------------------------------------------------------------
  if (activeModule === 'notifications') {
    const filteredNotifs = notifications.filter(
      (n) => notifFilter === 'All' || n.severity === notifFilter
    );
    return (
      <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[#159447]" />
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                My Notifications &amp; Advisories
              </h1>
              <p className="text-xs text-slate-500">
                Complaint progress updates and Patna ward civic alerts.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Critical', 'Important', 'Info', 'Resolved'] as const).map((sev) => {
              const count =
                sev === 'All'
                  ? notifications.length
                  : notifications.filter((n) => n.severity === sev).length;
              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setNotifFilter(sev)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    notifFilter === sev
                      ? 'bg-[#071B35] text-white dark:bg-[#159447]'
                      : 'bg-[#F5F8FC] text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {sev} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          {filteredNotifs.length === 0 ? (
            <p className="rounded-xl bg-[#F5F8FC] p-8 text-center text-xs text-slate-500 dark:bg-slate-900">
              No notifications in this category right now.
            </p>
          ) : (
            filteredNotifs.map((n) => {
              const idMatch = n.title.match(/NGR-\d{4}-\d+/);
              const linkedComplaintId = idMatch
                ? complaints.find((c) => c.id === idMatch[0])?.id
                : undefined;
              return (
                <div
                  key={n.id}
                  className={`rounded-xl border p-4 text-xs ${
                    n.severity === 'Critical'
                      ? 'border-red-200 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/20'
                      : n.severity === 'Important'
                      ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20'
                      : n.severity === 'Resolved'
                      ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                      : 'border-slate-100 bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-900/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-[#071B35] dark:bg-slate-800 dark:text-slate-200">
                        {n.severity}
                      </span>
                      <span className="font-bold text-[#071B35] dark:text-white">{n.title}</span>
                    </div>
                    <span className="text-[10.5px] text-slate-500">{n.timeLabel}</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                    {n.message}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10.5px] font-semibold text-[#159447]">
                      {n.ward} · {n.category}
                    </p>
                    {linkedComplaintId && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = complaints.find((c) => c.id === linkedComplaintId) || null;
                          setSelectedComplaint(found);
                          setTrackQuery(linkedComplaintId);
                          onSelectModule('track');
                        }}
                        className="rounded-lg bg-[#071B35] px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-[#159447]"
                      >
                        Track {linkedComplaintId} →
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 8. FEEDBACK & RATINGS
  // -------------------------------------------------------------------------
  if (activeModule === 'feedback') {
    return (
      <div className="space-y-4">
        {banner}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-lg font-bold text-[#071B35] dark:text-white">
                Feedback &amp; Resolution Ratings
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Rate completed civic works so municipal departments can track real citizen
                satisfaction.
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-xs">
              <div className="rounded-xl bg-[#F5F8FC] px-3.5 py-2 dark:bg-slate-900">
                <span className="text-slate-500">Pending: </span>
                <strong className="text-[#071B35] dark:text-white">{pendingReviewsCount}</strong>
              </div>
              {avgMyRating && (
                <div className="rounded-xl bg-emerald-50 px-3.5 py-2 font-bold text-[#159447]">
                  ★ {avgMyRating} avg
                </div>
              )}
            </div>
          </div>

          {resolvedComplaints.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <Star className="mx-auto h-9 w-9 text-amber-400" />
              <p className="mt-2 font-display text-sm font-bold text-[#071B35] dark:text-white">
                No resolved complaints ready to rate yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Once an Admin verifies and closes a report, it will appear right here for your
                rating.
              </p>
              <button
                type="button"
                onClick={() => onSelectModule('my-complaints')}
                className="mt-4 rounded-xl bg-[#071B35] px-4 py-2 text-xs font-semibold text-white dark:bg-[#159447]"
              >
                View My Complaints
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {resolvedComplaints.map((c) => {
                const currentRating = feedbackRatings[c.id] ?? c.citizenRating ?? 5;
                const currentNote = feedbackNotes[c.id] ?? c.citizenFeedback ?? '';
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 dark:border-slate-700 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold text-[#159447]">{c.id}</span>
                      {c.citizenRating && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-[#159447]">
                          Rated
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-sm font-bold text-[#071B35] dark:text-white">
                      {c.title}
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      {c.ward} · {c.department}
                    </p>

                    <div className="mt-3 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setFeedbackRatings({ ...feedbackRatings, [c.id]: n })}
                          aria-label={`Rate ${n} stars`}
                          className="transition-transform hover:scale-110"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              n <= currentRating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-bold text-[#071B35] dark:text-slate-200">
                        {RATING_LABELS[currentRating]}
                      </span>
                    </div>

                    {c.afterImageUrl && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-emerald-200/70">
                        <img
                          src={c.afterImageUrl}
                          alt="Verified resolution evidence"
                          className="h-28 w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {QUICK_FEEDBACK_TAGS.map((tag) => {
                        const isAdded = currentNote.toLowerCase().includes(tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              if (isAdded) return;
                              setFeedbackNotes({
                                ...feedbackNotes,
                                [c.id]: currentNote.trim() ? `${currentNote.trim()} · ${tag}` : tag,
                              });
                            }}
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${
                              isAdded
                                ? 'border-[#159447] bg-emerald-50 text-[#159447]'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-[#159447] hover:text-[#159447] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {isAdded ? '✓ ' : '+ '}
                            {tag}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={2}
                      value={currentNote}
                      onChange={(e) => setFeedbackNotes({ ...feedbackNotes, [c.id]: e.target.value })}
                      placeholder="Share your feedback about the quality and speed of resolution..."
                      className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      disabled={feedbackBusyId === c.id}
                      onClick={() => handleSubmitFeedback(c)}
                      className="mt-2.5 rounded-xl bg-[#159447] px-4 py-2 text-xs font-bold text-white hover:bg-[#117a3a] disabled:opacity-50"
                    >
                      {feedbackBusyId === c.id
                        ? 'Saving...'
                        : c.citizenRating
                        ? 'Update Feedback'
                        : 'Submit Feedback'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 9. HELP & SUPPORT
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-5">
      {/* Contact Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: 'Citizen Helpline',
            value: '1800-123-4567',
            sub: 'Toll-free · 9 AM – 9 PM',
            icon: Phone,
            tone: 'bg-emerald-50 text-[#159447]',
          },
          {
            title: 'Email Support',
            value: 'support@nagar360.in',
            sub: 'Grievance & account queries',
            icon: Mail,
            tone: 'bg-blue-50 text-blue-600',
          },
          {
            title: 'Civic Help Desk',
            value: 'Maurya Lok Complex',
            sub: 'Patna Municipal Corporation, Bihar',
            icon: MapPin,
            tone: 'bg-red-50 text-red-600',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="flex items-center gap-3.5 rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0D213B]"
            >
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">{card.title}</p>
                <p className="truncate font-display text-sm font-bold text-[#071B35] dark:text-white">
                  {card.value}
                </p>
                <p className="text-[10.5px] text-slate-400">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* FAQs */}
        <div className="rounded-2xl border border-[#E8EDF4] bg-white p-5 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="mb-4 flex items-center gap-2.5">
            <Headphones className="h-5 w-5 text-[#159447]" />
            <div>
              <h1 className="font-display text-base font-bold text-[#071B35] dark:text-white">
                Frequently Asked Questions
              </h1>
              <p className="text-[11px] text-slate-500">
                Quick answers for Patna citizens using NAGAR360
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {CITIZEN_FAQS.map((f, i) => (
              <div key={f.q} className="p-3.5 text-xs">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between gap-2 text-left font-bold text-[#071B35] dark:text-white"
                >
                  <span>{f.q}</span>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      openFaq === i ? 'rotate-90 text-[#159447]' : 'text-slate-400'
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <p className="mt-2 leading-relaxed text-slate-600 dark:text-slate-300">{f.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Support Chat */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-[#0D213B]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#071B35] px-5 py-3.5 text-xs font-bold text-white dark:border-slate-800">
            <span className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#4ADE80]" />
              Citizen Support Chat
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
              Quick Guide
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-slate-100 bg-[#F8FAFC] px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            {['Track my complaint', 'How to reopen?', 'Download receipt'].map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => void handleChatSend(qp)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#071B35] hover:border-[#159447] hover:text-[#159447] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {qp}
              </button>
            ))}
          </div>

          <div className="max-h-[340px] flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 ${
                    m.sender === 'user'
                      ? 'bg-[#159447] text-white'
                      : 'bg-[#F5F8FC] text-[#071B35] dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  <p className="leading-relaxed">{m.text}</p>
                  <span className="mt-0.5 block text-[9.5px] opacity-65">{m.time}</span>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleChatSend();
            }}
            className="flex gap-2 border-t border-slate-100 bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-800"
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
