import { useEffect, useState } from 'react';
import { Warehouse } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../../lib/api';
import { validateForm, warehouseSchema } from '../../lib/validation';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../ui/Modal';
import Button from '../ui/Button';
import { Input } from '../ui/Form';
import { InlineError } from '../ui/Feedback';

const EMPTY = { code: '', name: '', city: '', address: '', capacity: '0', contactName: '', isActive: true };

export default function WarehouseFormModal({ open, onClose, warehouse, onSaved }) {
  const isEdit = Boolean(warehouse);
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
      warehouse
        ? {
            code: warehouse.code, name: warehouse.name, city: warehouse.city, address: warehouse.address || '',
            capacity: String(warehouse.capacity ?? 0), contactName: warehouse.contactName || '', isActive: warehouse.isActive,
          }
        : EMPTY
    );
  }, [open, warehouse]);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const { data, errors: errs } = validateForm(warehouseSchema, values);
    setErrors(errs);
    if (!data) return;
    setSaving(true);
    setFormError('');
    try {
      const payload = { ...data, isActive: values.isActive };
      const res = isEdit ? await api.patch(`/warehouses/${warehouse._id}`, payload) : await api.post('/warehouses', payload);
      toast.success(isEdit ? 'Warehouse updated' : 'Warehouse created', res.data.data.name);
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
      icon={Warehouse}
      title={isEdit ? 'Edit warehouse' : 'Add warehouse'}
      description={isEdit ? `Update ${warehouse?.name}` : 'Register a new storage location.'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="warehouse-form" loading={saving}>{isEdit ? 'Save changes' : 'Create warehouse'}</Button>
        </>
      }
    >
      <form id="warehouse-form" onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Warehouse code" required value={values.code} onChange={set('code')} error={errors.code} placeholder="e.g. PUN-01" className="uppercase" />
          <Input label="Name" required value={values.name} onChange={set('name')} error={errors.name} placeholder="e.g. Pune Distribution Centre" />
          <Input label="City" required value={values.city} onChange={set('city')} error={errors.city} placeholder="e.g. Pune" />
          <Input label="Capacity (units)" type="number" min="0" value={values.capacity} onChange={set('capacity')} error={errors.capacity} hint="0 = not tracked" />
          <Input label="Address" value={values.address} onChange={set('address')} error={errors.address} className="sm:col-span-2" />
          <Input label="Site contact" value={values.contactName} onChange={set('contactName')} error={errors.contactName} placeholder="Warehouse lead" />
          {isEdit && (
            <label className="flex items-center gap-3 self-end rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
              <input
                type="checkbox"
                checked={values.isActive}
                onChange={(e) => setValues((v) => ({ ...v, isActive: e.target.checked }))}
                className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                <span className="font-medium text-slate-800">Active</span>
                <span className="block text-xs text-slate-500">Inactive sites cannot receive or ship stock</span>
              </span>
            </label>
          )}
        </div>
      </form>
    </Modal>
  );
}
