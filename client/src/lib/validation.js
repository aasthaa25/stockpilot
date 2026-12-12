import { z } from 'zod';

// Client-side schemas give instant feedback; the API re-validates everything.

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[A-Za-z]/, 'Must contain a letter')
      .regex(/[0-9]/, 'Must contain a number'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

const int = (label, min) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, min === 0 ? `${label} cannot be negative` : `${label} must be at least ${min}`);

export const productSchema = z.object({
  sku: z.string().trim().min(2, 'SKU is required').max(40).regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
  name: z.string().trim().min(2, 'Name is required').max(120),
  category: z.string().trim().min(2, 'Category is required').max(60),
  description: z.string().trim().max(1000).optional(),
  price: z.coerce.number({ invalid_type_error: 'Price must be a number' }).min(0, 'Price cannot be negative'),
  unit: z.string().trim().max(20).optional(),
  reorderThreshold: int('Reorder threshold', 0),
});

export const warehouseSchema = z.object({
  code: z.string().trim().min(2, 'Code is required').max(12).regex(/^[A-Za-z0-9-]+$/, 'Letters, numbers and - only'),
  name: z.string().trim().min(2, 'Name is required').max(100),
  city: z.string().trim().min(2, 'City is required').max(60),
  address: z.string().trim().max(200).optional(),
  capacity: int('Capacity', 0),
  contactName: z.string().trim().max(80).optional(),
});

const required = (label) => z.string().min(1, `Select a ${label}`);

export const stockOperationSchemas = {
  in: z.object({ productId: required('product'), warehouseId: required('warehouse'), quantity: int('Quantity', 1) }),
  out: z.object({ productId: required('product'), warehouseId: required('warehouse'), quantity: int('Quantity', 1) }),
  adjust: z.object({
    productId: required('product'),
    warehouseId: required('warehouse'),
    newQuantity: int('New quantity', 0),
    reason: z.string().trim().min(3, 'A reason is required for adjustments'),
  }),
  transfer: z
    .object({
      productId: required('product'),
      fromWarehouseId: required('source warehouse'),
      toWarehouseId: required('destination warehouse'),
      quantity: int('Quantity', 1),
    })
    .refine((v) => v.fromWarehouseId !== v.toWarehouseId, {
      message: 'Destination must differ from source',
      path: ['toWarehouseId'],
    }),
};

/** Runs a schema and returns { data } or { errors: { field: message } }. */
export function validateForm(schema, values) {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: {} };
  const errors = {};
  result.error.issues.forEach((i) => {
    const key = i.path.join('.');
    if (!errors[key]) errors[key] = i.message;
  });
  return { data: null, errors };
}
