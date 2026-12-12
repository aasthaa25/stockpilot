import { useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowLeftRight, ArrowRight, ArrowUpFromLine, SlidersHorizontal } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../../lib/api';
import { stockOperationSchemas, validateForm } from '../../lib/validation';
import { emitStockChanged } from '../../lib/events';
import { can } from '../../lib/permissions';
import { formatNumber } from '../../lib/format';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select } from '../ui/Form';
import { InlineError, Spinner } from '../ui/Feedback';

export const OPERATIONS = {
  in: { label: 'Stock in', icon: ArrowDownToLine, endpoint: '/inventory/stock-in', verb: 'Receive stock', desc: 'Record goods received into a warehouse (e.g. purchase order delivery).' },
  out: { label: 'Stock out', icon: ArrowUpFromLine, endpoint: '/inventory/stock-out', verb: 'Dispatch stock', desc: 'Record goods leaving a warehouse (e.g. sales order, consumption).' },
  transfer: { label: 'Transfer', icon: ArrowLeftRight, endpoint: '/inventory/transfer', verb: 'Transfer stock', desc: 'Move stock between two warehouses in a single atomic operation.' },
  adjust: { label: 'Adjust', icon: SlidersHorizontal, endpoint: '/inventory/adjust', verb: 'Apply adjustment', desc: 'Correct the on-hand count after a cycle count, damage or loss.' },
};

const allowed = (role) => ['in', 'out', ...(can.transferStock(role) ? ['transfer'] : []), ...(can.adjustStock(role) ? ['adjust'] : [])];

