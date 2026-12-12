import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, CircleCheck, PackageX, TriangleAlert } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { formatNumber } from '../lib/format';
import { PageHeader, Card, StatCard, Table, Th, Td, FilterBar } from '../components/ui/Layout';
import { FilterSelect } from '../components/ui/Form';
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/Feedback';
import { StockStatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import StockOperationModal from '../components/forms/StockOperationModal';

export default function AlertsPage() {
  const { data: alerts, meta, error, initialLoading, refetch } = useApi('/alerts', {}, { refreshOnStockChange: true });
  const [filter, setFilter] = useState('all');
  const [restock, setRestock] = useState(null);

  const rows = useMemo(() => (alerts || []).filter((a) => filter === 'all' || a.stockStatus === filter), [alerts, filter]);

  return (
    <>
      <PageHeader title="Stock alerts" description="Products at or below their reorder threshold, most urgent first." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Out of stock" value={formatNumber(meta?.outOfStock ?? 0)} icon={PackageX} tone="red" hint="Zero units across all warehouses" />
        <StatCard label="Low stock" value={formatNumber(meta?.lowStock ?? 0)} icon={TriangleAlert} tone="amber" hint="At or below reorder threshold" />
        <StatCard label="Units to reorder" value={formatNumber((alerts || []).reduce((s, a) => s + a.suggestedReorder, 0))} icon={ArrowDownToLine} tone="blue" hint="Suggested: restore to 2× threshold" />
      </div>

      <Card className="mt-6">
        <FilterBar>
          <p className="text-sm font-semibold text-slate-900">Products needing attention</p>
          <FilterSelect value={filter} onChange={setFilter} label="Filter alerts" className="lg:ml-auto">
            <option value="all">All alerts</option>
            <option value="out_of_stock">Out of stock</option>
            <option value="low_stock">Low stock</option>
          </FilterSelect>
        </FilterBar>
        {initialLoading ? (
          <TableSkeleton />
        ) : error && !alerts ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : rows.length === 0 ? (
          <EmptyState icon={CircleCheck} title="All stock levels are healthy" description="No products are at or below their reorder threshold." />
        ) : (
          <Table>
            <thead className="border-b border-slate-100">
              <tr><Th>Product</Th><Th>Status</Th><Th align="right">On hand</Th><Th align="right">Threshold</Th><Th align="right">Suggested reorder</Th><Th>Held at</Th><Th align="right"><span className="sr-only">Action</span></Th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((a) => (
                <tr key={a._id} className={a.stockStatus === 'out_of_stock' ? 'bg-red-50/30' : ''}>
                  <Td>
                    <Link to={`/products/${a._id}`} className="font-medium text-slate-900 hover:text-blue-600">{a.name}</Link>
                    <p className="font-mono text-xs text-slate-500">{a.sku} · {a.category}</p>
                  </Td>
                  <Td><StockStatusBadge status={a.stockStatus} /></Td>
                  <Td align="right" className={`tabular font-semibold ${a.totalStock === 0 ? 'text-red-600' : 'text-amber-700'}`}>{formatNumber(a.totalStock)}</Td>
                  <Td align="right" className="tabular text-slate-600">{formatNumber(a.reorderThreshold)}</Td>
                  <Td align="right" className="tabular font-medium text-slate-900">{formatNumber(a.suggestedReorder)} {a.unit}</Td>
                  <Td className="text-xs text-slate-600">
                    {a.warehouses.filter((w) => w.quantity > 0).length === 0
                      ? <span className="text-slate-400">None</span>
                      : a.warehouses.filter((w) => w.quantity > 0).map((w) => `${w.warehouse.code}: ${formatNumber(w.quantity)}`).join(' · ')}
                  </Td>
                  <Td align="right">
                    <Button size="sm" variant="secondary" icon={ArrowDownToLine} onClick={() => setRestock(a)}>Restock</Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <StockOperationModal open={Boolean(restock)} onClose={() => setRestock(null)} type="in" defaults={{ productId: restock?._id }} />
    </>
  );
}
