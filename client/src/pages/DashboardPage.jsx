import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  ArrowLeftRight, ArrowRight, Boxes, ChartColumn, ChartPie, History, IndianRupee, Package, PackageX, Plus, TriangleAlert, Warehouse,
} from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { formatCompactCurrency, formatCurrency, formatNumber } from '../lib/format';
import { PageHeader, Card, CardHeader, StatCard } from '../components/ui/Layout';
import { ErrorState, Skeleton } from '../components/ui/Feedback';
import { StockStatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import MovementList from '../components/MovementList';
import StockOperationModal from '../components/forms/StockOperationModal';

// Validated categorical order (see dataviz palette) — assigned by entity, never cycled.
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const TYPE_COLORS = { IN: SERIES[0], OUT: SERIES[1], TRANSFER: SERIES[2], ADJUSTMENT: SERIES[3] };
const TYPE_LABELS = { IN: 'Stock in', OUT: 'Stock out', TRANSFER: 'Transfers', ADJUSTMENT: 'Adjustments' };

const axisProps = { tick: { fill: '#64748b', fontSize: 12 }, axisLine: false, tickLine: false };

function ChartTooltip({ active, payload, label, valueFormatter = formatNumber, labelFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1 font-medium text-slate-900">{labelFormatter ? labelFormatter(label) : label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey || p.name} className="flex items-center gap-2 text-slate-600">
          <span className="size-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          <span>{p.name}</span>
          <span className="tabular ml-auto pl-3 font-medium text-slate-900">{valueFormatter(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

const shortDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[108px] rounded-xl" />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-xl xl:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, initialLoading, refetch } = useApi('/dashboard/summary', {}, { refreshOnStockChange: true });
  const [opOpen, setOpOpen] = useState(false);

  const header = (
    <PageHeader
      title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user?.name?.split(' ')[0] || ''}`}
      description="Here’s what’s happening across your warehouses today."
      actions={
        <>
          <Link to="/movements"><Button variant="secondary" icon={History}>View ledger</Button></Link>
          <Button icon={Plus} onClick={() => setOpOpen(true)}>New stock operation</Button>
        </>
      }
    />
  );

  if (initialLoading) return <>{header}<DashboardSkeleton /></>;
  if (error && !data) return <>{header}<Card><ErrorState message={error} onRetry={refetch} /></Card></>;

  const { kpis, stockByWarehouse, stockByCategory, movementTrend, recentMovements, alerts } = data;
  const alertTotal = kpis.lowStock + kpis.outOfStock;
  // Category colours follow the category name (alphabetical slot), not its rank.
  const categoryColor = Object.fromEntries(
    [...stockByCategory].map((c) => c.category).sort().map((c, i) => [c, SERIES[i % SERIES.length]])
  );
  const totalValue = stockByCategory.reduce((s, c) => s + c.value, 0) || 1;

  return (
    <>
      {header}

      {alertTotal > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><TriangleAlert className="size-5" /></div>
            <p className="text-sm text-amber-900">
              <span className="font-semibold">{alertTotal} products need attention</span> —{' '}
              {kpis.outOfStock} out of stock and {kpis.lowStock} below their reorder threshold.
            </p>
          </div>
          <Link to="/alerts" className="inline-flex items-center gap-1 text-sm font-semibold text-amber-900 hover:underline sm:ml-auto">
            Review alerts <ArrowRight className="size-4" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total products" value={formatNumber(kpis.totalProducts)} icon={Package} tone="blue" hint="Active SKUs in catalogue" to="/products" />
        <StatCard label="Stock units" value={formatNumber(kpis.totalUnits)} icon={Boxes} tone="navy" hint="On hand across all sites" to="/inventory" />
        <StatCard label="Warehouses" value={formatNumber(kpis.totalWarehouses)} icon={Warehouse} tone="violet" hint={`${kpis.activeWarehouses} active`} to="/warehouses" />
        <StatCard label="Inventory value" value={formatCompactCurrency(kpis.valuation)} icon={IndianRupee} tone="green" hint={formatCurrency(kpis.valuation)} />
        <StatCard label="Low stock" value={formatNumber(kpis.lowStock)} icon={TriangleAlert} tone="amber" hint="At or below reorder point" to="/alerts" />
        <StatCard label="Out of stock" value={formatNumber(kpis.outOfStock)} icon={PackageX} tone="red" hint="Zero units on hand" to="/alerts" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Stock movement activity" description="Units moved per day, last 14 days" icon={ChartColumn} />
          <div className="h-80 px-2 pt-4 pb-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={movementTrend} margin={{ top: 4, right: 16, left: 0, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="date" tickFormatter={shortDay} {...axisProps} interval="preserveStartEnd" minTickGap={16} />
                <YAxis {...axisProps} width={44} tickFormatter={(v) => formatNumber(v)} />
                <Tooltip cursor={{ fill: 'rgba(148,163,184,.12)' }} content={<ChartTooltip labelFormatter={shortDay} />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: '#475569', paddingTop: 8 }} />
                {['IN', 'OUT', 'TRANSFER', 'ADJUSTMENT'].map((t, i, arr) => (
                  <Bar
                    key={t}
                    dataKey={t}
                    name={TYPE_LABELS[t]}
                    stackId="a"
                    fill={TYPE_COLORS[t]}
                    stroke="#fff"
                    strokeWidth={1}
                    radius={i === arr.length - 1 ? [4, 4, 0, 0] : 0}
                    maxBarSize={28}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Value by category" description="Share of inventory valuation" icon={ChartPie} />
          <div className="h-52 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stockByCategory} dataKey="value" nameKey="category" innerRadius="58%" outerRadius="88%" paddingAngle={1} stroke="#fff" strokeWidth={2}>
                  {stockByCategory.map((c) => <Cell key={c.category} fill={categoryColor[c.category]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip valueFormatter={formatCurrency} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-2 px-5 pt-2 pb-5">
            {stockByCategory.map((c) => (
              <li key={c.category} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-full" style={{ background: categoryColor[c.category] }} />
                <span className="flex-1 truncate text-slate-600">{c.category}</span>
                <span className="tabular text-slate-500">{Math.round((c.value / totalValue) * 100)}%</span>
                <span className="tabular w-20 text-right font-medium text-slate-900">{formatCompactCurrency(c.value)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Stock by warehouse" description="Units on hand per site" icon={Warehouse} action={<Link to="/warehouses" className="text-xs font-medium text-blue-600 hover:text-blue-700">View all</Link>} />
          <div className="h-72 px-2 pt-4 pb-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stockByWarehouse} layout="vertical" margin={{ top: 0, right: 48, left: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="#eef2f7" />
                <XAxis type="number" {...axisProps} tickFormatter={(v) => formatNumber(v)} />
                <YAxis type="category" dataKey="code" {...axisProps} width={64} />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,.12)' }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                        <p className="font-medium text-slate-900">{payload[0].payload.name}</p>
                        <p className="tabular mt-1 text-slate-600">{formatNumber(payload[0].payload.units)} units · {formatCurrency(payload[0].payload.value)}</p>
                        <p className="text-slate-500">{payload[0].payload.skuCount} SKUs in stock</p>
                      </div>
                    ) : null
                  }
                />
                <Bar
                  dataKey="units"
                  name="Units"
                  fill={SERIES[0]}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={26}
                  label={{ position: 'right', fill: '#334155', fontSize: 12, formatter: (v) => formatNumber(v) }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader title="Stock alerts" description="Lowest stock first" icon={TriangleAlert} action={<Link to="/alerts" className="text-xs font-medium text-blue-600 hover:text-blue-700">View all</Link>} />
          {alerts.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">All products are above their reorder thresholds. 🎉</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {alerts.map((a) => (
                <li key={a._id}>
                  <Link to={`/products/${a._id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{a.name}</p>
                      <p className="tabular text-xs text-slate-500">{a.sku} · {formatNumber(a.totalStock)} / {formatNumber(a.reorderThreshold)} {a.unit}</p>
                    </div>
                    <StockStatusBadge status={a.stockStatus} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent movements" description="Latest ledger activity" icon={ArrowLeftRight} action={<Link to="/movements" className="text-xs font-medium text-blue-600 hover:text-blue-700">Open ledger</Link>} />
          <MovementList movements={recentMovements.slice(0, 6)} />
        </Card>
      </div>

      <StockOperationModal open={opOpen} onClose={() => setOpOpen(false)} />
    </>
  );
}
