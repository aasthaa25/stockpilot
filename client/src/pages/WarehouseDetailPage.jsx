import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Boxes, History, IndianRupee, MapPin, Package, Pencil, SlidersHorizontal, Warehouse } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/permissions';
import { formatCurrency, formatNumber } from '../lib/format';
import { PageHeader, Card, CardHeader, StatCard, Table, Th, Td, FilterBar } from '../components/ui/Layout';
import { SearchInput } from '../components/ui/Form';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/Feedback';
import { Badge, StockStatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import MovementList from '../components/MovementList';
import WarehouseFormModal from '../components/forms/WarehouseFormModal';
import StockOperationModal from '../components/forms/StockOperationModal';
import { UtilizationBar } from './WarehousesPage';

export default function WarehouseDetailPage() {
  const { id } = useParams();
  const { role } = useAuth();
  const { data: w, error, initialLoading, refetch } = useApi(`/warehouses/${id}`, {}, { refreshOnStockChange: true });
  const [search, setSearch] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [op, setOp] = useState(null);

  const items = useMemo(() => {
    if (!w) return [];
    const q = search.trim().toLowerCase();
    return w.inventory.filter((i) => !q || i.product.name.toLowerCase().includes(q) || i.product.sku.toLowerCase().includes(q));
  }, [w, search]);

  if (initialLoading) return <PageLoader />;
  if (error && !w) return <Card><ErrorState message={error} onRetry={refetch} /></Card>;

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Warehouses', to: '/warehouses' }, { label: w.code }]}
        title={w.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <MapPin className="size-3.5" /> {w.address || w.city}
            {!w.isActive && <Badge tone="slate">Inactive</Badge>}
          </span>
        }
        actions={
          <>
            {can.manageCatalog(role) && <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>}
            {w.isActive && <Button icon={ArrowDownToLine} onClick={() => setOp({ type: 'in' })}>Receive stock</Button>}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Units on hand" value={formatNumber(w.totalUnits)} icon={Boxes} tone="blue" hint={w.capacity ? `of ${formatNumber(w.capacity)} capacity` : 'Capacity not tracked'} />
        <StatCard label="SKUs in stock" value={formatNumber(w.skuCount)} icon={Package} tone="violet" />
        <StatCard label="Stock value" value={formatCurrency(w.stockValue)} icon={IndianRupee} tone="green" />
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="mb-3 text-sm font-medium text-slate-500">Utilisation</p>
          <UtilizationBar value={w.utilization} />
          {w.contactName && <p className="mt-3 text-xs text-slate-500">Site lead: {w.contactName}</p>}
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Inventory at this site" description="Status reflects company-wide stock vs. reorder threshold" icon={Warehouse} />
          <FilterBar><SearchInput value={search} onChange={setSearch} placeholder="Filter products…" className="lg:max-w-xs lg:flex-1" /></FilterBar>
          {items.length === 0 ? (
            <EmptyState compact icon={Package} title={search ? 'No matching products' : 'No stock held here'} description={search ? 'Try another search term.' : 'Receive stock or transfer it in from another warehouse.'} />
          ) : (
            <Table>
              <thead className="border-b border-slate-100">
                <tr><Th>Product</Th><Th align="right">Qty here</Th><Th align="right">Value</Th><Th>Status</Th><Th align="right"><span className="sr-only">Actions</span></Th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((i) => (
                  <tr key={i._id} className="hover:bg-slate-50/70">
                    <Td>
                      <Link to={`/products/${i.product._id}`} className="font-medium text-slate-900 hover:text-blue-600">{i.product.name}</Link>
                      <p className="font-mono text-xs text-slate-500">{i.product.sku}</p>
                    </Td>
                    <Td align="right" className="tabular font-medium text-slate-900">{formatNumber(i.quantity)} <span className="text-xs font-normal text-slate-500">{i.product.unit}</span></Td>
                    <Td align="right" className="tabular text-slate-700">{formatCurrency(i.value)}</Td>
                    <Td><StockStatusBadge status={i.stockStatus} /></Td>
                    <Td align="right">
                      {w.isActive && (
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setOp({ type: 'out', productId: i.product._id })} disabled={!i.quantity} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title="Stock out"><ArrowUpFromLine className="size-4" /></button>
                          {can.transferStock(role) && <button onClick={() => setOp({ type: 'transfer', productId: i.product._id })} disabled={!i.quantity} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-30" title="Transfer"><ArrowLeftRight className="size-4" /></button>}
                          {can.adjustStock(role) && <button onClick={() => setOp({ type: 'adjust', productId: i.product._id })} className="rounded-lg p-2 text-slate-400 hover:bg-violet-50 hover:text-violet-600" title="Adjust"><SlidersHorizontal className="size-4" /></button>}
                        </div>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Recent activity" icon={History} action={<Link to={`/movements?warehouse=${w._id}`} className="text-xs font-medium text-blue-600 hover:text-blue-700">Full history</Link>} />
          <MovementList movements={w.recentMovements.slice(0, 8)} />
        </Card>
      </div>

      <WarehouseFormModal open={editOpen} onClose={() => setEditOpen(false)} warehouse={w} onSaved={refetch} />
      <StockOperationModal open={Boolean(op)} onClose={() => setOp(null)} type={op?.type} defaults={{ productId: op?.productId, warehouseId: w._id }} />
    </>
  );
}
