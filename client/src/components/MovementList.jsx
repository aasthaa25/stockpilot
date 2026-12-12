import { ArrowRight } from 'lucide-react';
import { MOVEMENT_TYPES } from './ui/Badge';
import { formatNumber, timeAgo, formatDateTime } from '../lib/format';
import { EmptyState } from './ui/Feedback';

const ICON_TONES = {
  IN: 'bg-emerald-50 text-emerald-600',
  OUT: 'bg-red-50 text-red-600',
  TRANSFER: 'bg-blue-50 text-blue-600',
  ADJUSTMENT: 'bg-violet-50 text-violet-600',
};

export function signedQty(m) {
  if (m.type === 'IN') return `+${formatNumber(m.quantity)}`;
  if (m.type === 'OUT') return `−${formatNumber(m.quantity)}`;
  if (m.type === 'ADJUSTMENT') return `${m.toWarehouse ? '+' : '−'}${formatNumber(m.quantity)}`;
  return formatNumber(m.quantity);
}

export function qtyTone(m) {
  if (m.type === 'IN' || (m.type === 'ADJUSTMENT' && m.toWarehouse)) return 'text-emerald-600';
  if (m.type === 'OUT' || m.type === 'ADJUSTMENT') return 'text-red-600';
  return 'text-blue-600';
}

export function Route({ m }) {
  if (m.type === 'TRANSFER') {
    return (
      <span className="inline-flex items-center gap-1">
        {m.fromWarehouseName} <ArrowRight className="size-3 text-slate-400" /> {m.toWarehouseName}
      </span>
    );
  }
  return <span>{m.toWarehouseName || m.fromWarehouseName}</span>;
}

/** Compact activity feed used on dashboard / detail pages. */
export default function MovementList({ movements, showProduct = true }) {
  if (!movements?.length) {
    return <EmptyState compact title="No stock movements yet" description="Stock in, stock out, transfers and adjustments will appear here." />;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {movements.map((m) => {
        const t = MOVEMENT_TYPES[m.type];
        const Icon = t.icon;
        return (
          <li key={m._id} className="flex items-center gap-3 px-5 py-3">
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${ICON_TONES[m.type]}`}>
              <Icon className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">
                {showProduct ? m.productName : t.label}
                {showProduct && <span className="ml-1.5 text-xs font-normal text-slate-400">{m.productSku}</span>}
              </p>
              <p className="truncate text-xs text-slate-500">
                {showProduct && `${t.label} · `}<Route m={m} /> · {m.performedByName}
              </p>
            </div>
            <div className="text-right">
              <p className={`tabular text-sm font-semibold ${qtyTone(m)}`}>{signedQty(m)}</p>
              <p className="text-xs text-slate-400" title={formatDateTime(m.createdAt)}>{timeAgo(m.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
