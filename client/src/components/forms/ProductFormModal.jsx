import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../../lib/api';
import { productSchema, validateForm } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Textarea } from '../ui/Form';
import { InlineError } from '../ui/Feedback';

const EMPTY = { sku: '', name: '', category: '', description: '', price: '', unit: 'pcs', reorderThreshold: '10' };

export default function ProductFormModal({ open, onClose, product, categories = [], onSaved }) {
  const isEdit = Boolean(product);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFormError('');
    setValues(
      product
        ? {
            sku: product.sku, name: product.name, category: product.category, description: product.description || '',
            price: String(product.price), unit: product.unit || 'pcs', reorderThreshold: String(product.reorderThreshold),
          }
        : EMPTY
    );
  }, [open, product]);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const { data, errors: errs } = validateForm(productSchema, values);
    setErrors(errs);
    if (!data) return;
    setSaving(true);
    setFormError('');
    try {
      const res = isEdit ? await api.patch(`/products/${product._id}`, data) : await api.post('/products', data);
      toast.success(isEdit ? 'Product updated' : 'Product created', `${res.data.data.sku} · ${res.data.data.name}`);
      onSaved?.(res.data.data);
      onClose();
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={Package}
      title={isEdit ? 'Edit product' : 'Add product'}
      description={isEdit ? `Update details for ${product?.sku}` : 'Create a new SKU in your catalogue. Stock is added via stock operations.'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="product-form" loading={saving}>{isEdit ? 'Save changes' : 'Create product'}</Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="SKU" required value={values.sku} onChange={set('sku')} error={errors.sku} placeholder="e.g. ELC-LAP-001" className="uppercase" />
          <Input label="Product name" required value={values.name} onChange={set('name')} error={errors.name} placeholder="e.g. ThinkBook 14 Laptop" />
          <div>
            <Input label="Category" required value={values.category} onChange={set('category')} error={errors.category} list="category-options" placeholder="e.g. Electronics" />
            <datalist id="category-options">
              {categories.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <Input label="Unit of measure" value={values.unit} onChange={set('unit')} error={errors.unit} placeholder="pcs, box, roll…" />
          <Input label="Unit price" required type="number" min="0" step="0.01" prefix="₹" value={values.price} onChange={set('price')} error={errors.price} placeholder="0.00" />
          <Input
            label="Reorder threshold"
            required
            type="number"
            min="0"
            step="1"
            value={values.reorderThreshold}
            onChange={set('reorderThreshold')}
            error={errors.reorderThreshold}
            hint="Alert when total stock falls to or below this level"
          />
        </div>
        <Textarea label="Description" value={values.description} onChange={set('description')} error={errors.description} placeholder="Optional details, specifications or notes" />
      </form>
    </Modal>
  );
}
