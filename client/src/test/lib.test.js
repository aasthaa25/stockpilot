import { describe, it, expect } from 'vitest';
import { formatCompactCurrency, formatCurrency, initials } from '../lib/format';
import { stockOperationSchemas, productSchema, registerSchema, validateForm } from '../lib/validation';
import { can } from '../lib/permissions';
import { signedQty } from '../components/MovementList';

describe('format helpers', () => {
  it('formats INR values in full and compact form', () => {
    expect(formatCurrency(1234567)).toBe('₹12,34,567');
    expect(formatCompactCurrency(8367662)).toBe('₹83.7L');
    expect(formatCompactCurrency(25_000_000)).toBe('₹2.5Cr');
    expect(formatCompactCurrency(4500)).toBe('₹4.5K');
  });

  it('derives initials', () => {
    expect(initials('Priya Sharma')).toBe('PS');
    expect(initials('')).toBe('');
  });
});

describe('client-side validation', () => {
  it('rejects zero, negative and fractional stock quantities', () => {
    const base = { productId: 'p', warehouseId: 'w' };
    expect(validateForm(stockOperationSchemas.out, { ...base, quantity: '0' }).errors.quantity).toMatch(/at least 1/);
    expect(validateForm(stockOperationSchemas.out, { ...base, quantity: '-3' }).errors.quantity).toBeDefined();
    expect(validateForm(stockOperationSchemas.out, { ...base, quantity: '1.5' }).errors.quantity).toMatch(/whole number/);
    expect(validateForm(stockOperationSchemas.out, { ...base, quantity: '4' }).data.quantity).toBe(4);
  });

  it('blocks transfers to the same warehouse', () => {
    const { errors } = validateForm(stockOperationSchemas.transfer, { productId: 'p', fromWarehouseId: 'a', toWarehouseId: 'a', quantity: '2' });
    expect(errors.toWarehouseId).toMatch(/differ/);
  });

  it('requires a reason for adjustments and allows counting down to zero', () => {
    expect(validateForm(stockOperationSchemas.adjust, { productId: 'p', warehouseId: 'w', newQuantity: '0', reason: '' }).errors.reason).toBeDefined();
    expect(validateForm(stockOperationSchemas.adjust, { productId: 'p', warehouseId: 'w', newQuantity: '0', reason: 'Damaged' }).data.newQuantity).toBe(0);
  });

  it('validates product SKU format and price', () => {
    const { errors } = validateForm(productSchema, { sku: 'bad sku!', name: 'Ok name', category: 'Cat', price: '-1', reorderThreshold: '5' });
    expect(errors.sku).toBeDefined();
    expect(errors.price).toMatch(/negative/);
  });

  it('checks password confirmation on registration', () => {
    const { errors } = validateForm(registerSchema, { name: 'Jo Doe', email: 'jo@x.io', password: 'Password1', confirmPassword: 'Password2' });
    expect(errors.confirmPassword).toMatch(/match/);
  });
});

describe('permissions & ledger display', () => {
  it('mirrors the backend permission matrix', () => {
    expect(can.transferStock('staff')).toBe(false);
    expect(can.transferStock('manager')).toBe(true);
    expect(can.deleteRecords('manager')).toBe(false);
    expect(can.manageUsers('admin')).toBe(true);
    expect(can.stockInOut('staff')).toBe(true);
  });

  it('signs movement quantities by direction', () => {
    expect(signedQty({ type: 'IN', quantity: 5 })).toBe('+5');
    expect(signedQty({ type: 'OUT', quantity: 5 })).toBe('−5');
    expect(signedQty({ type: 'ADJUSTMENT', quantity: 2, fromWarehouse: 'x' })).toBe('−2');
    expect(signedQty({ type: 'TRANSFER', quantity: 7 })).toBe('7');
  });
});
