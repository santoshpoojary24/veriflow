'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BookOpen,
  ChevronDown,
  FlaskConical,
  FolderKanban,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Palette,
  Settings,
  Sun,
  Webhook,
  X,
} from 'lucide-react';
import { AIAssistant } from '@/components/ai/AIAssistant';
import { OneTimeGuide } from '@/components/onboarding/OneTimeGuide';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/api-keys', label: 'API Keys', icon: KeyRound },
  { href: '/dashboard/playground', label: 'Playground', icon: FlaskConical },
  { href: '/dashboard/templates', label: 'Templates', icon: Palette },
  { href: '/dashboard/logs', label: 'Logs', icon: Activity },
  { href: '/dashboard/webhooks', label: 'Webhooks', icon: Webhook },
  { href: '/dashboard/docs', label: 'Docs & SDK', icon: BookOpen },
  { href: '/dashboard/workspaces', label: 'Workspaces', icon: FolderKanban },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const MOBILE_NAV = NAV_ITEMS.slice(0, 5);

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, workspaces, activeWorkspace, setActiveWorkspaceId, loading } = useWorkspace();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [guideForceOpen, setGuideForceOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const saved = window.localStorage.getItem('veriflow_theme');
    const dark = saved !== 'light';
    setIsDark(dark);
    document.documentElement.classList.toggle('dark', dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('veriflow_theme', next ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  const userInitial = (user?.name?.[0] || user?.email?.[0] || 'U').toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)]">
      {/* Topbar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md transition-colors dark:border-white/8 dark:bg-[#090B10]/85 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/dashboard" className="group flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white shadow-sm transition-transform duration-150 group-hover:scale-105">
              VF
            </span>
            <span className="text-sm">VeriFlow</span>
          </Link>

          <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">/</span>

          <div className="relative hidden sm:block">
            {workspaces.length > 0 ? (
              <div className="relative flex items-center">
                <select
                  aria-label="Switch workspace"
                  value={activeWorkspace?.id ?? ''}
                  onChange={(e) => setActiveWorkspaceId(e.target.value)}
                  className="cursor-pointer appearance-none rounded-lg border border-slate-200 bg-transparent py-1.5 pl-3 pr-8 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-brand-500 focus:outline-none dark:border-white/10 dark:text-slate-200 dark:hover:border-white/20"
                >
                  {workspaces.map((ws) => (
                    <option
                      key={ws.id}
                      value={ws.id}
                      className="bg-white text-slate-900 dark:bg-[#111520] dark:text-slate-100"
                    >
                      {ws.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
              </div>
            ) : !loading ? (
              <Link
                href="/dashboard/workspaces"
                className="rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs text-slate-600 transition-colors hover:border-brand-500 hover:text-brand-600 dark:border-white/15 dark:text-slate-400 dark:hover:text-brand-400"
              >
                + Create workspace
              </Link>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setGuideForceOpen(true)}
            aria-label="Open quickstart guide"
            title="Quickstart guide"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Guide</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <div className="hidden items-center gap-2 border-l border-slate-200 pl-2.5 dark:border-white/10 md:flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                {userInitial}
              </span>
              <span className="max-w-[160px] truncate text-xs text-slate-500 dark:text-slate-400">
                {user.email}
              </span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Sign out"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      {/* Mobile slide-in drawer */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm animate-fade-in lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-64 flex-col border-r border-slate-200 bg-white p-4 shadow-2xl animate-drawer-in-left dark:border-white/10 dark:bg-[#0E121B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold">Navigation</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1 text-slate-400 transition-colors hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-brand-500/12 text-brand-600 dark:text-brand-400'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.04]'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-[1400px]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 border-r border-slate-200/80 px-3 py-5 dark:border-white/8 lg:block">
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
                    active
                      ? 'bg-brand-500/12 text-brand-600 dark:text-brand-400'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-100'
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-400"
                    />
                  ) : null}
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content with smooth route transition */}
        <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <div key={pathname} className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur-md dark:border-white/10 dark:bg-[#090B10]/95 lg:hidden"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                active ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <OneTimeGuide
        userId={user?.id ?? null}
        forceOpen={guideForceOpen}
        onCloseForce={() => setGuideForceOpen(false)}
      />

      <AIAssistant />
    </div>
  );
}
