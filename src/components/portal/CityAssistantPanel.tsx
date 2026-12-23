import { ArrowRight, Compass, Info, Send } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { DashboardModule, SupportMessage, UserRole } from '../../types';

interface CityAssistantPanelProps {
  role: UserRole;
  onNavigate: (mod: DashboardModule) => void;
}

const PROMPTS_BY_ROLE: Record<UserRole, string[]> = {
  citizen: [
    'How do I report an issue?',
    'Track my complaint status',
    'How do SLA deadlines work?',
    'How to rate a resolved issue?',
    'How to reopen a resolved issue?',
    'Helpline & contact details',
    'Where is the Public Transparency Portal?',
  ],
  field: [
    'How do I upload work evidence?',
    'Show my daily task schedule',
    'How does offline mode work?',
    'Where can I check attendance?',
  ],
  admin: [
    'How do SLA escalations work?',
    'Where do I verify field work?',
    'How to view audit logs?',
    'Manage transparency portal',
  ],
};

export function CityAssistantPanel({ role, onNavigate }: CityAssistantPanelProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([
    {
      id: 'guide-welcome',
      sender: 'support',
      text:
        role === 'citizen'
          ? 'Welcome to the NAGAR360 City Guide. Ask where to report an issue, track complaints, request reopening, or explore Patna public transparency metrics.'
          : role === 'field'
          ? 'Welcome to the NAGAR360 Field Guide. Ask about daily schedules, photo evidence rules, checklists, offline sync, or attendance.'
          : 'Welcome to the NAGAR360 Admin Guide. Ask about SLA deadlines, work verification, audit logs, or analytics exports.',
      time: 'Now',
    },
  ]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setInput('');
    setSending(true);
    try {
      const res = await api.askAssistant(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'support',
          text: res.reply,
          time: res.time,
          quickLink: res.quickLink,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'support',
          text: 'I could not reach the guide service right now. You can use the sidebar menu directly or contact support@nagar360.in.',
          time: 'Now',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <p>
          <strong>Built-in Rule-Based Guide:</strong> This assistant runs locally inside NAGAR360
          using deterministic civic workflow rules scoped strictly to your role ({role}). It does
          not send your private data to any external AI service.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white shadow-sm dark:border-slate-800 dark:bg-[#0D213B]">
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#071B35] px-5 py-4 text-white dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#159447]">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-sm font-bold">NAGAR360 City Assistant</h1>
              <p className="text-[11px] text-slate-300">
                Quick navigation &amp; civic workflow guide
              </p>
            </div>
          </div>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#4ADE80]">
            Rule-Based
          </span>
        </div>

        {/* Suggested Prompts */}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-[#F8FAFC] px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          {PROMPTS_BY_ROLE[role].map((p) => (
            <button
              key={p}
              type="button"
              disabled={sending}
              onClick={() => sendPrompt(p)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#071B35] transition-colors hover:border-[#159447] hover:text-[#159447] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Conversation */}
        <div className="max-h-[400px] min-h-[260px] space-y-3 overflow-y-auto p-5 text-xs">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] space-y-2 rounded-2xl px-4 py-2.5 ${
                  m.sender === 'user'
                    ? 'bg-[#159447] text-white'
                    : 'border border-slate-100 bg-[#F5F8FC] text-[#071B35] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                <p className="leading-relaxed">{m.text}</p>
                {m.quickLink && (
                  <button
                    type="button"
                    onClick={() => onNavigate(m.quickLink!.module)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#071B35] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#159447] dark:bg-[#159447]"
                  >
                    <span>{m.quickLink.label}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
                <span className="block text-[9.5px] opacity-65">{m.time}</span>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex gap-2 border-t border-slate-100 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask how to navigate or complete a civic workflow..."
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs focus:border-[#159447] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send question"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#159447] text-white transition-colors hover:bg-[#117a3a] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
