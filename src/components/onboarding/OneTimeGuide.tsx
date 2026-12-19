'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  FlaskConical,
  FolderKanban,
  KeyRound,
  Terminal,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface GuideStep {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  highlights: string[];
  actionLabel: string;
  actionHref: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'workspace',
    eyebrow: 'Step 1 of 5 · Isolation',
    title: 'Organize environments with Workspaces',
    description:
      'Each workspace keeps its own API keys, OTP defaults (4–8 digits, numeric or alphanumeric, 30s–10m expiry), delivery logs, and team roles.',
    highlights: [
      'Switch between workspaces anytime from the top bar',
      'Configure default OTP length and expiry under Workspaces',
      'Track your 500 free monthly OTPs right on Overview',
    ],
    actionLabel: 'Manage Workspaces',
    actionHref: '/dashboard/workspaces',
    icon: FolderKanban,
  },
  {
    id: 'api-keys',
    eyebrow: 'Step 2 of 5 · Security',
    title: 'Generate a scoped API key',
    description:
      'Create separate test and live keys with granular scopes. VeriFlow stores only SHA-256 hashes, so copy your plaintext key when it is displayed once.',
    highlights: [
      'Prefix-tagged keys (vk_test_ and vk_live_) for safe auditing',
      'Optional IP allowlists plus zero-downtime key rotation',
      'Instant revocation if a credential is ever exposed',
    ],
    actionLabel: 'Open API Keys',
    actionHref: '/dashboard/api-keys',
    icon: KeyRound,
  },
  {
    id: 'playground',
    eyebrow: 'Step 3 of 5 · Live Testing',
    title: 'Send & verify real Email or SMS OTPs',
    description:
      'Test live Gmail SMTP emails and TextBee SMS messages directly from the Playground, and customize the Gmail OTP email interface in Templates.',
    highlights: [
      'Toggle between Email and SMS delivery channels',
      'Auto-generated cURL, JavaScript, and Python snippets',
      'Built-in 30s resend cooldown and 5-attempt lockout',
    ],
    actionLabel: 'Open Playground',
    actionHref: '/dashboard/playground',
    icon: FlaskConical,
  },
  {
    id: 'observability',
    eyebrow: 'Step 4 of 5 · Observability',
    title: 'Inspect delivery logs & signed webhooks',
    description:
      'Audit every masked OTP attempt with delivery latency and exportable CSV logs, or subscribe to HMAC-SHA256 signed lifecycle webhooks.',
    highlights: [
      'Filter logs by sent, verified, failed, or expired status',
      'Verify X-VeriFlow-Signature headers on webhook endpoints',
      'Automatic 3-attempt exponential backoff on webhook retries',
    ],
    actionLabel: 'View Delivery Logs',
    actionHref: '/dashboard/logs',
    icon: Activity,
  },
  {
    id: 'sdk-assistant',
    eyebrow: 'Step 5 of 5 · Integration',
    title: 'Drop-in WebOTP SDK & AI Assistant',
    description:
      'Embed our lightweight client SDK for automatic OTP input detection and mobile WebOTP autofill, or open the Assistant drawer anytime for tailored code.',
    highlights: [
      'Standalone script under 8KB with split-box input & paste support',
      'Gemini-powered Assistant knows your active workspace defaults',
      'You can reopen this guide anytime from the Guide button in the top bar',
    ],
    actionLabel: 'Read Docs & SDK',
    actionHref: '/dashboard/docs',
    icon: Terminal,
  },
];

export function getGuideStorageKey(userId: string): string {
  return `veriflow_guide_completed_v1:${userId}`;
}

export function hasCompletedGuide(userId: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(getGuideStorageKey(userId)) === '1';
  } catch {
    return true;
  }
}

export function markGuideCompleted(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getGuideStorageKey(userId), '1');
  } catch {
    // Ignore storage quota errors
  }
}

interface OneTimeGuideProps {
  userId: string | null;
  forceOpen: boolean;
  onCloseForce: () => void;
}

export function OneTimeGuide({ userId, forceOpen, onCloseForce }: OneTimeGuideProps) {
  const router = useRouter();
  const [autoOpen, setAutoOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!userId) return;
    if (hasCompletedGuide(userId)) return;

    const timer = window.setTimeout(() => {
      setStepIndex(0);
      setAutoOpen(true);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [userId]);

  useEffect(() => {
    if (forceOpen) {
      setStepIndex(0);
    }
  }, [forceOpen]);

  const isOpen = autoOpen || forceOpen;

  const closeAndPersist = useCallback(() => {
    if (userId) {
      markGuideCompleted(userId);
    }
    setAutoOpen(false);
    if (forceOpen) {
      onCloseForce();
    }
  }, [userId, forceOpen, onCloseForce]);

  const goNext = useCallback(() => {
    if (stepIndex < GUIDE_STEPS.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      closeAndPersist();
    }
  }, [stepIndex, closeAndPersist]);

  const goPrev = useCallback(() => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
    }
  }, [stepIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAndPersist();
      } else if (e.key === 'ArrowRight') {
        goNext();
      } else if (e.key === 'ArrowLeft') {
        goPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeAndPersist, goNext, goPrev]);

  if (!isOpen) return null;

  const step = GUIDE_STEPS[stepIndex];
  const Icon = step.icon;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  const handleJump = () => {
    closeAndPersist();
    router.push(step.actionHref);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-step-title"
      onClick={closeAndPersist}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in dark:border-white/10 dark:bg-[#111520]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-white/8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-[10px] font-bold text-white">
              VF
            </span>
            <span className="text-xs font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Quickstart Guide
            </span>
          </div>
          <button
            type="button"
            onClick={closeAndPersist}
            aria-label="Skip guide"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/6 dark:hover:text-slate-100"
          >
            <span>Skip</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Animated step body */}
        <div key={step.id} className="px-6 py-6 animate-slide-up">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-500/25 bg-brand-500/10 text-brand-600 dark:text-brand-400">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-brand-600 dark:text-brand-400">
                {step.eyebrow}
              </p>
              <h2
                id="guide-step-title"
                className="text-base font-semibold tracking-tight text-slate-900 dark:text-white"
              >
                {step.title}
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {step.description}
          </p>

          <ul className="mt-4 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-white/8 dark:bg-white/[0.025]">
            {step.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
              >
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleJump}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 transition-colors hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300"
            >
              <span>{step.actionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Footer navigation */}
        <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-6 py-3.5 dark:border-white/8 dark:bg-white/[0.02]">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Guide progress">
            {GUIDE_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === stepIndex}
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                onClick={() => setStepIndex(idx)}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-200 ease-smooth',
                  idx === stepIndex
                    ? 'w-6 bg-brand-600 dark:bg-brand-400'
                    : idx < stepIndex
                      ? 'w-2 bg-brand-500/45 hover:bg-brand-500/70'
                      : 'w-2 bg-slate-300 hover:bg-slate-400 dark:bg-white/15 dark:hover:bg-white/30'
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {stepIndex > 0 ? (
              <Button type="button" variant="ghost" size="sm" onClick={goPrev}>
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            ) : null}
            <Button type="button" size="sm" onClick={goNext}>
              {isLast ? 'Finish' : 'Next'}
              {!isLast ? <ArrowRight className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
