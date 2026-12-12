import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { useApi, useDebounce } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { getErrorMessage } from '../lib/api';
import { can } from '../lib/permissions';
import { formatCurrency, formatNumber } from '../lib/format';
import { PageHeader, Card, Table, Th, Td, Pagination, FilterBar } from '../components/ui/Layout';
import { SearchInput, FilterSelect } from '../components/ui/Form';
import { EmptyState, ErrorState, TableSkeleton } from '../components/ui/Feedback';
import { StockStatusBadge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/Modal';
import Button from '../components/ui/Button';
import ProductFormModal from '../components/forms/ProductFormModal';

export function StockBar({ total, threshold }) {
  // Visual cue: fill relative to 3× the reorder point.
  const max = Math.max(threshold * 3, 1);
  const pct = Math.min(100, Math.round((total / max) * 100));
  const color = total <= 0 ? 'bg-red-500' : total <= threshold ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100" aria-hidden>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, total > 0 ? 4 : 0)}%` }} />
    </div>
  );
}

export default function ProductsPage() {
  const { role } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [sort, setSort] = useState({ sortBy: 'name', order: 'asc' });
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const debouncedSearch = useDebounce(search);

  // Sync when the global search bar navigates here with ?search=
  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  useEffect(() => setPage(1), [debouncedSearch, category, status, sort]);

  const { data: products, meta, loading, initialLoading, error, refetch } = useApi(
    '/products',
    { search: debouncedSearch, category, status, ...sort, page, limit: 15 },
    { refreshOnStockChange: true }
  );
  const { data: categories, refetch: refetchCategories } = useApi('/products/categories');

  const onSort = (key) =>
    setSort((s) => ({ sortBy: key, order: s.sortBy === key && s.order === 'asc' ? 'desc' : 'asc' }));

  const filtersActive = debouncedSearch || category || status !== 'all';
  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setStatus('all');
    setSearchParams({});
  };

  const confirmDelete = async () => {
    setDeleteLoading(true);
    try {
      await api.delete(`/products/${deleting._id}`);
      toast.success('Product deleted', `${deleting.sku} was removed from the catalogue`);
      setDeleting(null);
      refetch();
      refetchCategories();
    } catch (err) {
      toast.error('Could not delete product', getErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Your product catalogue with live stock levels across all warehouses."
        actions={can.manageCatalog(role) && (
          <Button icon={Plus} onClick={() => { setEditing(null); setFormOpen(true); }}>Add product</Button>
        )}
      />

      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, SKU or category…" className="lg:max-w-sm lg:flex-1" />
          <div className="flex flex-wrap gap-3 lg:ml-auto">
            <FilterSelect value={category} onChange={setCategory} label="Filter by category">
              <option value="">All categories</option>
              {(categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
            </FilterSelect>
            <FilterSelect value={status} onChange={setStatus} label="Filter by stock status">
              <option value="all">All stock levels</option>
              <option value="in_stock">In stock</option>
              <option value="low_stock">Low stock</option>
              <option value="out_of_stock">Out of stock</option>
            </FilterSelect>
            {filtersActive && <Button variant="ghost" onClick={clearFilters}>Clear</Button>}
          </div>
        </FilterBar>

        {initialLoading ? (
          <TableSkeleton cols={6} />
        ) : error && !products ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : products.length === 0 ? (
          filtersActive ? (
            <EmptyState icon={Package} title="No products match your filters" description="Try a different search term or clear the filters." action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} />
          ) : (
            <EmptyState
              icon={Package}
              title="No products yet"
              description="Add your first product to start tracking inventory."
              action={can.manageCatalog(role) && <Button icon={Plus} onClick={() => setFormOpen(true)}>Add product</Button>}
            />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <thead className="border-b border-slate-100">
                <tr>
                  <Th sortKey="name" sort={sort} onSort={onSort}>Product</Th>
                  <Th sortKey="category" sort={sort} onSort={onSort}>Category</Th>
                  <Th sortKey="price" sort={sort} onSort={onSort} align="right">Unit price</Th>
                  <Th sortKey="totalStock" sort={sort} onSort={onSort}>Stock</Th>
                  <Th align="right">Value</Th>
                  <Th>Status</Th>
                  <Th align="right"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p._id} className="group cursor-pointer hover:bg-slate-50/70" onClick={() => navigate(`/products/${p._id}`)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Package className="size-4" /></div>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{p.name}</p>
                          <p className="font-mono text-xs text-slate-500">{p.sku}</p>
                        </div>
                      </div>
                    </Td>
                    <Td className="text-slate-600">{p.category}</Td>
                    <Td align="right" className="tabular text-slate-700">{formatCurrency(p.price)}</Td>
                    <Td>
                      <p className="tabular font-medium text-slate-900">{formatNumber(p.totalStock)} <span className="text-xs font-normal text-slate-500">{p.unit}</span></p>
                      <StockBar total={p.totalStock} threshold={p.reorderThreshold} />
                    </Td>
                    <Td align="right" className="tabular text-slate-700">{formatCurrency(p.stockValue)}</Td>
                    <Td><StockStatusBadge status={p.stockStatus} /></Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <Link to={`/products/${p._id}`} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="View details" aria-label={`View ${p.name}`}><Eye className="size-4" /></Link>
                        {can.manageCatalog(role) && (
                          <button onClick={() => { setEditing(p); setFormOpen(true); }} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Edit" aria-label={`Edit ${p.name}`}><Pencil className="size-4" /></button>
                        )}
                        {can.deleteRecords(role) && (
                          <button onClick={() => setDeleting(p)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Delete" aria-label={`Delete ${p.name}`}><Trash2 className="size-4" /></button>
                        )}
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

      <ProductFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        product={editing}
        categories={categories || []}
        onSaved={() => { refetch(); refetchCategories(); }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteLoading}
        title={`Delete ${deleting?.name}?`}
        message={
          deleting?.totalStock > 0
            ? <>This product still has <strong>{formatNumber(deleting.totalStock)} units</strong> on hand. The server will block deletion until stock is zero.</>
            : 'The product will be removed from the catalogue. Its movement history is kept in the ledger for auditing.'
        }
        confirmLabel="Delete product"
      />
    </>
  );
}
