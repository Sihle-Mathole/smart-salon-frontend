export interface Product { id: string; name: string; sku: string; price: number; cost: number | null; stock: number; lowStockThreshold: number; lowStock: boolean; active: boolean; version: number }
export interface ServiceProductQuantity { productId: string; quantity: number }
export interface ServiceProduct extends ServiceProductQuantity { name: string; sku: string; stock: number; active: boolean }
export interface RetailSale { id: string; status: string; total: number; lines: { name: string; sku: string; quantity: number; unitPrice: number; total: number }[]; recordedBy: string; recordedAt: string; returnedBy: string | null; returnReason: string | null }
