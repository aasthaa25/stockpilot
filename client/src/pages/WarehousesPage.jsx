import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Boxes, MapPin, Pencil, Plus, Trash2, User, Warehouse } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { can } from '../lib/permissions';
import { formatCompactCurrency, formatNumber } from '../lib/format';
import { PageHeader, Card } from '../components/ui/Layout';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/Modal';
import Button from '../components/ui/Button';
import WarehouseFormModal from '../components/forms/WarehouseFormModal';

export function UtilizationBar({ value }) {
  if (value === null || value === undefined) return <p className="text-xs text-slate-400">Capacity not tracked</p>;
  const color = value >= 90 ? 'bg-red-500' : value >= 70 ? 'bg-amber-500' : 'bg-blue-500';
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="text-slate-500">Capacity used</span><span className="tabular font-medium text-slate-700">{value}%</span></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} /></div>
    </div>
  );
}

export default function WarehousesPage() {
  const { role } = useAuth();
  const toast = useToast();
  const { data: warehouses, error, initialLoading, refetch } = useApi('/warehouses', {}, { refreshOnStockChange: true });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const confirmDelete = async () => {
    setDeleteLoading(true);
    try {
      await api.delete(`/warehouses/${deleting._id}`);
      toast.success('Warehouse deleted', deleting.name);
      setDeleting(null);
      refetch();
    } catch (err) {
      toast.error('Could not delete warehouse', getErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  };

  const openCreate = () => { setEditing(null); setFormOpen(true); };

  return (
    <>
      <PageHeader
        title="Warehouses"
        description="Your storage network, capacity and stock held at each site."
        actions={can.manageCatalog(role) && <Button icon={Plus} onClick={openCreate}>Add warehouse</Button>}
      />

      {initialLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-60 rounded-xl" />)}</div>
      ) : error && !warehouses ? (
        <Card><ErrorState message={error} onRetry={refetch} /></Card>
      ) : warehouses.length === 0 ? (
        <Card>
          <EmptyState icon={Warehouse} title="No warehouses yet" description="Add a warehouse to start receiving stock." action={can.manageCatalog(role) && <Button icon={Plus} onClick={openCreate}>Add warehouse</Button>} />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((w) => (
            <Card key={w._id} className={`flex flex-col transition hover:border-blue-200 hover:shadow-md ${!w.isActive ? 'opacity-75' : ''}`}>
              <Link to={`/warehouses/${w._id}`} className="block flex-1 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-navy-900 text-white"><Warehouse className="size-5" /></div>
                    <div>
                      <h3 className="font-semibold text-slate-900">{w.name}</h3>
                      <p className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="size-3" />{w.city}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone="navy" className="font-mono">{w.code}</Badge>
                    {!w.isActive && <Badge tone="slate">Inactive</Badge>}
                  </div>
                </div>
                <dl className="mt-5 grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3 text-center">
                  <div><dt className="text-[11px] font-medium text-slate-500 uppercase">Units</dt><dd className="tabular mt-0.5 font-semibold text-slate-900">{formatNumber(w.totalUnits)}</dd></div>
                  <div><dt className="text-[11px] font-medium text-slate-500 uppercase">SKUs</dt><dd className="tabular mt-0.5 font-semibold text-slate-900">{formatNumber(w.skuCount)}</dd></div>
                  <div><dt className="text-[11px] font-medium text-slate-500 uppercase">Value</dt><dd className="tabular mt-0.5 font-semibold text-slate-900">{formatCompactCurrency(w.stockValue)}</dd></div>
                </dl>
                <div className="mt-4"><UtilizationBar value={w.utilization} /></div>
                {w.contactName && <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500"><User className="size-3.5" />{w.contactName}</p>}
              </Link>
              {(can.manageCatalog(role) || can.deleteRecords(role)) && (
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
                  <Link to={`/warehouses/${w._id}`} className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"><Boxes className="size-3.5" /> View inventory</Link>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing(w); setFormOpen(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={`Edit ${w.name}`}><Pencil className="size-4" /></button>
                    {can.deleteRecords(role) && <button onClick={() => setDeleting(w)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${w.name}`}><Trash2 className="size-4" /></button>}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <WarehouseFormModal open={formOpen} onClose={() => setFormOpen(false)} warehouse={editing} onSaved={refetch} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteLoading}
        title={`Delete ${deleting?.name}?`}
        message={deleting?.totalUnits > 0
          ? <>This warehouse still holds <strong>{formatNumber(deleting.totalUnits)} units</strong>. Transfer or stock out everything first — the server will block deletion.</>
          : 'This warehouse will be permanently removed. Ledger history referencing it is preserved.'}
        confirmLabel="Delete warehouse"
      />
    </>
  );
}
