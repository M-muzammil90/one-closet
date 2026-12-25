import { Router } from 'express';
import * as order from '../controllers/order.controller.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminUpdateOrderStatusSchema, orderIdParamSchema } from '../validators/common.validators.js';
import { z } from 'zod';

const r = Router();
r.use(requireAuth, requireAdmin);

const customerIdSchema = z.object({ params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }).strict(), query: z.object({}).optional(), body: z.any().optional() });
const customerUpdateSchema = z.object({ params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }).strict(), body: z.object({ accountStatus: z.enum(['pending','active','suspended']).optional(), notes: z.string().max(2000).optional(), role: z.enum(['customer','admin']).optional() }).strict().refine(v=>Object.keys(v).length>0,{message:'At least one field is required'}), query: z.object({}).optional() });
const listSchema = z.object({ params: z.object({}).optional(), body: z.any().optional(), query: z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(200).optional(), status: z.string().max(60).optional(), q: z.string().trim().max(120).optional() }).strict() });
const inventoryHistorySchema = z.object({ params: z.object({}).optional(), body: z.any().optional(), query: z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(200).optional(), productId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(), variantId: z.string().max(120).optional(), adjustmentType: z.enum(['stock_add','stock_reduce','manual_adjustment','order_deduction','cancellation_restoration','migration']).optional(), orderId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(), adminUserId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional() }).strict() });
const confirmPaymentSchema = z.object({
  params: z.object({ id: z.string().regex(/^[a-fA-F0-9]{24}$/) }).strict(),
  body: z.object({ confirmReceived: z.literal(true) }).strict(),
  query: z.object({}).optional(),
});

r.get('/dashboard', order.adminDashboard);
r.get('/customers', validate(listSchema), order.adminCustomers);
r.get('/customers/:id', validate(customerIdSchema), order.adminCustomerDetail);
r.patch('/customers/:id', validate(customerUpdateSchema), order.adminUpdateCustomer);
r.delete('/customers/:id', validate(customerIdSchema), order.adminDeleteCustomer);
r.get('/inventory', order.adminInventory);
r.get('/inventory/history', validate(inventoryHistorySchema), order.adminInventoryHistory);
r.get('/orders', validate(listSchema), order.adminList);
r.get('/orders/:id', validate(orderIdParamSchema), order.adminGet);
r.patch('/orders/:id/payment', validate(confirmPaymentSchema), order.adminConfirmPayment);
r.patch('/orders/:id/status', validate(adminUpdateOrderStatusSchema), order.adminUpdateStatus);
r.delete('/orders/:id', validate(orderIdParamSchema), order.adminDeleteOrder);
export default r;
