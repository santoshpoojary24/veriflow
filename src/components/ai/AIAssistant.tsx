'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { MessageSquare, Send, X, Copy, Check, RotateCcw } from 'lucide-react';
import { useWorkspace } from '@/components/providers/WorkspaceContext';
import { cn } from '@/lib/utils';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_CHIPS = [
  'How do I create and secure my first API key?',
  'Generate a Next.js API route for OTP login',
  'Why is my OTP verification returning invalid_code?',
  'How do I verify webhook HMAC signatures?',
];

export function AIAssistant() {
  const pathname = usePathname();
  const { activeWorkspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages([...nextMessages, { role: 'assistant', content: '' }]);
    setInput('');
    setError(null);
    setStreaming(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: activeWorkspace?.id,
          current_page: pathname,
          messages: nextMessages,
        }),
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => null);
        throw new Error(
          errJson?.error || 'Gemini assistant unavailable. Verify GEMINI_API_KEY in your environment.'
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const copy = prev.slice();
          copy[copy.length - 1] = { role: 'assistant', content: accumulated };
          return copy;
        });
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach assistant';
      setError(msg);
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  };

  const copyMessage = async (idx: number, content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1600);
  };

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open VeriFlow integration assistant"
          className="fixed bottom-20 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-4 py-2.5 text-sm font-medium text-slate-900 shadow-lg backdrop-blur-md transition-all duration-150 ease-smooth hover:-translate-y-0.5 hover:border-brand-500/50 hover:shadow-xl active:scale-[0.98] dark:border-white/15 dark:bg-[#141926]/95 dark:text-slate-100 md:bottom-6"
        >
          <MessageSquare className="h-4 w-4 text-brand-500" />
          <span>Assistant</span>
        </button>
      ) : (
        <aside
          aria-label="VeriFlow Assistant"
          className="fixed inset-x-3 bottom-3 top-16 z-50 flex origin-bottom-right flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in dark:border-white/12 dark:bg-[#111520] md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[550px] md:w-[400px]"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Gemini Assistant
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeWorkspace ? `Workspace: ${activeWorkspace.name}` : 'API & SDK guidance'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && !streaming ? (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  aria-label="Reset conversation"
                  title="New chat"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/5 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="space-y-3 animate-fade-in">
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Ask for integration code in any language, help debugging OTP error codes, or guidance setting up webhooks and WebOTP.
                </p>
                <div className="flex flex-col gap-2">
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendMessage(chip)}
                      className="rounded-xl border border-slate-200 px-3 py-2.5 text-left text-xs text-slate-700 transition-all duration-150 hover:border-brand-500/40 hover:bg-slate-50 active:scale-[0.99] dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.04]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={cn(
                    'rounded-xl px-3.5 py-2.5 text-xs leading-relaxed animate-slide-up',
                    m.role === 'user'
                      ? 'ml-8 bg-brand-600 text-white'
                      : 'mr-4 border border-slate-200 bg-slate-50 text-slate-800 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-200'
                  )}
                >
                  {m.content ? (
                    <pre className="whitespace-pre-wrap font-sans">{m.content}</pre>
                  ) : streaming ? (
                    <span className="inline-flex items-center gap-1.5 py-0.5 text-slate-400">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-400" />
                      <span>Thinking...</span>
                    </span>
                  ) : null}
                  {m.role === 'assistant' && m.content ? (
                    <button
                      type="button"
                      onClick={() => void copyMessage(idx, m.content)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {copiedIdx === idx ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      {copiedIdx === idx ? 'Copied' : 'Copy'}
                    </button>
                  ) : null}
                </div>
              ))
            )}
            {error ? (
              <p className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 animate-fade-in dark:text-rose-400">
                {error}
              </p>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-white/10"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about API routes, SDK, or errors..."
              className="input-field h-9 py-1.5 text-xs"
              disabled={streaming}
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white transition-all duration-150 hover:bg-brand-500 active:scale-95 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
