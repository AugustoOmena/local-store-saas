import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { maskCepBr, maskPhoneBr } from '../../core/utils/input-masks';
import { PickupLocation, PickupMapPickerComponent } from '../../shared/components/pickup-map-picker.component';
import {
  CartItem,
  StoreOrder,
  StoreProduct,
  StoreStateService
} from '../../core/services/store-state.service';

interface TenantPublicInfo {
  id: string;
  name: string;
  slug: string;
  primaryColor?: string;
  secondaryColor?: string;
  whatsapp?: string;
}

@Component({
  selector: 'app-storefront',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PickupMapPickerComponent],
  template: `
    <main style="max-width: 1120px; margin: 0 auto; padding: 28px 16px 64px;">
      <header style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 28px;">
        <div>
          <span class="badge-pink">Vitrine oficial</span>
          <h1 style="font-size: 30px; margin: 6px 0 0;" [style.color]="tenant()?.primaryColor || '#DB2777'">
            {{ tenant()?.name || slug() }}
          </h1>
        </div>
        <div style="display: flex; gap: 10px; align-items: center;">
          <a [routerLink]="['/painel', slug(), 'catalogo']" class="btn-outline" style="text-decoration: none; font-size: 13px;">
            Painel da loja
          </a>
          <button type="button" (click)="cartOpen.set(!cartOpen())" class="btn-primary" style="font-size: 13px;">
            Carrinho ({{ cartCount() }})
          </button>
        </div>
      </header>

      @if (orderConfirmed()) {
        <section class="glass-card" style="padding: 28px; margin-bottom: 24px; border: 1px solid #BBF7D0; background: #F0FDF4;">
          <h2 style="font-size: 20px; color: #166534; margin-bottom: 6px;">Pedido registrado com sucesso!</h2>
          <p style="font-size: 14px; color: #15803D; margin: 0;">
            Código: <strong>{{ orderConfirmed()!.id.slice(0, 8).toUpperCase() }}</strong> ·
            Total: <strong>R$ {{ orderConfirmed()!.total.toFixed(2) }}</strong> ·
            Pagamento: <strong>{{ orderConfirmed()!.paymentMethod }}</strong>.
          </p>
          @if (pixQrCodeBase64()) {
            <div style="margin-top: 14px;">
              <img [src]="'data:image/png;base64,' + pixQrCodeBase64()" alt="QR Code Pix" style="width: 180px; height: 180px; border-radius: 12px; border: 1px solid #BBF7D0;" />
            </div>
          }
          @if (pixQrCode()) {
            <div style="display: flex; gap: 8px; margin-top: 10px; align-items: stretch;">
              <textarea readonly rows="2" style="flex: 1; padding: 8px; border-radius: 8px; border: 1px solid #BBF7D0; font-size: 12px;">{{ pixQrCode() }}</textarea>
              <button type="button" (click)="copyPixCode()" class="btn-outline" style="font-size: 12px; padding: 8px 14px; white-space: nowrap;">
                {{ pixCopied() ? 'Copiado!' : 'Copiar Pix' }}
              </button>
            </div>
          }
        </section>
      }

      <div style="display: grid; grid-template-columns: 1fr; gap: 24px;">
        <section>
          @if (products().length === 0) {
            <div class="glass-card" style="padding: 36px; text-align: center;">
              <h2 style="font-size: 18px; margin-bottom: 8px;">Nenhum produto publicado ainda</h2>
              <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 16px;">
                Acesse o painel da loja para cadastrar os primeiros produtos ou serviços.
              </p>
              <a [routerLink]="['/painel', slug(), 'catalogo']" class="btn-primary" style="text-decoration: none; font-size: 14px;">
                Cadastrar produtos
              </a>
            </div>
          } @else {
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px;">
              @for (product of products(); track product.id) {
                <article class="glass-card" style="padding: 20px; display: flex; flex-direction: column; gap: 10px;">
                  <div style="display: flex; justify-content: space-between; align-items: start; gap: 8px;">
                    <h2 style="font-size: 17px; margin: 0;">{{ product.name }}</h2>
                    <span class="badge-pink" style="font-size: 11px;">{{ product.category }}</span>
                  </div>
                  @if (product.description) {
                    <p style="font-size: 13px; color: var(--text-muted); margin: 0;">{{ product.description }}</p>
                  }
                  <div style="font-size: 20px; font-weight: 700; margin-top: auto;" [style.color]="tenant()?.primaryColor || '#DB2777'">
                    R$ {{ product.price.toFixed(2) }}
                  </div>
                  <small style="font-size: 12px; color: var(--text-muted);">Estoque: {{ product.stock }}</small>
                  <button type="button" (click)="addProductToCart(product)" class="btn-primary" style="font-size: 13px; margin-top: 6px;">
                    Adicionar ao carrinho
                  </button>
                </article>
              }
            </div>
          }
        </section>

        @if (cartOpen()) {
          <section class="glass-card" style="padding: 28px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
              <h2 style="font-size: 20px; margin: 0;">Carrinho e Checkout</h2>
              <button type="button" (click)="cartOpen.set(false)" class="btn-outline" style="font-size: 12px; padding: 6px 12px;">
                Fechar
              </button>
            </div>

            @if (cart().length === 0) {
              <p style="color: var(--text-muted); font-size: 14px;">Seu carrinho está vazio.</p>
            } @else {
              <div style="display: grid; gap: 10px; margin-bottom: 20px;">
                @for (item of cart(); track $index) {
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; border: 1px solid #F1F5F9; border-radius: 12px;">
                    <div>
                      <strong>{{ item.name }}</strong>
                      <div style="font-size: 12px; color: var(--text-muted);">
                        Qtd: {{ item.quantity }} · R$ {{ item.unitPrice.toFixed(2) }}
                      </div>
                    </div>
                    <button type="button" (click)="removeItem($index)" class="btn-outline" style="font-size: 12px; padding: 6px 10px;">
                      Remover
                    </button>
                  </div>
                }
              </div>

              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 18px;">
                <div>
                  <label for="checkout-name" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Seu nome</label>
                  <input id="checkout-name" type="text" [ngModel]="customerName()" (ngModelChange)="customerName.set($event)" placeholder="Maria Silva" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 14px;" />
                </div>
                <div>
                  <label for="checkout-email" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">E-mail</label>
                  <input id="checkout-email" type="email" [ngModel]="customerEmail()" (ngModelChange)="customerEmail.set($event)" placeholder="maria@email.com" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 14px;" />
                </div>
                <div>
                  <label for="checkout-phone" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">WhatsApp</label>
                  <input id="checkout-phone" type="tel" maxlength="15" [ngModel]="customerPhone()" (ngModelChange)="customerPhone.set(maskPhone($event))" placeholder="(24) 99999-9999" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 14px;" />
                </div>
              </div>

              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 20px;">
                <div>
                  <label for="delivery-method" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Entrega</label>
                  <select id="delivery-method" [ngModel]="deliveryMethod()" (ngModelChange)="deliveryMethod.set($event)" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 14px;">
                    <option value="PICKUP">Retirada no local (Grátis)</option>
                    <option value="MELHOR_ENVIO">Melhor Envio (Frete)</option>
                  </select>
                  @if (deliveryMethod() === 'PICKUP') {
                    <app-pickup-map-picker (locationSelected)="onPickupLocationSelected($event)" />
                    @if (pickupAddress()) {
                      <div style="margin-top: 6px; font-size: 12px; color: #166534;">
                        Retirada definida em: <strong>{{ pickupAddress() }}</strong>
                      </div>
                    }
                  }
                  @if (deliveryMethod() === 'MELHOR_ENVIO') {
                    <div style="display: flex; gap: 8px; margin-top: 8px;">
                      <input type="text" maxlength="9" [ngModel]="destinationCep()" (ngModelChange)="onCepChange($event)" placeholder="CEP (23900-000)" style="flex: 1; padding: 8px 10px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 13px;" />
                      <button type="button" (click)="quoteShipping()" class="btn-outline" style="font-size: 12px; padding: 8px 12px;">Calcular</button>
                    </div>
                    @if (shippingOptions().length > 0) {
                      <div style="display: grid; gap: 6px; margin-top: 8px;">
                        @for (opt of shippingOptions(); track opt.id) {
                          <label style="display: flex; justify-content: space-between; font-size: 12px; padding: 8px 10px; border: 1px solid #E2E8F0; border-radius: 8px; cursor: pointer;">
                            <span>
                              <input type="radio" name="shippingOpt" [checked]="selectedShippingPrice() === opt.price" (change)="selectedShippingPrice.set(opt.price)" />
                              {{ opt.service }} ({{ opt.deliveryDays }} dias úteis)
                            </span>
                            <strong>R$ {{ opt.price.toFixed(2) }}</strong>
                          </label>
                        }
                      </div>
                    }
                  }
                </div>
                <div>
                  <label for="payment-method" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Pagamento</label>
                  <select id="payment-method" [ngModel]="paymentMethod()" (ngModelChange)="paymentMethod.set($event)" style="width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 14px;">
                    <option value="PIX">Pix (Mercado Pago)</option>
                    <option value="CREDIT_CARD">Cartão de Crédito (Mercado Pago)</option>
                    <option value="WHATSAPP">Combinar no WhatsApp</option>
                  </select>
                </div>
              </div>

              @if (checkoutError()) {
                <div style="background: #FEE2E2; color: #991B1B; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 12px;">
                  {{ checkoutError() }}
                </div>
              }
              <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding-top: 16px; border-top: 1px solid #F1F5F9;">
                <strong style="font-size: 20px;">Total: R$ {{ cartTotal().toFixed(2) }}</strong>
                <button type="button" (click)="finalizeOrder()" class="btn-primary" style="font-size: 14px; padding: 12px 24px;">
                  Finalizar pedido
                </button>
              </div>
            }
          </section>
        }
      </div>
    </main>
  `
})
export class StorefrontComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly state = inject(StoreStateService);

  readonly slug = signal('');
  readonly tenant = signal<TenantPublicInfo | null>(null);
  readonly cartOpen = signal(false);
  readonly orderConfirmed = signal<StoreOrder | null>(null);
  readonly pixQrCode = signal<string | null>(null);
  readonly pixQrCodeBase64 = signal<string | null>(null);
  readonly pixCopied = signal(false);
  readonly destinationCep = signal('');
  readonly shippingOptions = signal<Array<{ id: string; service: string; price: number; deliveryDays: number }>>([]);
  readonly selectedShippingPrice = signal(0);
  readonly pickupAddress = signal('');
  readonly checkoutError = signal('');

  readonly customerName = signal('');
  readonly customerEmail = signal('');
  readonly customerPhone = signal('');
  readonly deliveryMethod = signal<'PICKUP' | 'MELHOR_ENVIO'>('PICKUP');
  readonly paymentMethod = signal<'PIX' | 'CREDIT_CARD' | 'WHATSAPP'>('PIX');

  readonly products = computed<StoreProduct[]>(() => this.state.getProducts(this.slug()));
  readonly cart = computed<CartItem[]>(() => this.state.getCart(this.slug()));
  readonly cartCount = computed(() => this.cart().reduce((sum, i) => sum + i.quantity, 0));
  readonly cartTotal = computed(() => {
    const subtotal = this.cart().reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    const shipping = this.deliveryMethod() === 'MELHOR_ENVIO' ? this.selectedShippingPrice() : 0;
    return subtotal + shipping;
  });

  async ngOnInit() {
    this.slug.set(this.route.snapshot.paramMap.get('slug') ?? '');
    try {
      const store = await firstValueFrom(
        this.http.get<TenantPublicInfo>(`${environment.identityApiUrl}/api/tenants/public/${this.slug()}`)
      );
      this.tenant.set(store);
    } catch {
      this.tenant.set(null);
    }
  }

  maskPhone(value: string): string {
    return maskPhoneBr(value);
  }

  onPickupLocationSelected(loc: PickupLocation) {
    this.pickupAddress.set(loc.address);
  }

  onCepChange(value: string) {
    this.destinationCep.set(maskCepBr(value));
  }

  async quoteShipping() {
    const cep = this.destinationCep().replace(/\D/g, '');
    if (cep.length !== 8) return;

    try {
      const res = await firstValueFrom(
        this.http.post<{ options: Array<{ id: string; service: string; price: number; deliveryDays: number }> }>(
          `${environment.commerceApiUrl}/api/shipping/quote`,
          { destinationCep: cep, itemsCount: this.cartCount() }
        )
      );
      this.shippingOptions.set(res.options);
      if (res.options.length > 0) this.selectedShippingPrice.set(res.options[0].price);
    } catch {
      this.shippingOptions.set([]);
    }
  }

  async copyPixCode() {
    const code = this.pixQrCode();
    if (!code) return;
    await navigator.clipboard.writeText(code);
    this.pixCopied.set(true);
    setTimeout(() => this.pixCopied.set(false), 2000);
  }

  addProductToCart(product: StoreProduct) {
    this.orderConfirmed.set(null);
    this.state.addToCart(this.slug(), {
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      quantity: 1
    });
    this.cartOpen.set(true);
  }

  removeItem(index: number) {
    this.state.removeFromCart(this.slug(), index);
  }

  async finalizeOrder() {
    if (this.cart().length === 0) return;

    this.checkoutError.set('');
    if (!this.customerName().trim()) {
      this.checkoutError.set('Informe seu nome para finalizar o pedido.');
      return;
    }
    if (!this.customerEmail().trim() || !this.customerEmail().includes('@')) {
      this.checkoutError.set('Informe um e-mail válido.');
      return;
    }
    if (this.deliveryMethod() === 'MELHOR_ENVIO' && this.destinationCep().replace(/\D/g, '').length !== 8) {
      this.checkoutError.set('Informe um CEP válido e calcule o frete.');
      return;
    }
    if (this.deliveryMethod() === 'PICKUP' && !this.pickupAddress().trim()) {
      this.checkoutError.set('Selecione o ponto de retirada no mapa.');
      return;
    }

    this.pixQrCode.set(null);
    this.pixQrCodeBase64.set(null);

    const payload = {
      tenantSlug: this.slug(),
      customerName: this.customerName().trim() || 'Cliente',
      customerEmail: this.customerEmail().trim() || 'cliente@exemplo.com',
      customerPhone: this.customerPhone().trim(),
      deliveryMethod: this.deliveryMethod(),
      pickupAddress: this.deliveryMethod() === 'PICKUP' ? this.pickupAddress() : '',
      paymentMethod: this.paymentMethod(),
      items: this.cart().map(i => ({
        productId: i.productId,
        name: i.name,
        unitPrice: i.unitPrice,
        quantity: i.quantity
      }))
    };

    let orderId: string = crypto.randomUUID();
    let status: StoreOrder['status'] = this.paymentMethod() === 'WHATSAPP' ? 'READY_FOR_PICKUP' : 'PENDING';

    try {
      const res = await firstValueFrom(
        this.http.post<{ orderId?: string; status?: string; qrCode?: string; qrCodeBase64?: string }>(
          `${environment.commerceApiUrl}/api/checkout/orders`,
          payload
        )
      );
      if (res.orderId) orderId = res.orderId;
      if (res.qrCode) this.pixQrCode.set(res.qrCode);
      if (res.qrCodeBase64) this.pixQrCodeBase64.set(res.qrCodeBase64);
      if (res.status === 'approved') status = 'PAID';
    } catch {
      // Fallback local para não travar a confirmação caso o Commerce.API esteja offline
    }

    const order: StoreOrder = {
      id: orderId,
      tenantSlug: this.slug(),
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      deliveryMethod: this.deliveryMethod(),
      pickupAddress: this.deliveryMethod() === 'PICKUP' ? this.pickupAddress() : '',
      paymentMethod: this.paymentMethod(),
      total: this.cartTotal(),
      items: [...this.cart()],
      createdAt: new Date().toISOString(),
      status
    };

    this.state.createOrder(order);
    this.orderConfirmed.set(order);
    this.cartOpen.set(false);
  }
}
