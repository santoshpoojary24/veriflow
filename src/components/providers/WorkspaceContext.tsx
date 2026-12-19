'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  email_verified: boolean;
  avatar_url?: string | null;
  auth_provider?: 'email' | 'google' | 'both';
  has_password?: boolean;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: 'owner' | 'admin' | 'developer' | 'viewer';
  otp_length: number;
  otp_expiry_seconds: number;
  otp_type: 'numeric' | 'alphanumeric';
  created_at: string;
  monthly_otps?: number;
  active_keys?: number;
}

interface WorkspaceContextValue {
  user: UserProfile | null;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  loading: boolean;
  setActiveWorkspaceId: (id: string) => void;
  refreshSession: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue>({
  user: null,
  workspaces: [],
  activeWorkspace: null,
  loading: true,
  setActiveWorkspaceId: () => undefined,
  refreshSession: async () => undefined,
});

const STORAGE_KEY = 'veriflow_active_workspace';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/login');
        return;
      }
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        const list: WorkspaceSummary[] = data.workspaces ?? [];
        setWorkspaces(list);
        const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
        if (saved && list.some((w) => w.id === saved)) {
          setActiveId(saved);
        } else if (list[0]) {
          setActiveId(list[0].id);
        } else {
          setActiveId(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setActiveWorkspaceId = useCallback((id: string) => {
    setActiveId(id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, id);
    }
  }, []);

  const activeWorkspace = workspaces.find((w) => w.id === activeId) ?? workspaces[0] ?? null;

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        workspaces,
        activeWorkspace,
        loading,
        setActiveWorkspaceId,
        refreshSession,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  return useContext(WorkspaceContext);
}
