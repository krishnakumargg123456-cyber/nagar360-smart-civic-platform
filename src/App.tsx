/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  AuditSecurityModule,
  SlaEscalationModule,
  TransparencyAdminModule,
  WorkVerificationModule,
} from './components/portal/AdminOpsModules';
import { AnalyticsModule } from './components/portal/AnalyticsModule';
import { CitizenDashboard } from './components/portal/CitizenDashboard';
import { CivicIssuesModule } from './components/portal/CivicIssuesModule';
import { DepartmentManagementModule } from './components/portal/DepartmentManagementModule';
import { FieldDashboard } from './components/portal/FieldDashboard';
import { FieldTeamModule } from './components/portal/FieldTeamModule';
import { GisMapModule } from './components/portal/GisMapModule';
import { InfrastructureModule } from './components/portal/InfrastructureModule';
import { NotificationsModule } from './components/portal/NotificationsModule';
import { OverviewModule } from './components/portal/OverviewModule';
import { PortalShell } from './components/portal/PortalShell';
import { ProjectsModule } from './components/portal/ProjectsModule';
import { SettingsHelpModule } from './components/portal/SettingsHelpModule';
import { UserManagementModule } from './components/portal/UserManagementModule';
import { WasteModule } from './components/portal/WasteModule';
import { api, setAuthToken } from './lib/api';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PublicTransparencyPage } from './pages/PublicTransparencyPage';
import type {
  AppView,
  AuthUser,
  BootstrapPayload,
  CitizenModule,
  CitySettings,
  DashboardModule,
  FieldModule,
  UserRole,
} from './types';

function getRolePath(role: UserRole): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'field') return '/field/dashboard';
  return '/citizen/dashboard';
}

function resolveViewFromPath(pathname: string): AppView {
  if (pathname === '/login') return 'login';
  if (pathname === '/register') return 'register';
  if (pathname === '/reset-password') return 'reset-password';
  if (pathname === '/transparency') return 'transparency';
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/citizen') ||
    pathname.startsWith('/field')
  ) {
    return 'portal';
  }
  return 'home';
}

function getResetTokenFromSearch(): string {
  const params = new URLSearchParams(window.location.search);
  return (params.get('token') || '').trim();
}

