import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Boxes, SlidersHorizontal } from 'lucide-react';
import { useApi, useDebounce } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { can } from '../lib/permissions';
import { formatCurrency, formatDateTime, formatNumber } from '../lib/format';
import { PageHeader, Card, Table, Th, Td, Pagination, FilterBar } from '../components/ui/Layout';
import { SearchInput, FilterSelect } from '../components/ui/Form';
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/Feedback';
import StockOperationModal, { OPERATIONS } from '../components/forms/StockOperationModal';

const ACTION_STYLES = {
  in: 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50 text-emerald-700',
  out: 'border-red-200 bg-red-50/60 hover:bg-red-50 text-red-700',
  transfer: 'border-blue-200 bg-blue-50/60 hover:bg-blue-50 text-blue-700',
  adjust: 'border-violet-200 bg-violet-50/60 hover:bg-violet-50 text-violet-700',
};

export default function InventoryPage() {
  const { role } = useAuth();
  const [search, setSearch] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [page, setPage] = useState(1);
  const [op, setOp] = useState(null);
  const debounced = useDebounce(search);

  useEffect(() => setPage(1), [debounced, warehouse]);

  const { data: rows, meta, loading, initialLoading, error, refetch } = useApi(
    '/inventory',
    { search: debounced, warehouse, page, limit: 20 },
    { refreshOnStockChange: true }
  );
  const { data: warehouses } = useApi('/warehouses');

  const actions = [
    { type: 'in', allowed: true },
    { type: 'out', allowed: true },
    { type: 'transfer', allowed: can.transferStock(role) },
    { type: 'adjust', allowed: can.adjustStock(role) },
  ];

  return (
    <>
      <PageHeader title="Stock operations" description="Receive, dispatch, transfer and adjust stock. Every operation is validated and written to the ledger." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map(({ type, allowed }) => {
          const o = OPERATIONS[type];
          const Icon = o.icon;
          return (
            <button
              key={type}
              type="button"
              disabled={!allowed}
              onClick={() => setOp({ type })}
              className={`group flex items-start gap-4 rounded-xl border p-5 text-left transition disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 ${ACTION_STYLES[type]}`}
              title={allowed ? o.desc : 'Requires Manager or Admin role'}
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs"><Icon className="size-5" /></div>
              <div>
                <p className="font-semibold">{o.label}</p>
                <p className="mt-0.5 text-xs opacity-80">{allowed ? o.desc : 'Manager or Admin only'}</p>
              </div>
            </button>
          );
        })}
      </div>

      <Card className="mt-6">
        <div className="border-b border-slate-100 px-5 pt-4">
          <h2 className="text-sm font-semibold text-slate-900">Current stock levels</h2>
          <p className="mt-0.5 text-xs text-slate-500">On-hand quantity for each product at each warehouse</p>
        </div>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search product name or SKU…" className="lg:max-w-sm lg:flex-1" />
          <FilterSelect value={warehouse} onChange={setWarehouse} label="Filter by warehouse" className="lg:ml-auto">
            <option value="">All warehouses</option>
            {(warehouses || []).map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
          </FilterSelect>
        </FilterBar>

        {initialLoading ? (
          <TableSkeleton />
        ) : error && !rows ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Boxes} title="No stock records found" description={debounced || warehouse ? 'Try changing your filters.' : 'Record a stock-in to get started.'} />
        ) : (
          <div className={loading ? 'opacity-60' : ''}>
            <Table>
              <thead className="border-b border-slate-100">
                <tr><Th>Product</Th><Th>Warehouse</Th><Th align="right">On hand</Th><Th align="right">Value</Th><Th>Last updated</Th><Th align="right"><span className="sr-only">Actions</span></Th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <Td>
                      <Link to={`/products/${r.product._id}`} className="font-medium text-slate-900 hover:text-blue-600">{r.product.name}</Link>
                      <p className="font-mono text-xs text-slate-500">{r.product.sku}</p>
                    </Td>
                    <Td>
                      <Link to={`/warehouses/${r.warehouse._id}`} className="text-slate-700 hover:text-blue-600">{r.warehouse.name}</Link>
                      <p className="text-xs text-slate-500">{r.warehouse.code}</p>
                    </Td>
                    <Td align="right" className={`tabular font-semibold ${r.quantity === 0 ? 'text-red-600' : 'text-slate-900'}`}>{formatNumber(r.quantity)} <span className="text-xs font-normal text-slate-500">{r.product.unit}</span></Td>
                    <Td align="right" className="tabular text-slate-700">{formatCurrency(r.quantity * r.product.price)}</Td>
                    <Td className="text-slate-500">{formatDateTime(r.updatedAt)}</Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setOp({ type: 'in', productId: r.product._id, warehouseId: r.warehouse._id })} className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600" title="Stock in" aria-label="Stock in"><ArrowDownToLine className="size-4" /></button>
                        <button onClick={() => setOp({ type: 'out', productId: r.product._id, warehouseId: r.warehouse._id })} disabled={!r.quantity} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title="Stock out" aria-label="Stock out"><ArrowUpFromLine className="size-4" /></button>
                        {can.transferStock(role) && <button onClick={() => setOp({ type: 'transfer', productId: r.product._id, warehouseId: r.warehouse._id })} disabled={!r.quantity} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-30" title="Transfer" aria-label="Transfer"><ArrowLeftRight className="size-4" /></button>}
                        {can.adjustStock(role) && <button onClick={() => setOp({ type: 'adjust', productId: r.product._id, warehouseId: r.warehouse._id })} className="rounded-lg p-2 text-slate-400 hover:bg-violet-50 hover:text-violet-600" title="Adjust" aria-label="Adjust"><SlidersHorizontal className="size-4" /></button>}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={meta} onPage={setPage} />
          </div>
        )}
      </Card>

      <StockOperationModal open={Boolean(op)} onClose={() => setOp(null)} type={op?.type} defaults={{ productId: op?.productId, warehouseId: op?.warehouseId }} />
    </>
  );
}
