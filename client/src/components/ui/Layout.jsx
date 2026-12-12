import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '../../lib/format';

export function PageHeader({ title, description, actions, breadcrumb }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumb && (
          <nav className="mb-2 flex items-center gap-1 text-sm text-slate-500" aria-label="Breadcrumb">
            {breadcrumb.map((b, i) => (
              <span key={b.label} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3.5 text-slate-400" />}
                {b.to ? <Link to={b.to} className="hover:text-blue-600">{b.label}</Link> : <span className="text-slate-700">{b.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '', padded = false }) {
  return (
    <div className={`rounded-xl border border-slate-200/80 bg-white shadow-xs ${padded ? 'p-5' : ''} ${className}`}>{children}</div>
  );
}

export function CardHeader({ title, description, action, icon: Icon }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && <Icon className="size-4 text-slate-400" />}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const STAT_TONES = {
  blue: 'bg-blue-50 text-blue-600',
  navy: 'bg-navy-50 text-navy-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  violet: 'bg-violet-50 text-violet-600',
};

export function StatCard({ label, value, icon: Icon, tone = 'blue', hint, to }) {
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="tabular mt-2 truncate text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
        {hint && <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>}
      </div>
      {Icon && (
        <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${STAT_TONES[tone]}`}>
          <Icon className="size-5" />
        </div>
      )}
    </div>
  );
  const cls = 'block rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs';
  return to ? (
    <Link to={to} className={`${cls} transition hover:border-blue-200 hover:shadow-md`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Table primitives */
export function Table({ children, minWidth = 720 }) {
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full text-left text-sm" style={{ minWidth }}>{children}</table>
    </div>
  );
}

export function Th({ children, className = '', sortKey, sort, onSort, align = 'left' }) {
  const alignCls = align === 'right' ? 'text-right' : 'text-left';
  if (!sortKey) {
    return <th className={`bg-slate-50/80 px-5 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase ${alignCls} ${className}`}>{children}</th>;
  }
  const active = sort?.sortBy === sortKey;
  const Icon = !active ? ArrowUpDown : sort.order === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th className={`bg-slate-50/80 px-5 py-3 text-xs font-semibold tracking-wide uppercase ${alignCls} ${className}`} aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 whitespace-nowrap uppercase hover:text-slate-900 ${active ? 'text-slate-900' : 'text-slate-500'} ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        {children}
        <Icon className="size-3.5" />
      </button>
    </th>
  );
}

export function Td({ children, className = '', align = 'left' }) {
  return <td className={`px-5 py-3.5 ${align === 'right' ? 'text-right' : ''} ${className}`}>{children}</td>;
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.total === 0) return null;
  const { page, pages, total, limit } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="flex items-center justify-between gap-4 border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
      <p className="tabular">
        Showing <span className="font-medium text-slate-700">{formatNumber(from)}–{formatNumber(to)}</span> of{' '}
        <span className="font-medium text-slate-700">{formatNumber(total)}</span>
      </p>
      <div className="flex items-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </button>
        <span className="tabular px-2 text-slate-600">{page} / {pages}</span>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Next page">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function FilterBar({ children }) {
  return <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">{children}</div>;
}
