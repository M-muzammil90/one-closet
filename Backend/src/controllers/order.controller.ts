import { Response } from 'express';
import { AuthedRequest } from '../middleware/auth.js';
import * as svc from '../services/order.service.js';
import { ok, p } from '../utils/http.js';
import { listInventoryHistory } from '../services/inventory.service.js';

export async function myOrders(req: AuthedRequest, res: Response) { return ok(res, await svc.myOrders(req.user!.id, req.query)); }
export async function myOrderById(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.myOrderById(req.user!.id, p(req.params.id)) }); }
export async function track(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.trackOrder(String(req.query.orderNumber || ''), String(req.query.phone || '')) }); }
export async function adminList(req: AuthedRequest, res: Response) { return ok(res, await svc.adminListOrders(req.query)); }
export async function adminGet(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.adminGetOrder(p(req.params.id)) }); }
export async function adminConfirmPayment(req: AuthedRequest, res: Response) {
  return ok(res, { item: await svc.adminConfirmPaymentReceived(p(req.params.id)) });
}
export async function adminUpdateStatus(req: AuthedRequest, res: Response) {
  return ok(res, {
    item: await svc.adminUpdateOrderStatus(p(req.params.id), req.body.status, {
      note: req.body.note,
      courierName: req.body.courierName,
      trackingNumber: req.body.trackingNumber,
      adminUserId: req.user?.id,
    }),
  });
}
export async function adminDashboard(req: AuthedRequest, res: Response) { return ok(res, await svc.adminDashboard()); }
export async function adminCustomers(req: AuthedRequest, res: Response) { return ok(res, await svc.adminCustomers(req.query)); }
export async function adminCustomerDetail(req: AuthedRequest, res: Response) { return ok(res, await svc.adminCustomerDetail(p(req.params.id))); }
export async function adminUpdateCustomer(req: AuthedRequest, res: Response) { return ok(res, { item: await svc.adminUpdateCustomer(p(req.params.id), req.body, req.user!.id) }); }
export async function adminDeleteCustomer(req: AuthedRequest, res: Response) { return ok(res, await svc.adminDeleteCustomer(p(req.params.id), req.user!.id)); }
export async function adminDeleteOrder(req: AuthedRequest, res: Response) { return ok(res, await svc.adminDeleteOrder(p(req.params.id))); }
export async function adminInventory(req: AuthedRequest, res: Response) { return ok(res, { items: await svc.adminInventory() }); }
export async function adminInventoryHistory(req: AuthedRequest, res: Response) { return ok(res, await listInventoryHistory(req.query)); }