export default function App() {
  const [view, setView] = useState<AppView>(() =>
    resolveViewFromPath(window.location.pathname)
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeModule, setActiveModule] = useState<DashboardModule>('dashboard');
  const [pendingDestination, setPendingDestination] = useState<{
    module: DashboardModule;
    role: UserRole;
    label?: string;
  } | null>(null);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState('Patna, Bihar');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [resetToken, setResetToken] = useState<string>(() => getResetTokenFromSearch());
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const navigate = useCallback((path: string, nextView: AppView) => {
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== path) {
      window.history.pushState({}, '', path);
    }
    setResetToken(getResetTokenFromSearch());
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const loadData = useCallback(async (silent = false) => {
    if (silent) setIsSyncing(true);
    else setLoading(true);
    try {
      const payload = await api.getBootstrap();
      setData(payload);
      setLastSyncedAt(new Date());
    } catch (err) {
      console.error('Failed to load NAGAR360 data:', err);
    } finally {
      if (silent) setIsSyncing(false);
      else setLoading(false);
    }
  }, []);

  // Strict route guard: redirect unauthenticated or wrong-role URL access
  useEffect(() => {
    const syncRoute = () => {
      const path = window.location.pathname;
      const desired = resolveViewFromPath(path);

      if (desired === 'portal') {
        if (!user) {
          navigate('/login', 'login');
          return;
        }
        const expected = getRolePath(user.role);
        if (!path.startsWith(expected.replace('/dashboard', ''))) {
          window.history.replaceState({}, '', expected);
        }
        setView('portal');
        return;
      }
      if (desired === 'reset-password') {
        setResetToken(getResetTokenFromSearch());
      }
      setView(desired);
    };

    syncRoute();
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, [user, navigate]);

  // Reload strictly role-scoped data whenever authenticated user changes
  useEffect(() => {
    if (user) {
      loadData(false);
    } else {
      setData(null);
      setLastSyncedAt(null);
    }
  }, [user, loadData]);

  // Automatic live polling so Admin (and all roles) see citizen & field updates automatically
  const refreshRateSetting = data?.settings?.refreshRate || '30 sec';
  useEffect(() => {
    if (!user) return;
    const intervalMs =
      refreshRateSetting === 'Real-time'
        ? 10_000
        : refreshRateSetting === '30 sec'
        ? 30_000
        : refreshRateSetting === '1 min'
        ? 60_000
        : 300_000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadData(true);
      }
    }, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadData(true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, refreshRateSetting, loadData]);

  // Sync Tailwind v4 `.dark` class with Admin theme setting
  useEffect(() => {
    const isDark =
      view === 'portal' &&
      user?.role === 'admin' &&
      data?.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
  }, [view, user?.role, data?.settings.theme]);

  const enterPortalWithRole = (
    module: DashboardModule,
    role: UserRole = 'admin',
    label?: string
  ) => {
    setAccessDeniedMsg(null);
    if (!user) {
      setPendingDestination({ module, role, label });
      navigate('/login', 'login');
      return;
    }
    if (user.role === role) {
      setActiveModule(module);
      navigate(getRolePath(user.role), 'portal');
      return;
    }
    setAccessDeniedMsg(
      `Access Denied: "${label || module}" is restricted to ${
        role === 'field' ? 'Field Team' : role === 'admin' ? 'Admin' : 'Citizen'
      } accounts. Redirected to your ${
        user.role === 'field' ? 'Field Team' : user.role === 'admin' ? 'Admin' : 'Citizen'
      } dashboard.`
    );
    setActiveModule('dashboard');
    navigate(getRolePath(user.role), 'portal');
  };

  const handleAuthenticated = (authUser: AuthUser) => {
    setUser(authUser);
    if (pendingDestination) {
      if (pendingDestination.role === authUser.role) {
        setActiveModule(pendingDestination.module);
        setAccessDeniedMsg(null);
      } else {
        setActiveModule('dashboard');
        setAccessDeniedMsg(
          `Access Denied: "${pendingDestination.label || pendingDestination.module}" requires ${
            pendingDestination.role === 'field' ? 'Field Team' : pendingDestination.role
          } permissions. You have been taken to your own dashboard.`
        );
      }
      setPendingDestination(null);
    } else {
      setActiveModule('dashboard');
      setAccessDeniedMsg(null);
    }
    navigate(getRolePath(authUser.role), 'portal');
  };

  const handleLogout = () => {
    api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    setData(null);
    setPendingDestination(null);
    setAccessDeniedMsg(null);
    setActiveModule('dashboard');
    document.documentElement.classList.remove('dark');
    navigate('/', 'home');
  };

  const handleSettingsUpdated = (next: CitySettings) => {
    setData((prev) => (prev ? { ...prev, settings: next } : prev));
  };

  const handleStartDemoSession = async (role: UserRole) => {
    setDemoError(null);
    setDemoLoadingRole(role);
    try {
      const res = await api.startDemoSession(role);
      setAuthToken(res.token);
      setPendingDestination(null);
      setAccessDeniedMsg(null);
      setActiveModule('dashboard');
      setUser(res.user);
      navigate(getRolePath(res.user.role), 'portal');
    } catch (err) {
      setDemoError(
        err instanceof Error ? err.message : 'Unable to start demo preview. Please try again.'
      );
    } finally {
      setDemoLoadingRole(null);
    }
  };

  if (view === 'transparency') {
    return (
      <PublicTransparencyPage
        onBackHome={() => navigate('/', 'home')}
        onNavigateLogin={() => navigate('/login', 'login')}
      />
    );
  }

  if (view === 'login' || view === 'register' || view === 'reset-password') {
    return (
      <LoginPage
        initialMode={
          view === 'register' ? 'register' : view === 'reset-password' ? 'reset' : 'login'
        }
        resetToken={resetToken}
        preferredRole={pendingDestination?.role || 'citizen'}
        redirectNotice={
          pendingDestination
            ? `Please sign in to access ${pendingDestination.label || pendingDestination.module}.`
            : null
        }
        onBackHome={() => {
          setPendingDestination(null);
          navigate('/', 'home');
        }}
        onNavigateTransparency={() => {
          setPendingDestination(null);
          navigate('/transparency', 'transparency');
        }}
        onAuthenticated={handleAuthenticated}
        onSwitchMode={(m) => {
          if (m === 'register') setPendingDestination(null);
          navigate(
            m === 'register' ? '/register' : m === 'reset' ? '/reset-password' : '/login',
            m === 'register' ? 'register' : m === 'reset' ? 'reset-password' : 'login'
          );
        }}
      />
    );
  }

  if (view === 'portal' && user) {
    return (
      <PortalShell
        user={user}
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        onBackHome={() => navigate('/', 'home')}
        onLogout={handleLogout}
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        notifications={data?.notifications || []}
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onManualSync={() => void loadData(true)}
        adminBadges={
          user.role === 'admin' && data
            ? {
                verification: data.fieldTasks.filter(
                  (t) => t.status === 'Work Completed' || t.supervisorStatus === 'Pending Review'
                ).length,
                sla: data.complaints.filter((c) => {
                  const isOpen = c.status !== 'Resolved' && c.status !== 'Rejected';
                  const isOverdue = Boolean(
                    isOpen && c.slaDeadline && new Date(c.slaDeadline).getTime() < Date.now()
                  );
                  const isReopen = Boolean(c.reopenRequested && c.reopenDecision === 'Pending');
                  return isOverdue || isReopen;
                }).length,
              }
            : undefined
        }
        fieldBadges={
          user.role === 'field' && data
            ? {
                pendingTasks: data.fieldTasks.filter(
                  (t) => t.status === 'Pending' || t.status === 'Accepted'
                ).length,
                rework: data.fieldTasks.filter((t) => t.status === 'Rejected').length,
              }
            : undefined
        }
      >
        {accessDeniedMsg && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            <span>{accessDeniedMsg}</span>
            <button
              type="button"
              onClick={() => setAccessDeniedMsg(null)}
              className="ml-4 underline"
            >
              Dismiss
            </button>
          </div>
        )}
        {!data ? (
          <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-[#E8EDF4] bg-white dark:border-slate-800 dark:bg-[#0D213B]">
            <p className="text-sm font-medium text-slate-500">
              {loading ? 'Loading your NAGAR360 portal...' : 'Connecting to NAGAR360...'}
            </p>
          </div>
        ) : user.role === 'citizen' ? (
          <CitizenDashboard
            user={user}
            activeModule={activeModule as CitizenModule}
            complaints={data.complaints}
            publicIssues={data.publicIssues}
            notifications={data.notifications}
            wards={data.wards}
            selectedCity={selectedCity}
            searchQuery={searchQuery}
            onSelectModule={(m) => setActiveModule(m)}
            onUserUpdated={setUser}
            onRefresh={loadData}
          />
        ) : user.role === 'field' ? (
          <FieldDashboard
            user={user}
            activeModule={activeModule as FieldModule}
            staff={data.fieldStaff}
            tasks={data.fieldTasks}
            attendanceHistory={data.attendanceHistory}
            notifications={data.notifications}
            searchQuery={searchQuery}
            onSelectModule={(m) => setActiveModule(m)}
            onUserUpdated={setUser}
            onRefresh={loadData}
          />
        ) : (
          <>
            {activeModule === 'dashboard' && (
              <OverviewModule
                adminName={user.name}
                complaints={data.complaints}
                activityLogs={data.activityLogs}
                wards={data.wards}
                fieldTasks={data.fieldTasks}
                fieldStaff={data.fieldStaff}
                attendanceHistory={data.attendanceHistory}
                managedUsers={data.managedUsers}
                departments={data.departments}
                wasteVehicles={data.wasteVehicles}
                projects={data.projects}
                notifications={data.notifications}
                selectedCity={selectedCity}
                searchQuery={searchQuery}
                onSelectModule={setActiveModule}
              />
            )}
            {activeModule === 'gis' && (
              <GisMapModule
                complaints={data.complaints}
                wastePoints={data.wastePoints}
                assets={data.assets}
                wards={data.wards}
                selectedCity={selectedCity}
              />
            )}
            {activeModule === 'issues' && (
              <CivicIssuesModule
                user={user}
                complaints={data.complaints}
                fieldStaff={data.fieldStaff}
                searchQuery={searchQuery}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'waste' && (
              <WasteModule
                vehicles={data.wasteVehicles}
                points={data.wastePoints}
                activityLogs={data.activityLogs}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'infrastructure' && (
              <InfrastructureModule
                assets={data.assets}
                projects={data.projects}
              />
            )}
            {activeModule === 'analytics' && (
              <AnalyticsModule
                complaints={data.complaints}
                wards={data.wards}
                departments={data.departments}
              />
            )}
            {activeModule === 'projects' && (
              <ProjectsModule
                user={user}
                projects={data.projects}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'field-team' && (
              <FieldTeamModule
                user={user}
                staff={data.fieldStaff}
                tasks={data.fieldTasks}
                complaints={data.complaints}
                attendanceHistory={data.attendanceHistory}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'notifications' && (
              <NotificationsModule
                user={user}
                notifications={data.notifications}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'users' && (
              <UserManagementModule
                users={data.managedUsers}
                departments={data.departments}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'departments' && (
              <DepartmentManagementModule
                departments={data.departments}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'sla' && (
              <SlaEscalationModule
                complaints={data.complaints}
                fieldStaff={data.fieldStaff}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'verification' && (
              <WorkVerificationModule
                tasks={data.fieldTasks}
                onRefresh={loadData}
              />
            )}
            {activeModule === 'transparency-admin' && (
              <TransparencyAdminModule
                settings={data.settings}
                onSettingsUpdated={handleSettingsUpdated}
                onOpenPublicTransparency={() => navigate('/transparency', 'transparency')}
              />
            )}
            {activeModule === 'audit' && (
              <AuditSecurityModule
                activityLogs={data.activityLogs}
                loginHistory={data.loginHistory}
              />
            )}
            {(activeModule === 'settings' || activeModule === 'help') && (
              <SettingsHelpModule
                settings={data.settings}
                activityLogs={data.activityLogs}
                onSettingsUpdated={handleSettingsUpdated}
                focusSection={activeModule}
                onSelectModule={setActiveModule}
              />
            )}
          </>
        )}
      </PortalShell>
    );
  }

  return (
    <>
      {demoError && (
        <div className="fixed right-4 bottom-4 z-[120] flex max-w-sm items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 shadow-lg">
          <span>{demoError}</span>
          <button
            type="button"
            onClick={() => setDemoError(null)}
            className="shrink-0 underline"
          >
            Dismiss
          </button>
        </div>
      )}
      <HomePage
        selectedCity={selectedCity}
        onSelectCity={setSelectedCity}
        onNavigateLogin={() => {
          setPendingDestination(null);
          navigate('/login', 'login');
        }}
        onNavigateRegister={() => {
          setPendingDestination(null);
          navigate('/register', 'register');
        }}
        onNavigateTransparency={() => navigate('/transparency', 'transparency')}
        onOpenPortal={enterPortalWithRole}
        onStartDemoSession={handleStartDemoSession}
        demoLoadingRole={demoLoadingRole}
      />
    </>
  );
}
