import { Injectable, signal } from '@angular/core';

export interface ProductVariantDraft {
  label: string;
  price: number;
  stock: number;
}

export interface StoreProduct {
  id: string;
  tenantSlug: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  active: boolean;
  description: string;
  variants: ProductVariantDraft[];
}

export interface CartItem {
  productId: string;
  name: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
}

export interface StoreOrder {
  id: string;
  tenantSlug: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryMethod: 'PICKUP' | 'MELHOR_ENVIO';
  pickupAddress?: string;
  paymentMethod: 'PIX' | 'CREDIT_CARD' | 'WHATSAPP';
  total: number;
  items: CartItem[];
  createdAt: string;
  status: 'PENDING' | 'PAID' | 'READY_FOR_PICKUP';
}

const PRODUCTS_KEY = 'local_store_saas_products_v1';
const ORDERS_KEY = 'local_store_saas_orders_v1';

@Injectable({ providedIn: 'root' })
export class StoreStateService {
  private readonly allProducts = signal<StoreProduct[]>(this.readJson<StoreProduct[]>(PRODUCTS_KEY, []));
  private readonly allOrders = signal<StoreOrder[]>(this.readJson<StoreOrder[]>(ORDERS_KEY, []));
  private readonly cartMap = signal<Record<string, CartItem[]>>({});

  getProducts(slug: string): StoreProduct[] {
    return this.allProducts().filter(p => p.tenantSlug === slug);
  }

  addProduct(product: StoreProduct): void {
    const next = [product, ...this.allProducts()];
    this.allProducts.set(next);
    this.writeJson(PRODUCTS_KEY, next);
  }

  removeProduct(productId: string): void {
    const next = this.allProducts().filter(p => p.id !== productId);
    this.allProducts.set(next);
    this.writeJson(PRODUCTS_KEY, next);
  }

  getCart(slug: string): CartItem[] {
    return this.cartMap()[slug] ?? [];
  }

  addToCart(slug: string, item: CartItem): void {
    const current = this.getCart(slug);
    const existingIndex = current.findIndex(
      i => i.productId === item.productId && (i.variantLabel ?? '') === (item.variantLabel ?? '')
    );

    const updated =
      existingIndex >= 0
        ? current.map((i, idx) =>
            idx === existingIndex ? { ...i, quantity: i.quantity + item.quantity } : i
          )
        : [...current, item];

    this.cartMap.update(map => ({ ...map, [slug]: updated }));
  }

  removeFromCart(slug: string, index: number): void {
    const updated = this.getCart(slug).filter((_, i) => i !== index);
    this.cartMap.update(map => ({ ...map, [slug]: updated }));
  }

  clearCart(slug: string): void {
    this.cartMap.update(map => ({ ...map, [slug]: [] }));
  }

  getOrders(slug: string): StoreOrder[] {
    return this.allOrders().filter(o => o.tenantSlug === slug);
  }

  createOrder(order: StoreOrder): void {
    const next = [order, ...this.allOrders()];
    this.allOrders.set(next);
    this.writeJson(ORDERS_KEY, next);
    this.clearCart(order.tenantSlug);
  }

  updateOrderStatus(orderId: string, status: StoreOrder['status']): void {
    const next = this.allOrders().map(o =>
      o.id === orderId ? { ...o, status } : o
    );
    this.allOrders.set(next);
    this.writeJson(ORDERS_KEY, next);
  }

  private readJson<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private writeJson<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      return;
    }
  }
}
