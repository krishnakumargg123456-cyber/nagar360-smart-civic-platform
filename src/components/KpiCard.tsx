import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  trendPositive?: boolean;
  icon: LucideIcon;
  tone: 'blue' | 'green' | 'orange' | 'purple' | 'red' | 'teal';
  sparkData?: number[];
  onClick?: () => void;
}

const TONE_MAP = {
  blue: {
    bg: 'bg-blue-50 dark:bg-blue-950/50',
    icon: 'text-blue-600 dark:text-blue-400',
    stroke: '#2563EB',
    gradId: 'grad-blue',
  },
  green: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    icon: 'text-[#159447] dark:text-emerald-400',
    stroke: '#159447',
    gradId: 'grad-green',
  },
  orange: {
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    icon: 'text-amber-600 dark:text-amber-400',
    stroke: '#F59E0B',
    gradId: 'grad-orange',
  },
  purple: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/50',
    icon: 'text-indigo-600 dark:text-indigo-400',
    stroke: '#6366F1',
    gradId: 'grad-purple',
  },
  red: {
    bg: 'bg-red-50 dark:bg-red-950/50',
    icon: 'text-red-600 dark:text-red-400',
    stroke: '#DC2626',
    gradId: 'grad-red',
  },
  teal: {
    bg: 'bg-teal-50 dark:bg-teal-950/50',
    icon: 'text-teal-600 dark:text-teal-400',
    stroke: '#0D9488',
    gradId: 'grad-teal',
  },
};

export function KpiCard({
  title,
  value,
  subtitle,
  trend,
  trendPositive = true,
  icon: Icon,
  tone,
  sparkData = [18, 25, 22, 34, 30, 42, 38, 48],
  onClick,
}: KpiCardProps) {
  const styles = TONE_MAP[tone];
  const chartData = sparkData.map((v, i) => ({ i, v }));
  const uniqueGrad = `${styles.gradId}-${title.replace(/\W+/g, '').toLowerCase()}`;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={`relative overflow-hidden rounded-2xl border border-[#E8EDF4] bg-white p-4 shadow-[0_2px_10px_rgba(7,27,53,0.04)] transition-all duration-200 dark:border-slate-800 dark:bg-[#0D213B] ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles.bg}`}>
          <Icon className={`h-5 w-5 ${styles.icon}`} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{title}</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold tracking-tight text-[#071B35] tabular-nums dark:text-white">
              {value}
            </span>
            {trend && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                  trendPositive ? 'text-[#159447] dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {trendPositive ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {trend}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/* Bottom-right subtle sparkline */}
      <div className="pointer-events-none absolute right-0 bottom-0 h-10 w-24 opacity-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={uniqueGrad} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={styles.stroke} stopOpacity={0.28} />
                <stop offset="95%" stopColor={styles.stroke} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <Area
              type="monotone"
              dataKey="v"
              stroke={styles.stroke}
              strokeWidth={2}
              fill={`url(#${uniqueGrad})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
