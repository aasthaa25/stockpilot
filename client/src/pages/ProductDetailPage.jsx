import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Boxes, History, IndianRupee, Pencil, SlidersHorizontal, Target, Warehouse } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/permissions';
import { formatCurrency, formatDate, formatNumber } from '../lib/format';
import { PageHeader, Card, CardHeader, StatCard, Table, Th, Td } from '../components/ui/Layout';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/Feedback';
import { Badge, StockStatusBadge } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import MovementList from '../components/MovementList';
import ProductFormModal from '../components/forms/ProductFormModal';
import StockOperationModal from '../components/forms/StockOperationModal';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { role } = useAuth();
  const { data: p, error, initialLoading, refetch } = useApi(`/products/${id}`, {}, { refreshOnStockChange: true });
  const [editOpen, setEditOpen] = useState(false);
  const [op, setOp] = useState(null); // { type, warehouseId }

  if (initialLoading) return <PageLoader />;
  if (error && !p) return <Card><ErrorState message={error} onRetry={refetch} /></Card>;

  const maxQty = Math.max(...p.inventory.map((i) => i.quantity), 1);

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Products', to: '/products' }, { label: p.sku }]}
        title={p.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{p.sku}</span> · {p.category} · <StockStatusBadge status={p.stockStatus} />
          </span>
        }
        actions={
          <>
            {can.manageCatalog(role) && <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>}
            <Button variant="secondary" icon={ArrowUpFromLine} onClick={() => setOp({ type: 'out' })}>Stock out</Button>
            <Button icon={ArrowDownToLine} onClick={() => setOp({ type: 'in' })}>Stock in</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total on hand" value={`${formatNumber(p.totalStock)} ${p.unit}`} icon={Boxes} tone="blue" hint={`Across ${p.inventory.filter((i) => i.quantity > 0).length} warehouses`} />
        <StatCard label="Stock value" value={formatCurrency(p.stockValue)} icon={IndianRupee} tone="green" hint={`${formatCurrency(p.price)} per ${p.unit}`} />
        <StatCard label="Reorder threshold" value={formatNumber(p.reorderThreshold)} icon={Target} tone="amber" hint={p.totalStock <= p.reorderThreshold ? `${formatNumber(Math.max(p.reorderThreshold - p.totalStock, 0))} below target` : `${formatNumber(p.totalStock - p.reorderThreshold)} above threshold`} />
        <StatCard label="Added" value={formatDate(p.createdAt)} icon={History} tone="navy" hint={`Updated ${formatDate(p.updatedAt)}`} />
      </div>

      {p.description && (
        <Card padded className="mt-6">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Description</p>
          <p className="mt-1.5 text-sm text-slate-700">{p.description}</p>
        </Card>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Stock by warehouse" description="Where this product is held" icon={Warehouse} />
          {p.inventory.length === 0 ? (
            <EmptyState compact icon={Warehouse} title="Not stocked anywhere yet" description="Record a stock-in to place this product in a warehouse." action={<Button size="sm" icon={ArrowDownToLine} onClick={() => setOp({ type: 'in' })}>Stock in</Button>} />
          ) : (
            <Table>
              <thead className="border-b border-slate-100">
                <tr><Th>Warehouse</Th><Th>Quantity</Th><Th align="right">Value</Th><Th align="right"><span className="sr-only">Actions</span></Th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {p.inventory.map((i) => (
                  <tr key={i._id} className="hover:bg-slate-50/70">
                    <Td>
                      <Link to={`/warehouses/${i.warehouse._id}`} className="font-medium text-slate-900 hover:text-blue-600">{i.warehouse.name}</Link>
                      <p className="text-xs text-slate-500">{i.warehouse.code} · {i.warehouse.city} {!i.warehouse.isActive && <Badge tone="slate">Inactive</Badge>}</p>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-3">
                        <span className="tabular w-14 font-medium text-slate-900">{formatNumber(i.quantity)}</span>
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${(i.quantity / maxQty) * 100}%` }} /></div>
                      </div>
                    </Td>
                    <Td align="right" className="tabular text-slate-700">{formatCurrency(i.quantity * p.price)}</Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setOp({ type: 'in', warehouseId: i.warehouse._id })} className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600" title="Stock in"><ArrowDownToLine className="size-4" /></button>
                        <button onClick={() => setOp({ type: 'out', warehouseId: i.warehouse._id })} disabled={i.quantity === 0} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title="Stock out"><ArrowUpFromLine className="size-4" /></button>
                        {can.transferStock(role) && <button onClick={() => setOp({ type: 'transfer', warehouseId: i.warehouse._id })} disabled={i.quantity === 0} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-30" title="Transfer"><ArrowLeftRight className="size-4" /></button>}
                        {can.adjustStock(role) && <button onClick={() => setOp({ type: 'adjust', warehouseId: i.warehouse._id })} className="rounded-lg p-2 text-slate-400 hover:bg-violet-50 hover:text-violet-600" title="Adjust"><SlidersHorizontal className="size-4" /></button>}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Recent movements" icon={History} action={<Link to={`/movements?product=${p._id}`} className="text-xs font-medium text-blue-600 hover:text-blue-700">Full history</Link>} />
          <MovementList movements={p.recentMovements.slice(0, 8)} showProduct={false} />
        </Card>
      </div>

      <ProductFormModal open={editOpen} onClose={() => setEditOpen(false)} product={p} onSaved={refetch} />
      <StockOperationModal open={Boolean(op)} onClose={() => setOp(null)} type={op?.type} defaults={{ productId: p._id, warehouseId: op?.warehouseId }} />
    </>
  );
}
