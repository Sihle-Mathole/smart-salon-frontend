export interface Supplier { id: string; name: string; contactName: string; email: string | null; phone: string; active: boolean; version: number; productIds: string[] }
export type SupplierInput = Omit<Supplier, 'id' | 'version'>
export interface PurchaseLine { id: string; productId: string; name: string; sku: string; quantity: number; received: number; unitCost: number; total: number }
export interface DeliveryQuantity { orderLineId: string; quantity: number }
export interface PurchaseCreditNote { id: string; reference: string; issuedOn: string; amount: number; recordedBy: string; recordedAt: string }
export interface PurchaseReturnCredit { expectedAmount: number; notes: PurchaseCreditNote[] }
export interface PurchaseReturn { id: string; reason: string; recordedBy: string; recordedAt: string; lines: DeliveryQuantity[]; credit?: PurchaseReturnCredit | null }
export interface OutstandingCredit {
  supplierId: string; supplierName: string; orderId: string; orderReference: string; receiptId: string
  deliveryReference: string; returnId: string; returnReason: string; returnedAt: string
  expectedAmount: number; creditedAmount: number; outstandingAmount: number
}
export interface PurchaseReceipt { id: string; deliveryReference: string; notes: string; recordedBy: string; recordedAt: string; lines: DeliveryQuantity[]; returns?: PurchaseReturn[] }
export interface PurchaseOrder { id: string; reference: string; supplierId: string; supplierName: string; supplierContact: string; supplierEmail: string | null; supplierPhone: string; expectedOn: string | null; notes: string; status: string; version: number; total: number; recordedBy: string; recordedAt: string; cancelReason: string; lines: PurchaseLine[]; receipts: PurchaseReceipt[]; history: { kind: string; recordedBy: string; recordedAt: string }[] }
export interface ReturnDelivery { kind: 'return'; receiptId: string; reason: string; lines: DeliveryQuantity[] }
export interface DraftInput { supplierId: string; expectedOn: string | null; notes: string; lines: { productId: string; quantity: number; unitCost: number }[] }
export const purchasingRoot = '/api/salon/purchase-orders'
