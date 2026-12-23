import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  Globe,
  HardHat,
  Home,
  Linkedin,
  Loader2,
  MapPin,
  Menu,
  Play,
  Route,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  X,
  Youtube,
  FileBarChart2,
  FolderKanban,
  LayoutDashboard,
  Map as MapIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { NagarLogo } from '../components/NagarLogo';
import { PatnaMap } from '../components/PatnaMap';
import { NAGAR_ASSETS, PATNA_LOCATIONS } from '../lib/assets';
import type { DashboardModule, UserRole } from '../types';

interface HomePageProps {
  selectedCity: string;
  onSelectCity: (city: string) => void;
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateTransparency: () => void;
  onOpenPortal: (module: DashboardModule, role?: UserRole, label?: string) => void;
  onStartDemoSession?: (role: UserRole) => Promise<void> | void;
  demoLoadingRole?: UserRole | null;
}

const PREVIEW_TREND_DATA = [
  { m: 'Jan', v: 26 },
  { m: 'Feb', v: 38 },
  { m: 'Mar', v: 32 },
  { m: 'Apr', v: 46 },
  { m: 'May', v: 42 },
  { m: 'Jun', v: 58 },
  { m: 'Jul', v: 51 },
  { m: 'Aug', v: 69 },
  { m: 'Sep', v: 63 },
  { m: 'Oct', v: 78 },
  { m: 'Nov', v: 86 },
  { m: 'Dec', v: 94 },
];

const PREVIEW_MARKERS = [
  { id: 'p1', lat: 25.6184, lng: 85.1435, title: 'Waterlogging Hotspot', subtitle: 'Gandhi Maidan · Ward 1', badge: 'Critical', color: 'red' as const, symbol: '!' },
  { id: 'p2', lat: 25.6095, lng: 85.1372, title: 'Road Damage', subtitle: 'Fraser Road · Ward 9', badge: 'High', color: 'orange' as const, symbol: '!' },
  { id: 'p3', lat: 25.6152, lng: 85.1188, title: 'Waste Overflow', subtitle: 'East Boring Rd · Ward 12', badge: 'In Progress', color: 'blue' as const, symbol: 'W' },
  { id: 'p4', lat: 25.5978, lng: 85.1578, title: 'Drainage Cleared', subtitle: 'Kankarbagh · Ward 14', badge: 'Resolved', color: 'green' as const, symbol: '✓' },
  { id: 'p5', lat: 25.6079, lng: 85.0985, title: 'Streetlight Check', subtitle: 'Bailey Road · Ward 18', badge: 'Assigned', color: 'blue' as const, symbol: 'L' },
  { id: 'p6', lat: 25.6221, lng: 85.1512, title: 'Sump Station Active', subtitle: 'JP Ganga Path', badge: 'Normal', color: 'green' as const, symbol: '✓' },
];

