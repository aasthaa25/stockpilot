import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, History } from 'lucide-react';
import { useApi, useDebounce } from '../hooks/useApi';
import { formatDateTime, formatNumber } from '../lib/format';
import { PageHeader, Card, Table, Th, Td, Pagination, FilterBar } from '../components/ui/Layout';
import { SearchInput, FilterSelect } from '../components/ui/Form';
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/Feedback';
import { MovementTypeBadge, MOVEMENT_TYPES } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Route, qtyTone, signedQty } from '../components/MovementList';

const dateInput = 'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 shadow-xs focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none';

function toCsv(rows) {
  const header = ['Timestamp', 'Type', 'SKU', 'Product', 'Quantity', 'From', 'To', 'From balance', 'To balance', 'Reason', 'Reference', 'User'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((m) => [
    new Date(m.createdAt).toISOString(), m.type, m.productSku, m.productName, m.quantity, m.fromWarehouseName, m.toWarehouseName,
    m.fromBalanceAfter, m.toBalanceAfter, m.reason, m.reference, m.performedByName,
  ].map(esc).join(','));
  return [header.map(esc).join(','), ...lines].join('\n');
}

export default function MovementsPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [warehouse, setWarehouse] = useState(params.get('warehouse') || '');
  const [product] = useState(params.get('product') || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search);

  useEffect(() => setPage(1), [debounced, type, warehouse, from, to]);

  const { data: rows, meta, loading, initialLoading, error, refetch } = useApi(
    '/movements',
    { search: debounced, type, warehouse, product, from, to, page, limit: 20 },
    { refreshOnStockChange: true }
  );
  const { data: warehouses } = useApi('/warehouses');

  const active = debounced || type || warehouse || from || to;
  const clear = () => { setSearch(''); setType(''); setWarehouse(''); setFrom(''); setTo(''); };

  const exportCsv = () => {
    const blob = new Blob([toCsv(rows || [])], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stockpilot-ledger-page${page}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title="Movement ledger"
        description="Immutable, auditable record of every stock movement — who did what, where, when and why."
        actions={<Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!rows?.length}>Export page (CSV)</Button>}
      />

      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search SKU, product, reason, reference, user…" className="lg:max-w-sm lg:flex-1" />
          <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
            <FilterSelect value={type} onChange={setType} label="Filter by movement type">
              <option value="">All types</option>
              {Object.entries(MOVEMENT_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </FilterSelect>
            <FilterSelect value={warehouse} onChange={setWarehouse} label="Filter by warehouse">
              <option value="">All warehouses</option>
              {(warehouses || []).map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </FilterSelect>
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={dateInput} aria-label="From date" />
            <span className="text-sm text-slate-400">to</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={dateInput} aria-label="To date" />
            {active && <Button variant="ghost" onClick={clear}>Clear</Button>}
          </div>
        </FilterBar>
        {product && (
          <div className="border-b border-slate-100 bg-blue-50/50 px-5 py-2 text-xs text-blue-800">
            Showing history for a single product. <Link to="/movements" reloadDocument className="font-semibold underline">Show all products</Link>
          </div>
        )}

        {initialLoading ? (
          <TableSkeleton cols={7} />
        ) : error && !rows ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : rows.length === 0 ? (
          <EmptyState icon={History} title="No movements found" description={active ? 'No ledger entries match these filters.' : 'Stock operations will be recorded here.'} />
        ) : (
          <div className={loading ? 'opacity-60' : ''}>
            <Table minWidth={1080}>
              <thead className="border-b border-slate-100">
                <tr><Th>Date & time</Th><Th>Type</Th><Th>Product</Th><Th align="right">Qty</Th><Th>Location</Th><Th align="right">Balance after</Th><Th>Reason / ref</Th><Th>User</Th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((m) => (
                  <tr key={m._id} className="align-top hover:bg-slate-50/70">
                    <Td className="tabular whitespace-nowrap text-slate-600">{formatDateTime(m.createdAt)}</Td>
                    <Td><MovementTypeBadge type={m.type} /></Td>
                    <Td className="max-w-[220px]">
                      <Link to={`/products/${m.product}`} title={m.productName} className="block truncate font-medium text-slate-900 hover:text-blue-600">{m.productName}</Link>
                      <p className="font-mono text-xs text-slate-500">{m.productSku}</p>
                    </Td>
                    <Td align="right" className={`tabular font-semibold ${qtyTone(m)}`}>{signedQty(m)}</Td>
                    <Td className="whitespace-nowrap text-slate-600"><Route m={m} /></Td>
                    <Td align="right" className="tabular text-slate-600">
                      {m.type === 'TRANSFER'
                        ? <span className="whitespace-nowrap">{formatNumber(m.fromBalanceAfter)} → {formatNumber(m.toBalanceAfter)}</span>
                        : formatNumber(m.toBalanceAfter ?? m.fromBalanceAfter)}
                    </Td>
                    <Td className="max-w-[200px]">
                      <p className="truncate text-slate-700" title={m.reason}>{m.reason || '—'}</p>
                      {m.reference && <p className="truncate font-mono text-xs text-slate-500">{m.reference}</p>}
                    </Td>
                    <Td className="whitespace-nowrap text-slate-600">{m.performedByName}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={meta} onPage={setPage} />
          </div>
        )}
      </Card>
    </>
  );
}
