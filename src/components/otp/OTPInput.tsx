'use client';

import React, { useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface OTPInputProps {
  length?: number;
  type?: 'numeric' | 'alphanumeric';
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  status?: 'idle' | 'error' | 'success';
  disabled?: boolean;
}

export function OTPInput({
  length = 6,
  type = 'numeric',
  value,
  onChange,
  onComplete,
  status = 'idle',
  disabled = false,
}: OTPInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const sanitize = (raw: string) =>
    type === 'numeric'
      ? raw.replace(/[^0-9]/g, '')
      : raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

  const updateAt = (index: number, raw: string) => {
    const clean = sanitize(raw);
    if (!clean) {
      const next = digits.slice();
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    const next = digits.slice();
    if (clean.length > 1) {
      for (let i = 0; i < length; i++) {
        next[i] = clean[i] ?? '';
      }
      const combined = next.join('');
      onChange(combined);
      const focusIdx = Math.min(clean.length, length - 1);
      refs.current[focusIdx]?.focus();
      if (combined.length === length) onComplete?.(combined);
      return;
    }

    next[index] = clean;
    const combined = next.join('');
    onChange(combined);
    if (index < length - 1) {
      refs.current[index + 1]?.focus();
    }
    if (combined.length === length) {
      onComplete?.(combined);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        refs.current[index - 1]?.focus();
        const next = digits.slice();
        next[index - 1] = '';
        onChange(next.join(''));
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = sanitize(e.clipboardData.getData('text')).slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    refs.current[Math.min(pasted.length, length - 1)]?.focus();
    if (pasted.length === length) onComplete?.(pasted);
  };

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2',
        status === 'error' && 'animate-shake'
      )}
      role="group"
      aria-label="One-time verification code"
    >
      {digits.map((char, idx) => {
        const isFilled = char.length > 0;
        const isFocused = focusedIdx === idx;
        return (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            maxLength={1}
            disabled={disabled}
            value={char}
            inputMode={type === 'numeric' ? 'numeric' : 'text'}
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            aria-label={`Code character ${idx + 1} of ${length}`}
            onFocus={() => setFocusedIdx(idx)}
            onBlur={() => setFocusedIdx(null)}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            style={
              status === 'success'
                ? { transitionDelay: `${idx * 35}ms` }
                : undefined
            }
            className={cn(
              'h-[52px] w-11 sm:w-12 rounded-xl border text-center font-mono text-xl font-semibold transition-all duration-150 ease-smooth focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
              'bg-slate-900/[0.025] text-slate-900 dark:bg-white/[0.035] dark:text-slate-100',
              isFilled && status === 'idle' && 'animate-digit-pop border-slate-400/70 dark:border-white/25',
              !isFilled && status === 'idle' && 'border-slate-200 dark:border-white/12',
              isFocused &&
                status === 'idle' &&
                '-translate-y-0.5 border-brand-500 bg-brand-500/[0.04] ring-4 ring-brand-500/15 dark:border-brand-400',
              status === 'error' &&
                'border-rose-500 bg-rose-500/[0.06] text-rose-600 ring-2 ring-rose-500/15 dark:text-rose-400',
              status === 'success' &&
                'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
            )}
          />
        );
      })}
    </div>
  );
}