function useBalance(productId, warehouseId, enabled) {
  const [state, setState] = useState({ quantity: null, loading: false });
  useEffect(() => {
    if (!enabled || !productId || !warehouseId) {
      setState({ quantity: null, loading: false });
      return undefined;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    api
      .get('/inventory/balance', { params: { product: productId, warehouse: warehouseId } })
      .then((res) => !cancelled && setState({ quantity: res.data.data.quantity, loading: false }))
      .catch(() => !cancelled && setState({ quantity: null, loading: false }));
    return () => {
      cancelled = true;
    };
  }, [productId, warehouseId, enabled]);
  return state;
}

const EMPTY = { productId: '', warehouseId: '', fromWarehouseId: '', toWarehouseId: '', quantity: '', newQuantity: '', reason: '', reference: '' };

export default function StockOperationModal({ open, onClose, type: initialType = 'in', defaults = {}, onDone }) {
  const { role } = useAuth();
  const toast = useToast();
  const types = allowed(role);
  const [type, setType] = useState(initialType);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const { data: products, loading: loadingProducts } = useApi('/products', { limit: 100, sortBy: 'name', order: 'asc' }, { skip: !open });
  const { data: warehouses } = useApi('/warehouses', {}, { skip: !open });
  const activeWarehouses = useMemo(() => (warehouses || []).filter((w) => w.isActive), [warehouses]);

  useEffect(() => {
    if (!open) return;
    setType(types.includes(initialType) ? initialType : 'in');
    setErrors({});
    setFormError('');
    setValues({
      ...EMPTY,
      productId: defaults.productId || '',
      warehouseId: defaults.warehouseId || '',
      fromWarehouseId: defaults.warehouseId || '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialType, defaults.productId, defaults.warehouseId]);

  const sourceId = type === 'transfer' ? values.fromWarehouseId : values.warehouseId;
  const source = useBalance(values.productId, sourceId, open);
  const dest = useBalance(values.productId, values.toWarehouseId, open && type === 'transfer');

  const product = products?.find((p) => p._id === values.productId);
  const qty = Number(values.quantity) || 0;
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  // Live preview of the resulting balance.
  let preview = null;
  if (source.quantity !== null) {
    if (type === 'in') preview = { label: 'Balance after receipt', value: source.quantity + qty };
    if (type === 'out') preview = { label: 'Balance after dispatch', value: source.quantity - qty };
    if (type === 'transfer') preview = { label: 'Source balance after', value: source.quantity - qty };
    if (type === 'adjust' && values.newQuantity !== '') {
      const delta = Number(values.newQuantity) - source.quantity;
      preview = { label: 'Change', value: delta, signed: true };
    }
  }
  const insufficient = (type === 'out' || type === 'transfer') && source.quantity !== null && qty > source.quantity;

  const submit = async (e) => {
    e.preventDefault();
    const { data, errors: errs } = validateForm(stockOperationSchemas[type], values);
    setErrors(errs);
    if (!data) return;
    setSaving(true);
    setFormError('');
    const body = { ...data, reason: values.reason.trim(), reference: values.reference.trim() };
    try {
      await api.post(OPERATIONS[type].endpoint, body);
      const name = product ? `${product.sku} · ${product.name}` : 'Stock updated';
      const amount = type === 'adjust' ? `set to ${formatNumber(data.newQuantity)}` : `${formatNumber(data.quantity)} ${product?.unit || 'units'}`;
      toast.success(`${OPERATIONS[type].label} recorded`, `${name} — ${amount}`);
      emitStockChanged();
      onDone?.();
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const op = OPERATIONS[type];
  const warehouseOptions = (exclude) =>
    activeWarehouses.filter((w) => w._id !== exclude).map((w) => (
      <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
    ));

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={op.icon}
      title={op.verb}
      description={op.desc}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="stock-op-form" loading={saving} disabled={insufficient}>{op.verb}</Button>
        </>
      }
    >
      {types.length > 1 && (
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:grid-cols-4" role="tablist">
          {types.map((t) => {
            const Icon = OPERATIONS[t].icon;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={type === t}
                onClick={() => { setType(t); setErrors({}); setFormError(''); }}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  type === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="size-4" /> {OPERATIONS[t].label}
              </button>
            );
          })}
        </div>
      )}

      <form id="stock-op-form" onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={formError} />

        <Select label="Product" required value={values.productId} onChange={set('productId')} error={errors.productId} disabled={loadingProducts && !products}>
          <option value="">{loadingProducts && !products ? 'Loading products…' : 'Select a product'}</option>
          {(products || []).map((p) => (
            <option key={p._id} value={p._id}>{p.sku} — {p.name}</option>
          ))}
        </Select>

        {type === 'transfer' ? (
          <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto_1fr]">
            <Select label="From warehouse" required value={values.fromWarehouseId} onChange={set('fromWarehouseId')} error={errors.fromWarehouseId}>
              <option value="">Select source</option>
              {warehouseOptions()}
            </Select>
            <ArrowRight className="mx-auto hidden size-5 text-slate-400 sm:mt-9 sm:block" />
            <Select label="To warehouse" required value={values.toWarehouseId} onChange={set('toWarehouseId')} error={errors.toWarehouseId}>
              <option value="">Select destination</option>
              {warehouseOptions(values.fromWarehouseId)}
            </Select>
          </div>
        ) : (
          <Select label="Warehouse" required value={values.warehouseId} onChange={set('warehouseId')} error={errors.warehouseId}>
            <option value="">Select a warehouse</option>
            {warehouseOptions()}
          </Select>
        )}

        {/* Availability panel */}
        {values.productId && sourceId && (
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{type === 'transfer' ? 'Available at source' : 'Currently on hand'}</p>
              <p className="tabular mt-1 text-lg font-semibold text-slate-900">
                {source.loading ? <Spinner className="size-4" /> : `${formatNumber(source.quantity ?? 0)} ${product?.unit || ''}`}
              </p>
              {type === 'transfer' && values.toWarehouseId && dest.quantity !== null && (
                <p className="mt-1 text-xs text-slate-500">Destination holds {formatNumber(dest.quantity)}</p>
              )}
            </div>
            {preview && (
              <div>
                <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{preview.label}</p>
                <p className={`tabular mt-1 text-lg font-semibold ${preview.value < 0 && !preview.signed ? 'text-red-600' : preview.signed ? (preview.value >= 0 ? 'text-emerald-600' : 'text-red-600') : 'text-slate-900'}`}>
                  {preview.signed && preview.value > 0 ? '+' : ''}{formatNumber(preview.value)}
                </p>
              </div>
            )}
          </div>
        )}
        {insufficient && (
          <InlineError message={`Insufficient stock: only ${formatNumber(source.quantity)} available. Stock cannot go negative.`} />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {type === 'adjust' ? (
            <Input label="Counted quantity" required type="number" min="0" step="1" value={values.newQuantity} onChange={set('newQuantity')} error={errors.newQuantity} hint="The physical count — we record the difference" />
          ) : (
            <Input label="Quantity" required type="number" min="1" step="1" value={values.quantity} onChange={set('quantity')} error={errors.quantity} />
          )}
          <Input label="Reference" value={values.reference} onChange={set('reference')} error={errors.reference} placeholder={type === 'in' ? 'PO-10234' : type === 'out' ? 'SO-55821' : 'Optional'} />
        </div>
        <Input
          label="Reason / notes"
          required={type === 'adjust'}
          value={values.reason}
          onChange={set('reason')}
          error={errors.reason}
          placeholder={type === 'adjust' ? 'e.g. Cycle count correction, damaged goods' : 'Optional — shown in the movement ledger'}
        />
      </form>
    </Modal>
  );
}