export function HomePage({
  selectedCity,
  onSelectCity,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateTransparency,
  onOpenPortal,
  onStartDemoSession,
  demoLoadingRole = null,
}: HomePageProps) {
  const [openDropdown, setOpenDropdown] = useState<'platform' | 'modules' | 'city' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | 'terms' | 'contact' | null>(null);
  const [previewSearch, setPreviewSearch] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmittedName, setContactSubmittedName] = useState('');
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const navRef = useRef<HTMLDivElement | null>(null);

  const closeInfoModal = () => {
    setInfoModal(null);
    setContactSent(false);
    setContactError(null);
    setContactSubmittedName('');
    setContactForm({ name: '', email: '', message: '' });
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
        setShowDemoModal(false);
        if (infoModal) closeInfoModal();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [infoModal]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    const handleResize = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileMenuOpen(false);
    };
    mediaQuery.addEventListener('change', handleResize);
    return () => mediaQuery.removeEventListener('change', handleResize);
  }, []);

  useEffect(() => {
    if (!showDemoModal && !infoModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showDemoModal, infoModal]);

  const activeLocation =
    PATNA_LOCATIONS.find((l) => l.name === selectedCity) || PATNA_LOCATIONS[0];

  const previewMarkers = useMemo(() => {
    const query = previewSearch.trim().toLowerCase();
    if (!query) return PREVIEW_MARKERS;
    return PREVIEW_MARKERS.filter(
      (m) =>
        m.title.toLowerCase().includes(query) ||
        m.subtitle.toLowerCase().includes(query) ||
        m.badge.toLowerCase().includes(query)
    );
  }, [previewSearch]);

  const featureCards: {
    title: string;
    subtitle: string;
    icon: typeof MapIcon;
    iconBg: string;
    iconColor: string;
    target: DashboardModule;
  }[] = [
    {
      title: 'Unified GIS View',
      subtitle: 'All city data in one map',
      icon: MapIcon,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#159447]',
      target: 'gis',
    },
    {
      title: 'Smart Waste',
      subtitle: 'Track & Manage',
      icon: Trash2,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#159447]',
      target: 'waste',
    },
    {
      title: 'Mobility & Infrastructure',
      subtitle: 'Plan Better',
      icon: Route,
      iconBg: 'bg-slate-100',
      iconColor: 'text-[#071B35]',
      target: 'infrastructure',
    },
    {
      title: 'Civic Issues',
      subtitle: 'Report & Resolve',
      icon: AlertTriangle,
      iconBg: 'bg-red-50',
      iconColor: 'text-red-600',
      target: 'issues',
    },
    {
      title: 'Data-Driven Planning',
      subtitle: 'Build a Smarter City',
      icon: BarChart3,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#159447]',
      target: 'analytics',
    },
  ];

  const workflowSteps = [
    { num: '1', title: 'Report', role: '(Citizen)', icon: Smartphone, bg: 'bg-emerald-50 text-[#159447]' },
    { num: '2', title: 'GPS Capture', role: '(Location)', icon: MapPin, bg: 'bg-emerald-50 text-[#159447]' },
    { num: '3', title: 'Validate', role: '(Admin)', icon: Settings, bg: 'bg-slate-100 text-[#071B35]' },
    { num: '4', title: 'Field Action', role: '(Field Team)', icon: HardHat, bg: 'bg-emerald-50 text-[#159447]' },
    { num: '5', title: 'Verified Resolution', role: '(Resolved)', icon: CheckCircle2, bg: 'bg-emerald-50 text-[#159447]' },
  ];

  const scrollToSection = (id: string) => {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div id="home" className="min-h-screen bg-[#F5F8FC] text-[#071B35]">
      {/* Header / Navbar */}
      <header
        ref={navRef}
        className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
          <NagarLogo onClick={() => scrollToSection('home')} />

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-6 lg:flex">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="relative flex h-[72px] items-center gap-1.5 px-1 text-sm font-semibold text-[#071B35] whitespace-nowrap"
            >
              <Home className="h-4 w-4 text-[#071B35]" />
              Home
              <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-[#159447]" />
            </button>

            {/* Platform Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'platform'}
                aria-haspopup="menu"
                onClick={() => setOpenDropdown(openDropdown === 'platform' ? null : 'platform')}
                className="flex items-center gap-1 py-2 text-sm font-medium text-[#263445] transition-colors hover:text-[#159447] whitespace-nowrap"
              >
                Platform
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openDropdown === 'platform' ? 'rotate-180' : ''}`} />
              </button>
              {openDropdown === 'platform' && (
                <div role="menu" className="animate-nagar-dropdown absolute top-full left-0 mt-1 w-64 rounded-2xl border border-[#E8EDF4] bg-white p-2 shadow-xl">
                  {[
                    { label: 'Admin Dashboard', desc: 'Full municipal control center', mod: 'dashboard' as DashboardModule, role: 'admin' as UserRole },
                    { label: 'Citizen Panel', desc: 'Report & track civic issues', mod: 'dashboard' as DashboardModule, role: 'citizen' as UserRole },
                    { label: 'Field Team Panel', desc: 'On-ground task updates & GPS', mod: 'dashboard' as DashboardModule, role: 'field' as UserRole },
                    { label: 'Real-Time Insights', desc: 'See live preview below', mod: null, role: undefined },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setOpenDropdown(null);
                        if (item.mod) onOpenPortal(item.mod, item.role, item.label);
                        else scrollToSection('insights');
                      }}
                      className="flex w-full flex-col items-start rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F8FC]"
                    >
                      <span className="text-sm font-semibold text-[#071B35]">{item.label}</span>
                      <span className="text-xs text-slate-500">{item.desc}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Modules Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openDropdown === 'modules'}
                aria-haspopup="menu"
                onClick={() => setOpenDropdown(openDropdown === 'modules' ? null : 'modules')}
                className="flex items-center gap-1 py-2 text-sm font-medium text-[#263445] transition-colors hover:text-[#159447] whitespace-nowrap"
              >
                Modules
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openDropdown === 'modules' ? 'rotate-180' : ''}`} />
              </button>
              {openDropdown === 'modules' && (
                <div role="menu" className="animate-nagar-dropdown absolute top-full left-0 mt-1 grid w-[420px] grid-cols-2 gap-1 rounded-2xl border border-[#E8EDF4] bg-white p-2.5 shadow-xl">
                  {[
                    { label: 'Smart GIS Map', mod: 'gis' as DashboardModule },
                    { label: 'Civic Issues', mod: 'issues' as DashboardModule },
                    { label: 'Waste Management', mod: 'waste' as DashboardModule },
                    { label: 'Mobility & Infra', mod: 'infrastructure' as DashboardModule },
                    { label: 'Reports & Analytics', mod: 'analytics' as DashboardModule },
                    { label: 'Project Management', mod: 'projects' as DashboardModule },
                    { label: 'Field Team Ops', mod: 'field-team' as DashboardModule },
                    { label: 'Alerts & Notifications', mod: 'notifications' as DashboardModule },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setOpenDropdown(null);
                        onOpenPortal(item.mod, 'admin');
                      }}
                      className="rounded-xl px-3 py-2 text-left text-sm font-medium text-[#263445] transition-colors hover:bg-emerald-50 hover:text-[#159447]"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="py-2 text-sm font-medium text-[#263445] transition-colors hover:text-[#159447] whitespace-nowrap"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('insights')}
              className="py-2 text-sm font-medium text-[#263445] transition-colors hover:text-[#159447] whitespace-nowrap"
            >
              Insights
            </button>
            <button
              type="button"
              onClick={onNavigateTransparency}
              className="py-2 text-sm font-medium text-[#159447] transition-colors hover:text-[#117a3a] whitespace-nowrap"
            >
              Transparency
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('contact')}
              className="py-2 text-sm font-medium text-[#263445] transition-colors hover:text-[#159447] whitespace-nowrap"
            >
              Contact
            </button>
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-3">
            <div className="relative hidden sm:block">
              <button
                type="button"
                aria-expanded={openDropdown === 'city'}
                aria-haspopup="listbox"
                onClick={() => setOpenDropdown(openDropdown === 'city' ? null : 'city')}
                className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F5F8FC] px-3.5 py-2 text-xs font-semibold text-[#071B35] transition-colors hover:border-slate-300 whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5 text-[#071B35]" />
                {selectedCity}
                <ChevronDown className={`h-3.5 w-3.5 text-slate-500 transition-transform ${openDropdown === 'city' ? 'rotate-180' : ''}`} />
              </button>
              {openDropdown === 'city' && (
                <div role="listbox" className="animate-nagar-dropdown absolute top-full right-0 mt-1 w-56 rounded-2xl border border-[#E8EDF4] bg-white p-1.5 shadow-xl">
                  {PATNA_LOCATIONS.map((loc) => (
                    <button
                      key={loc.name}
                      type="button"
                      onClick={() => {
                        onSelectCity(loc.name);
                        setOpenDropdown(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium ${
                        selectedCity === loc.name
                          ? 'bg-emerald-50 text-[#159447]'
                          : 'text-[#263445] hover:bg-[#F5F8FC]'
                      }`}
                    >
                      <span>{loc.label}</span>
                      {selectedCity === loc.name && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onNavigateRegister}
              className="hidden items-center gap-1.5 rounded-full border border-[#159447] bg-white px-4 py-2 text-sm font-semibold text-[#159447] transition-colors hover:bg-emerald-50 sm:flex whitespace-nowrap"
            >
              Citizen Register
            </button>

            <button
              type="button"
              onClick={onNavigateLogin}
              className="flex items-center gap-2 rounded-full bg-[#071B35] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#0E294D] whitespace-nowrap"
            >
              <User className="h-4 w-4" />
              Login
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#071B35] lg:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="animate-nagar-dropdown border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <div className="mb-3 sm:hidden">
              <label htmlFor="mobile-city-select" className="mb-1 block px-1 text-[11px] font-semibold text-slate-500">
                Location
              </label>
              <select
                id="mobile-city-select"
                value={selectedCity}
                onChange={(e) => onSelectCity(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-[#F5F8FC] px-3 py-2 text-sm font-medium text-[#071B35] focus:border-[#159447] focus:outline-none"
              >
                {PATNA_LOCATIONS.map((loc) => (
                  <option key={loc.name} value={loc.name}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <button type="button" onClick={() => scrollToSection('home')} className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#159447] bg-emerald-50">
                Home
              </button>
              <button type="button" onClick={() => onOpenPortal('dashboard', 'admin')} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#263445] hover:bg-[#F5F8FC]">
                Explore Dashboard
              </button>
              <button type="button" onClick={() => onOpenPortal('gis', 'admin')} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#263445] hover:bg-[#F5F8FC]">
                Smart GIS Map
              </button>
              <button type="button" onClick={() => onOpenPortal('report', 'citizen', 'Citizen Reporting')} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#263445] hover:bg-[#F5F8FC]">
                Citizen Reporting
              </button>
              <button type="button" onClick={() => scrollToSection('insights')} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#263445] hover:bg-[#F5F8FC]">
                Insights
              </button>
              <button type="button" onClick={() => scrollToSection('how-it-works')} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#263445] hover:bg-[#F5F8FC]">
                How It Works
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); onNavigateTransparency(); }} className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#159447] hover:bg-emerald-50">
                Public Transparency Portal
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); setInfoModal('contact'); }} className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#263445] hover:bg-[#F5F8FC]">
                Contact
              </button>
              <button type="button" onClick={() => { setMobileMenuOpen(false); onNavigateRegister(); }} className="mt-1 rounded-lg bg-[#159447] px-3 py-2.5 text-left text-sm font-semibold text-white">
                Citizen Register
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative flex min-h-[470px] w-full items-center overflow-hidden bg-[#071B35] sm:min-h-[520px] lg:min-h-[540px]">
        <img
          src={NAGAR_ASSETS.heroAerial}
          alt="Aerial photograph of Patna city with Ganga river, bridge, greenery and heritage dome"
          referrerPolicy="no-referrer"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Left-weighted dark gradient overlay for readable typography */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(7,27,53,0.92) 0%, rgba(7,27,53,0.74) 40%, rgba(7,27,53,0.22) 72%, rgba(7,27,53,0.10) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pt-12 pb-20 sm:px-6 lg:px-10 lg:pb-24">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#159447]/90 px-4 py-1.5 text-xs font-semibold text-white shadow-sm">
              <Building2 className="h-3.5 w-3.5" />
              Intelligent Spatial Infrastructure
            </div>

            <h1 className="mt-5 font-display text-5xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-[68px] lg:leading-[1.02]">
              NAGAR<span className="text-[#4ADE80]">360</span>
            </h1>

            <p className="mt-3 font-display text-xl font-semibold text-white sm:text-2xl lg:text-[28px]">
              One City. One Map. A Smarter{' '}
              <span className="text-[#4ADE80]">Patna.</span>
            </p>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-200 sm:text-base">
              A unified geospatial platform that brings civic reports,
              infrastructure and field work onto one city map.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenPortal('dashboard', 'admin')}
                className="inline-flex items-center gap-2 rounded-full bg-[#159447] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/30 transition-all hover:-translate-y-0.5 hover:bg-[#117a3a] whitespace-nowrap"
              >
                Explore Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowDemoModal(true)}
                className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-[#071B35]/55 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-[#071B35]/80 whitespace-nowrap"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#071B35]">
                  <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                </span>
                Watch Demo
              </button>
            </div>
          </div>
        </div>

        {/* Bottom-right Patna location marker */}
        <button
          type="button"
          onClick={() => onOpenPortal('gis', 'admin')}
          className="absolute right-6 bottom-12 z-10 hidden items-center gap-2 rounded-full bg-[#071B35]/85 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-[#071B35] sm:flex lg:right-10"
        >
          <MapPin className="h-3.5 w-3.5 text-[#4ADE80]" />
          {selectedCity}
        </button>
      </section>

      {/* Five Horizontal Feature Cards */}
      <section className="relative z-20 mx-auto -mt-8 max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => onOpenPortal(card.target, 'admin', card.title)}
                className="group flex items-center justify-between gap-3 rounded-[16px] border border-[#E8EDF4] bg-white px-4 py-4 text-left shadow-[0_8px_24px_rgba(7,27,53,0.06)] transition-all duration-200 hover:-translate-y-1 hover:border-[#159447]/40 hover:shadow-[0_12px_28px_rgba(7,27,53,0.10)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}>
                    <Icon className={`h-5 w-5 ${card.iconColor}`} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-[13.5px] font-bold text-[#071B35]">
                      {card.title}
                    </h2>
                    <p className="truncate text-[11.5px] text-slate-500">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#071B35] transition-transform group-hover:translate-x-0.5 group-hover:text-[#159447]" />
              </button>
            );
          })}
        </div>
      </section>

      {/* Dashboard Preview Section */}
      <section
        id="insights"
        className="relative mt-10 scroll-mt-[72px] overflow-hidden bg-gradient-to-b from-[#F5F8FC] via-[#EEF4FA] to-[#E6EFF8] py-14 lg:py-16"
      >
        {/* Right-side real Patna heritage building photo fading softly into soft blue background */}
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[56%] lg:block">
          <img
            src={NAGAR_ASSETS.heritageBuilding}
            alt="Historic Patna civic building architecture"
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-center opacity-85"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, #EEF4FA 0%, rgba(238,244,250,0.88) 28%, rgba(238,244,250,0.35) 62%, rgba(238,244,250,0.12) 100%)',
            }}
          />
        </div>

        <div className="relative z-10 mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-10">
          {/* Left: Interactive Dashboard Preview */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[18px] border border-white/90 bg-white shadow-[0_18px_48px_rgba(7,27,53,0.16)]">
              <div className="grid grid-cols-12">
                {/* Mini Navy Sidebar */}
                <div className="col-span-3 hidden flex-col bg-[#071B35] p-3 text-white sm:flex">
                  <div className="mb-4 px-1">
                    <div className="font-display text-sm font-extrabold tracking-tight">
                      <span className="text-white">NAGAR</span>
                      <span className="text-[#4ADE80]">360</span>
                    </div>
                  </div>
                  <div className="space-y-1 text-[11px] font-medium">
                    {[
                      { label: 'Dashboard', icon: LayoutDashboard, active: true, mod: 'dashboard' as DashboardModule },
                      { label: 'Map View', icon: MapIcon, mod: 'gis' as DashboardModule },
                      { label: 'Reports', icon: FileBarChart2, mod: 'issues' as DashboardModule },
                      { label: 'Analytics', icon: BarChart3, mod: 'analytics' as DashboardModule },
                      { label: 'Projects', icon: FolderKanban, mod: 'projects' as DashboardModule },
                      { label: 'Settings', icon: Settings, mod: 'settings' as DashboardModule },
                    ].map((nav) => {
                      const NavIcon = nav.icon;
                      return (
                        <button
                          key={nav.label}
                          type="button"
                          onClick={() => onOpenPortal(nav.mod, 'admin')}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                            nav.active
                              ? 'bg-[#159447] text-white'
                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <NavIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{nav.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Main Mini Dashboard Body */}
                <div className="col-span-12 bg-[#F8FAFC] p-3 sm:col-span-9">
                  <div className="mb-2.5 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={previewSearch}
                        onChange={(e) => setPreviewSearch(e.target.value)}
                        placeholder="Search locations..."
                        aria-label="Search preview locations"
                        className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs text-[#071B35] focus:border-[#159447] focus:outline-none"
                      />
                      {previewSearch && (
                        <button
                          type="button"
                          onClick={() => setPreviewSearch('')}
                          aria-label="Clear location search"
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-[#071B35]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <select
                      value={selectedCity}
                      onChange={(e) => onSelectCity(e.target.value)}
                      aria-label="Preview location"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#071B35] focus:border-[#159447] focus:outline-none"
                    >
                      {PATNA_LOCATIONS.map((loc) => (
                        <option key={loc.name} value={loc.name}>
                          {loc.name.replace(', Bihar', '')}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="relative sm:col-span-7">
                      <PatnaMap
                        center={[activeLocation.lat, activeLocation.lng]}
                        zoom={activeLocation.zoom}
                        markers={previewMarkers}
                        heightClass="h-[235px]"
                        styleMode="streets"
                      />
                      {previewMarkers.length === 0 && (
                        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/75 p-4 text-center backdrop-blur-[2px]">
                          <div className="pointer-events-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
                            <p className="text-xs font-semibold text-[#071B35]">No matching markers</p>
                            <button
                              type="button"
                              onClick={() => setPreviewSearch('')}
                              className="mt-1 text-[11px] font-semibold text-[#159447] hover:underline"
                            >
                              Reset search
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-2.5 sm:col-span-5">
                      <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                        <p className="mb-2 text-[11px] font-bold text-[#071B35]">Priority Issues</p>
                        <div className="space-y-1.5 text-[11px]">
                          {[
                            { label: 'Critical', count: 24, color: 'text-red-600 bg-red-50' },
                            { label: 'High', count: 47, color: 'text-amber-600 bg-amber-50' },
                            { label: 'In Progress', count: 62, color: 'text-blue-600 bg-blue-50' },
                            { label: 'Resolved', count: 120, color: 'text-[#159447] bg-emerald-50' },
                          ].map((row) => (
                            <div key={row.label} className="flex items-center justify-between">
                              <span className="flex items-center gap-2 font-medium text-[#263445]">
                                <span className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${row.color}`}>
                                  {row.label[0]}
                                </span>
                                {row.label}
                              </span>
                              <span className="font-bold text-[#071B35] tabular-nums">{row.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex-1 rounded-xl border border-slate-200/80 bg-white p-2.5">
                        <p className="mb-1 text-[11px] font-bold text-[#071B35]">Monthly Trends</p>
                        <div className="h-[68px] w-full min-w-0">
                          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={68}>
                            <BarChart data={PREVIEW_TREND_DATA}>
                              <XAxis dataKey="m" hide />
                              <Tooltip
                                cursor={{ fill: '#F1F5F9' }}
                                formatter={(value) => [String(value), 'Resolved']}
                                contentStyle={{ fontSize: '10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}
                              />
                              <Bar dataKey="v" fill="#159447" radius={[3, 3, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Editorial Insights Copy */}
          <div className="lg:col-span-6 lg:pl-8">
            <div className="max-w-lg rounded-2xl bg-white/80 p-6 backdrop-blur-sm lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#071B35] sm:text-3xl lg:text-[32px]">
                Real-Time Insights for Smarter Decisions
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#263445] sm:text-[15px]">
                Visualize, analyze and act — with a unified GIS dashboard that
                brings Patna&apos;s civic data together.
              </p>

              <ul className="mt-5 space-y-2.5">
                {[
                  'Track issues by location',
                  'Prioritize critical areas',
                  'Monitor resolution progress',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-sm font-medium text-[#071B35]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#159447] text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => onOpenPortal('dashboard', 'admin')}
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#159447] px-7 py-3 text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#117a3a]"
              >
                Explore Platform
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="scroll-mt-[72px] border-t border-[#E8EDF4] bg-white py-12 lg:py-14">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xs shrink-0">
              <h2 className="font-display text-2xl font-bold text-[#071B35] sm:text-[26px]">
                How It Works?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                From a report to a verified solution — in just a few steps.
              </p>
              <div className="mt-4 h-1 w-10 rounded-full bg-[#159447]" />
            </div>

            <div className="grid flex-1 grid-cols-2 gap-6 sm:grid-cols-3 lg:flex lg:items-center lg:justify-between lg:gap-2">
              {workflowSteps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div key={step.num} className="flex items-center gap-2 lg:flex-1">
                    <div className="flex flex-1 flex-col items-center text-center">
                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-full shadow-sm ring-1 ring-slate-100 transition-transform hover:scale-105 ${step.bg}`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <h3 className="mt-2.5 text-xs font-bold text-[#071B35] sm:text-[13px]">
                        {step.num}. {step.title}
                      </h3>
                      <span className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {step.role}
                      </span>
                    </div>
                    {idx < workflowSteps.length - 1 && (
                      <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 lg:block" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Explore NAGAR360 – Role Portal Access */}
      <section
        id="explore-demo"
        className="scroll-mt-[72px] border-t border-[#E8EDF4] bg-[#F5F8FC] py-14 lg:py-16"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-[11px] font-bold tracking-[0.08em] text-[#159447] uppercase">
                <ShieldCheck className="h-3.5 w-3.5 text-[#159447]" />
                Role-Verified Portal Access
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#071B35] sm:text-3xl lg:text-[34px]">
                Access Your NAGAR360 Portal
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#263445]/80 sm:text-[15px]">
                Sign in securely to your assigned workspace. Citizens can sign in or create a free account; Admin and Field Team use authorized login only.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#263445]">
              <FlaskConical className="h-4 w-4 shrink-0 text-[#159447]" />
              Server-side RBAC protection on every account
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                role: 'citizen' as UserRole,
                title: 'CITIZEN PORTAL',
                badge: 'Sign In / Create Account',
                accent: 'bg-[#159447]',
                accentSoft: 'bg-emerald-50 text-[#159447]',
                borderHover: 'hover:border-[#159447]',
                btnClass: 'bg-[#159447] hover:bg-[#117a3a] text-white',
                icon: User,
                description:
                  'Report civic issues with photo & GPS, track complaint status, print receipts, and rate resolved works.',
                cta: 'Citizen Sign In / Register',
              },
              {
                role: 'field' as UserRole,
                title: 'FIELD TEAM PORTAL',
                badge: 'Login Only',
                accent: 'bg-[#2563EB]',
                accentSoft: 'bg-blue-50 text-[#2563EB]',
                borderHover: 'hover:border-[#2563EB]',
                btnClass: 'bg-[#2563EB] hover:bg-blue-700 text-white',
                icon: HardHat,
                description:
                  'Manage assigned tasks, daily schedules, GPS navigation, completion checklists, and photo evidence.',
                cta: 'Field Team Login',
              },
              {
                role: 'admin' as UserRole,
                title: 'ADMIN COMMAND CENTER',
                badge: 'Login Only',
                accent: 'bg-[#071B35]',
                accentSoft: 'bg-amber-50 text-amber-700',
                borderHover: 'hover:border-[#071B35]',
                btnClass: 'bg-[#071B35] hover:bg-[#0E294D] text-white',
                icon: LayoutDashboard,
                description:
                  'Oversee all complaints, work verifications, SLA escalations, GIS heatmaps, departments, and audits.',
                cta: 'Admin Login',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.role}
                  className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white shadow-[0_6px_22px_rgba(7,27,53,0.05)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(7,27,53,0.10)] ${card.borderHover}`}
                >
                  <div className={`h-1.5 w-full ${card.accent}`} />
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${card.accentSoft}`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase ${
                        card.role === 'citizen'
                          ? 'bg-emerald-50 text-[#159447]'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {card.badge}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-base font-extrabold tracking-wide text-[#071B35]">
                      {card.title}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-[#263445]/80">
                      {card.description}
                    </p>

                    <div className="mt-6 space-y-2">
                      <button
                        type="button"
                        onClick={() => onOpenPortal('dashboard', card.role, card.title)}
                        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${card.btnClass}`}
                      >
                        {card.cta}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </button>
                      {onStartDemoSession && (
                        <button
                          type="button"
                          disabled={demoLoadingRole !== null}
                          onClick={() => onStartDemoSession(card.role)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#263445] transition-colors hover:border-[#159447] hover:bg-emerald-50 hover:text-[#159447] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {demoLoadingRole === card.role ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Opening Showcase...
                            </>
                          ) : (
                            <>
                              <FlaskConical className="h-3.5 w-3.5" />
                              View Static Demo Preview
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            All portals require verified login credentials. Demo Previews display <strong>static read-only showcase data</strong> — changes made in real Citizen, Field, or Admin accounts never affect the Demo Preview.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#071B35] text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <NagarLogo variant="dark" compact onClick={() => scrollToSection('home')} />

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-slate-300">
              <button type="button" onClick={() => setInfoModal('about')} className="hover:text-white">
                About
              </button>
              <span className="text-slate-600">|</span>
              <button type="button" onClick={() => setInfoModal('privacy')} className="hover:text-white">
                Privacy Policy
              </button>
              <span className="text-slate-600">|</span>
              <button type="button" onClick={() => setInfoModal('terms')} className="hover:text-white">
                Terms of Service
              </button>
              <span className="text-slate-600">|</span>
              <button type="button" onClick={onNavigateTransparency} className="hover:text-white">
                Transparency
              </button>
              <span className="text-slate-600">|</span>
              <button type="button" onClick={() => setInfoModal('contact')} className="hover:text-white">
                Contact
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <div className="flex items-center gap-3 text-slate-200">
                <span className="text-xs text-slate-400">Follow Us:</span>
                <button type="button" onClick={() => setInfoModal('about')} aria-label="YouTube updates info" className="transition-colors hover:text-[#4ADE80]"><Youtube className="h-4 w-4" /></button>
                <button type="button" onClick={() => setInfoModal('about')} aria-label="LinkedIn updates info" className="transition-colors hover:text-[#4ADE80]"><Linkedin className="h-4 w-4" /></button>
                <button type="button" onClick={onNavigateTransparency} aria-label="Public Transparency Portal" className="transition-colors hover:text-[#4ADE80]"><Globe className="h-4 w-4" /></button>
              </div>
              <span className="hidden h-4 w-px bg-slate-700 lg:inline-block" />
              <p className="text-xs italic text-slate-300">
                © 2026 NAGAR360 · Building a Smarter, Greener Patna
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11.5px] text-slate-300 sm:flex-row">
            <p>
              Created by <span className="font-bold text-[#4ADE80]">Team CipherNova</span>
            </p>
            <p>
              Designed by <span className="font-semibold text-white">Krishna</span> &amp;{' '}
              <span className="font-semibold text-white">Minakshi</span>
            </p>
          </div>
        </div>
      </footer>

      {/* Watch Demo Modal */}
      {showDemoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDemoModal(false);
          }}
          className="animate-nagar-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/70 p-4 backdrop-blur-sm"
        >
          <div className="animate-nagar-modal w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="demo-modal-title" className="font-display text-lg font-bold text-[#071B35]">
                  NAGAR360 Platform Walkthrough
                </h3>
                <p className="text-xs text-slate-500">
                  Interactive pilot overview for Patna, Bihar
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100"
                aria-label="Close demo dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6">
              <div className="relative overflow-hidden rounded-xl bg-[#071B35]">
                <img
                  src={NAGAR_ASSETS.bridgeMobility}
                  alt="Patna urban bridge and elevated road corridor"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="h-60 w-full object-cover opacity-80"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#071B35] via-[#071B35]/40 to-transparent p-5 text-white">
                  <p className="text-xs font-semibold text-[#4ADE80]">Guided Interactive Tour</p>
                  <p className="mt-1 text-base font-bold">
                    One unified spatial database powering citizens, field teams, and city admins.
                  </p>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  {
                    role: 'admin' as UserRole,
                    title: 'Admin Panel',
                    desc: 'GIS, analytics, fleet & project monitoring',
                    mod: 'dashboard' as DashboardModule,
                  },
                  {
                    role: 'citizen' as UserRole,
                    title: 'Citizen Panel',
                    desc: 'Submit photo + GPS complaints & track status',
                    mod: 'report' as DashboardModule,
                  },
                  {
                    role: 'field' as UserRole,
                    title: 'Field Team Panel',
                    desc: 'View assigned tasks & upload work evidence',
                    mod: 'dashboard' as DashboardModule,
                  },
                ].map((item) => (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => {
                        setShowDemoModal(false);
                        onOpenPortal(item.mod, item.role, item.title);
                      }}
                      className="rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:border-[#159447] hover:bg-emerald-50/50"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#071B35]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">{item.desc}</p>
                    </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Info / Contact Modal */}
      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="info-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeInfoModal();
          }}
          className="animate-nagar-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-[#071B35]/60 p-4 backdrop-blur-sm"
        >
          <div className="animate-nagar-modal w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 id="info-modal-title" className="font-display text-lg font-bold text-[#071B35]">
                {infoModal === 'privacy'
                  ? 'Privacy Policy'
                  : infoModal === 'terms'
                  ? 'Terms of Service'
                  : infoModal === 'about'
                  ? 'About NAGAR360'
                  : 'Contact NAGAR360'}
              </h3>
              <button
                type="button"
                onClick={closeInfoModal}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 text-sm leading-relaxed text-[#263445]">
              {infoModal === 'about' && (
                <div className="space-y-3">
                  <p>
                    NAGAR360 is an intelligent spatial infrastructure platform designed around
                    Patna, Bihar to unite civic complaints, ward boundaries, solid waste fleet
                    operations, roads, drainage, streetlights, and public works projects on a single
                    GIS map.
                  </p>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-[#071B35]">
                    <p>
                      Created by <strong className="text-[#159447]">Team CipherNova</strong> · Designed by{' '}
                      <strong>Krishna &amp; Minakshi</strong>
                    </p>
                  </div>
                </div>
              )}
              {infoModal === 'privacy' && (
                <p>
                  Location permissions (GPS) are requested solely when submitting or inspecting
                  geo-tagged civic reports. Uploaded photos and complaint records are used strictly
                  for municipal routing, verification, and resolution tracking.
                </p>
              )}
              {infoModal === 'terms' && (
                <p>
                  This interactive platform runs with illustrative municipal demonstration data
                  for Patna wards. Submitted demo complaints, tasks, and settings are stored for
                  workflow evaluation and are clearly distinguished from live government feeds.
                </p>
              )}
              {infoModal === 'contact' && (
                <div>
                  {contactSent ? (
                    <div className="rounded-xl bg-emerald-50 p-4 text-center text-[#159447]">
                      <CheckCircle2 className="mx-auto mb-2 h-7 w-7" />
                      <p className="font-semibold">
                        Thank you{contactSubmittedName ? `, ${contactSubmittedName}` : ''}!
                      </p>
                      <p className="mt-1 text-xs">
                        Your inquiry has been noted for the Patna pilot preview (demo mode — no external email sent).
                      </p>
                      <button
                        type="button"
                        onClick={closeInfoModal}
                        className="mt-3 rounded-lg bg-[#159447] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#117a3a]"
                      >
                        Done
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = contactForm.name.trim();
                        const email = contactForm.email.trim();
                        const message = contactForm.message.trim();
                        if (!name || !email || !message) {
                          setContactError('Please fill in your name, email, and message.');
                          return;
                        }
                        setContactError(null);
                        setContactSubmittedName(name);
                        setContactSent(true);
                      }}
                      className="space-y-3"
                    >
                      <p className="text-xs text-slate-500">
                        Helpline: 1800-123-4567 (9 AM – 9 PM) · support@nagar360.in
                      </p>
                      {contactError && (
                        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                          {contactError}
                        </p>
                      )}
                      <input
                        type="text"
                        required
                        placeholder="Your full name"
                        aria-label="Your full name"
                        value={contactForm.name}
                        onChange={(e) => {
                          setContactError(null);
                          setContactForm({ ...contactForm, name: e.target.value });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#159447] focus:outline-none"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Email address"
                        aria-label="Email address"
                        value={contactForm.email}
                        onChange={(e) => {
                          setContactError(null);
                          setContactForm({ ...contactForm, email: e.target.value });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#159447] focus:outline-none"
                      />
                      <textarea
                        required
                        rows={3}
                        placeholder="How can we help?"
                        aria-label="Message"
                        value={contactForm.message}
                        onChange={(e) => {
                          setContactError(null);
                          setContactForm({ ...contactForm, message: e.target.value });
                        }}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#159447] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="w-full rounded-xl bg-[#159447] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#117a3a]"
                      >
                        Send Message
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
