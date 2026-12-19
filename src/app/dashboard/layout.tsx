import React from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { WorkspaceProvider } from '@/components/providers/WorkspaceContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <DashboardShell>{children}</DashboardShell>
    </WorkspaceProvider>
  );
}
