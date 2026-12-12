import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, CircleCheck, CircleAlert, PackageX, SlidersHorizontal } from 'lucide-react';

const TONES = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
  navy: 'bg-navy-50 text-navy-700 ring-navy-200',
};

export function Badge({ tone = 'slate', icon: Icon, children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${TONES[tone]} ${className}`}>
      {Icon && <Icon className="size-3" />}
      {children}
    </span>
  );
}

export const STOCK_STATUS = {
  in_stock: { label: 'In stock', tone: 'green', icon: CircleCheck },
  low_stock: { label: 'Low stock', tone: 'amber', icon: CircleAlert },
  out_of_stock: { label: 'Out of stock', tone: 'red', icon: PackageX },
};

// Status colour always ships with an icon + label, never colour alone.
export function StockStatusBadge({ status }) {
  const s = STOCK_STATUS[status];
  if (!s) return null;
  return <Badge tone={s.tone} icon={s.icon}>{s.label}</Badge>;
}

export const MOVEMENT_TYPES = {
  IN: { label: 'Stock in', tone: 'green', icon: ArrowDownToLine },
  OUT: { label: 'Stock out', tone: 'red', icon: ArrowUpFromLine },
  TRANSFER: { label: 'Transfer', tone: 'blue', icon: ArrowLeftRight },
  ADJUSTMENT: { label: 'Adjustment', tone: 'violet', icon: SlidersHorizontal },
};

export function MovementTypeBadge({ type }) {
  const t = MOVEMENT_TYPES[type];
  if (!t) return null;
  return <Badge tone={t.tone} icon={t.icon}>{t.label}</Badge>;
}

const ROLE_TONES = { admin: 'navy', manager: 'blue', staff: 'slate' };
export function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONES[role] || 'slate'} className="capitalize">{role}</Badge>;
}
