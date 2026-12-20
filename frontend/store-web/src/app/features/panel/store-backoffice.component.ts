import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ProductVariantDraft,
  StoreProduct,
  StoreStateService
} from '../../core/services/store-state.service';

interface TenantPublicInfo {
  id: string;
  name: string;
  slug: string;
  primaryColor?: string;
  secondaryColor?: string;
}

interface PresetCategory {
  id: string;
  name: string;
  group: string;
}

interface CustomerSummary {
  key: string;
  name: string;
  email: string;
  phone: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string;
}

@Component({
  selector: 'app-store-backoffice',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main style="max-width: 1120px; margin: 0 auto; padding: 28px 16px 64px;">
      <header style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 24px;">
        <div>
          <a routerLink="/" style="text-decoration: none; color: var(--text-muted); font-size: 13px;">← Voltar para Meus sites</a>
          <h1 style="font-size: 26px; margin: 4px 0 0;">{{ tenant()?.name || slug() }}</h1>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <a [routerLink]="['/painel', slug(), 'integracoes']" class="btn-outline" style="text-decoration: none; font-size: 13px;">
            Integrações (MP / ME)
          </a>
          <a [routerLink]="['/loja', slug()]" class="btn-primary" style="text-decoration: none; font-size: 13px;">
            Ver vitrine
          </a>
        </div>
      </header>

      <nav style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 24px;">
        <button
          type="button"
          (click)="activeTab.set('metrics')"
          [class]="activeTab() === 'metrics' ? 'btn-primary' : 'btn-outline'"
          style="font-size: 13px; padding: 10px 18px;"
        >
          Métricas
        </button>
        <button
          type="button"
          (click)="activeTab.set('products')"
          [class]="activeTab() === 'products' ? 'btn-primary' : 'btn-outline'"
          style="font-size: 13px; padding: 10px 18px;"
        >
          Produtos ({{ products().length }})
        </button>
        <button
          type="button"
          (click)="activeTab.set('customers')"
          [class]="activeTab() === 'customers' ? 'btn-primary' : 'btn-outline'"
          style="font-size: 13px; padding: 10px 18px;"
        >
          Clientes ({{ customers().length }})
        </button>
      </nav>

      @if (activeTab() === 'metrics') {
        <section style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 24px;">
          <article class="glass-card" style="padding: 22px;">
            <span style="font-size: 13px; color: var(--text-muted);">Vendas (30 dias)</span>
            <p style="font-size: 28px; font-weight: 700; margin: 8px 0 4px;">R$ {{ totalSales().toFixed(2) }}</p>
            <span class="badge-pink">{{ orders().length > 0 ? 'Vendas registradas' : 'Aguardando 1ª venda' }}</span>
          </article>

          <article class="glass-card" style="padding: 22px;">
            <span style="font-size: 13px; color: var(--text-muted);">Pedidos / Agendamentos</span>
            <p style="font-size: 28px; font-weight: 700; margin: 8px 0 4px;">{{ orders().length }}</p>
            <span style="font-size: 12px; color: var(--text-muted);">Atualização em tempo real</span>
          </article>

          <article class="glass-card" style="padding: 22px;">
            <span style="font-size: 13px; color: var(--text-muted);">Ticket médio</span>
            <p style="font-size: 28px; font-weight: 700; margin: 8px 0 4px;">R$ {{ averageTicket().toFixed(2) }}</p>
            <span style="font-size: 12px; color: var(--text-muted);">/loja/{{ slug() }}</span>
          </article>

          <article class="glass-card" style="padding: 22px;">
            <span style="font-size: 13px; color: var(--text-muted);">Produtos ativos</span>
            <p style="font-size: 28px; font-weight: 700; margin: 8px 0 4px;">{{ activeProductsCount() }}</p>
            <span style="font-size: 12px; color: var(--text-muted);">de {{ products().length }} cadastrados</span>
          </article>
        </section>

        <section class="glass-card" style="padding: 28px;">
          <h2 style="font-size: 18px; margin-bottom: 12px;">Últimos pedidos</h2>
          @if (orders().length === 0) {
            <p style="color: var(--text-muted); font-size: 14px; margin: 0;">
              Assim que um cliente finalizar o carrinho em <strong>/loja/{{ slug() }}</strong>, os pedidos e o faturamento aparecerão aqui automaticamente.
            </p>
          } @else {
            <div style="display: grid; gap: 10px;">
              @for (o of orders(); track o.id) {
                <article style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 14px; border: 1px solid #F1F5F9; border-radius: 12px;">
                  <div>
                    <strong>#{{ o.id.slice(0, 8).toUpperCase() }} · {{ o.customerName }}</strong>
                    <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                      {{ o.items.length }} item(ns) · {{ o.deliveryMethod }} · {{ o.paymentMethod }}
                    </div>
                    @if (o.deliveryMethod === 'PICKUP' && o.pickupAddress) {
                      <div style="font-size: 12px; color: #166534; margin-top: 2px;">
                        Retirada: {{ o.pickupAddress }}
                      </div>
                    }
                  </div>
                  <div style="text-align: right;">
                    <strong>R$ {{ o.total.toFixed(2) }}</strong>
                    <div style="display: flex; gap: 6px; align-items: center; justify-content: flex-end; margin-top: 4px;">
                      <span class="badge-pink" style="font-size: 11px;">{{ o.status }}</span>
                      @if (o.status === 'PENDING') {
                        <button type="button" (click)="changeOrderStatus(o.id, 'PAID')" class="btn-outline" style="font-size: 11px; padding: 3px 8px;">
                          Marcar pago
                        </button>
                      }
                    </div>
                  </div>
                </article>
              }
            </div>
          }
        </section>
      }

      @if (activeTab() === 'products') {
        <section class="glass-card" style="padding: 28px; margin-bottom: 24px;">
          <h2 style="font-size: 20px; margin-bottom: 6px;">Cadastrar produto (fluxo único)</h2>
          <p style="color: var(--text-muted); font-size: 13px; margin-bottom: 20px;">
            Selecione um tipo pré-cadastrado pela busca, defina preço, estoque e variantes sem sair da tela.
          </p>

          @if (productFeedback()) {
            <div style="background: #DCFCE7; color: #166534; padding: 12px 16px; border-radius: 12px; font-size: 14px; margin-bottom: 16px;">
              {{ productFeedback() }}
            </div>
          }

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;">
            <div>
              <label for="prod-name" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Nome do produto ou serviço</label>
              <input
                id="prod-name"
                type="text"
                [ngModel]="productName()"
                (ngModelChange)="productName.set($event)"
                placeholder="Ex.: Biquíni Cortininha Rosa"
                style="width: 100%; padding: 11px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 14px;"
              />
            </div>

            <div>
              <label for="prod-category-search" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Tipo / Categoria (pré-cadastrado)</label>
              <input
                id="prod-category-search"
                type="search"
                [ngModel]="categoryQuery()"
                (ngModelChange)="categoryQuery.set($event)"
                placeholder="Pesquisar tipo (ex.: Biquíni, Corte, Perfume...)"
                style="width: 100%; padding: 11px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 14px;"
              />
              <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; max-height: 88px; overflow-y: auto;">
                @for (cat of filteredCategories(); track cat.id) {
                  <button
                    type="button"
                    (click)="selectCategory(cat)"
                    [style.background]="selectedCategory() === cat.name ? 'var(--pink-primary, #DB2777)' : '#FCE7F3'"
                    [style.color]="selectedCategory() === cat.name ? '#FFFFFF' : '#9D174D'"
                    style="border: none; border-radius: 999px; padding: 5px 12px; font-size: 12px; cursor: pointer;"
                  >
                    {{ cat.name }}
                  </button>
                }
              </div>
            </div>

            <div>
              <label for="prod-price" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Preço base (R$)</label>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                [ngModel]="productPrice()"
                (ngModelChange)="productPrice.set($event)"
                style="width: 100%; padding: 11px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 14px;"
              />
            </div>

            <div>
              <label for="prod-stock" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Estoque disponível</label>
              <input
                id="prod-stock"
                type="number"
                min="0"
                [ngModel]="productStock()"
                (ngModelChange)="productStock.set($event)"
                style="width: 100%; padding: 11px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 14px;"
              />
            </div>
          </div>

          <div style="margin-top: 16px;">
            <label for="prod-desc" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Descrição</label>
            <textarea
              id="prod-desc"
              rows="2"
              [ngModel]="productDescription()"
              (ngModelChange)="productDescription.set($event)"
              placeholder="Detalhes, tecido, medidas ou duração do serviço..."
              style="width: 100%; padding: 11px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 14px; resize: vertical;"
            ></textarea>
          </div>

          <div style="margin-top: 18px; padding-top: 16px; border-top: 1px solid #F1F5F9;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
              <strong style="font-size: 14px;">Variantes (opcional — tamanho, cor, modelo)</strong>
              <button type="button" (click)="addVariant()" class="btn-outline" style="font-size: 12px; padding: 6px 12px;">
                + Adicionar variante
              </button>
            </div>

            @for (variant of variants(); track $index) {
              <div style="display: grid; grid-template-columns: 1fr 120px 100px auto; gap: 8px; margin-bottom: 8px; align-items: center;">
                <input
                  type="text"
                  [(ngModel)]="variant.label"
                  placeholder="Ex.: Tamanho M - Rosa"
                  style="padding: 9px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 13px;"
                />
                <input
                  type="number"
                  [(ngModel)]="variant.price"
                  min="0"
                  step="0.01"
                  placeholder="Preço"
                  style="padding: 9px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 13px;"
                />
                <input
                  type="number"
                  [(ngModel)]="variant.stock"
                  min="0"
                  placeholder="Qtd"
                  style="padding: 9px 12px; border-radius: 10px; border: 1px solid #E2E8F0; font-size: 13px;"
                />
                <button type="button" (click)="removeVariant($index)" class="btn-outline" style="font-size: 12px; padding: 8px 10px;">
                  Remover
                </button>
              </div>
            }
          </div>

          <div style="margin-top: 20px; display: flex; justify-content: flex-end;">
            <button type="button" (click)="saveProduct()" class="btn-primary" style="font-size: 14px;">
              Salvar produto no catálogo
            </button>
          </div>
        </section>

        <section class="glass-card" style="padding: 24px;">
          <h3 style="font-size: 17px; margin-bottom: 14px;">Produtos cadastrados</h3>
          @if (products().length === 0) {
            <p style="color: var(--text-muted); font-size: 14px;">Nenhum produto cadastrado ainda nesta loja.</p>
          } @else {
            <div style="display: grid; gap: 12px;">
              @for (item of products(); track item.id) {
                <article style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px; border: 1px solid #F1F5F9; border-radius: 12px;">
                  <div>
                    <strong>{{ item.name }}</strong>
                    <span class="badge-pink" style="margin-left: 8px; font-size: 11px;">{{ item.category }}</span>
                    <div style="font-size: 13px; color: var(--text-muted); margin-top: 4px;">
                      R$ {{ item.price.toFixed(2) }} · Estoque: {{ item.stock }} · Variantes: {{ item.variants.length }}
                    </div>
                  </div>
                  <button type="button" (click)="removeProduct(item.id)" class="btn-outline" style="font-size: 12px; padding: 6px 12px;">
                    Excluir
                  </button>
                </article>
              }
            </div>
          }
        </section>
      }

      @if (activeTab() === 'customers') {
        <section class="glass-card" style="padding: 28px;">
          <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px;">
            <h2 style="font-size: 20px;">Clientes e usuários</h2>
            <input
              type="search"
              [ngModel]="customerQuery()"
              (ngModelChange)="customerQuery.set($event)"
              placeholder="Buscar cliente por nome ou e-mail..."
              style="padding: 10px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 14px; min-width: 260px;"
            />
          </div>

          @if (filteredCustomers().length === 0) {
            <p style="color: var(--text-muted); font-size: 14px;">
              Nenhum cliente encontrado ainda. Os compradores aparecerão aqui automaticamente após o primeiro pedido na vitrine.
            </p>
          } @else {
            <div style="display: grid; gap: 10px;">
              @for (c of filteredCustomers(); track c.key) {
                <article style="display: flex; justify-content: space-between; align-items: center; padding: 14px; border: 1px solid #F1F5F9; border-radius: 12px;">
                  <div>
                    <strong>{{ c.name }}</strong>
                    <div style="font-size: 13px; color: var(--text-muted);">{{ c.email }} · {{ c.phone || 'Sem telefone' }}</div>
                  </div>
                  <div style="text-align: right; font-size: 13px;">
                    <strong>R$ {{ c.totalSpent.toFixed(2) }}</strong>
                    <div style="color: var(--text-muted);">{{ c.ordersCount }} pedido(s)</div>
                  </div>
                </article>
              }
            </div>
          }
        </section>
      }
    </main>
  `
})
export class StoreBackofficeComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly state = inject(StoreStateService);

  readonly slug = signal('');
  readonly tenant = signal<TenantPublicInfo | null>(null);
  readonly activeTab = signal<'metrics' | 'products' | 'customers'>('metrics');

  readonly presetCategories: PresetCategory[] = [
    { id: 'moda-praia', name: 'Moda Praia', group: 'Vestuário' },
    { id: 'biquini', name: 'Biquíni', group: 'Vestuário' },
    { id: 'vestido', name: 'Vestido', group: 'Vestuário' },
    { id: 'camiseta', name: 'Camiseta', group: 'Vestuário' },
    { id: 'calca', name: 'Calça / Short', group: 'Vestuário' },
    { id: 'calcado', name: 'Calçado', group: 'Vestuário' },
    { id: 'acessorio', name: 'Acessório', group: 'Moda' },
    { id: 'perfume', name: 'Perfumaria', group: 'Beleza' },
    { id: 'corte', name: 'Corte / Cabelo', group: 'Serviços' },
    { id: 'manicure', name: 'Manicure / Pedicure', group: 'Serviços' },
    { id: 'estetica', name: 'Estética / Spa', group: 'Serviços' },
    { id: 'eletronico', name: 'Eletrônicos', group: 'Geral' },
    { id: 'casa', name: 'Casa & Decoração', group: 'Geral' },
    { id: 'digital', name: 'Produto Digital / Curso', group: 'Digital' }
  ];

  readonly categoryQuery = signal('');
  readonly selectedCategory = signal('Moda Praia');
  readonly filteredCategories = computed(() => {
    const q = this.categoryQuery().trim().toLowerCase();
    if (!q) return this.presetCategories;
    return this.presetCategories.filter(
      c => c.name.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    );
  });

  readonly productName = signal('');
  readonly productPrice = signal(0);
  readonly productStock = signal(1);
  readonly productDescription = signal('');
  readonly variants = signal<ProductVariantDraft[]>([]);
  readonly productFeedback = signal('');

  readonly products = computed<StoreProduct[]>(() => this.state.getProducts(this.slug()));
  readonly activeProductsCount = computed(() => this.products().filter(p => p.active).length);

  readonly apiOrders = signal<any[]>([]);
  readonly orders = computed(() => {
    const local = this.state.getOrders(this.slug());
    const map = new Map<string, any>();
    for (const o of [...this.apiOrders(), ...local]) {
      if (o?.id) map.set(o.id, o);
    }
    return Array.from(map.values()).sort((a, b) =>
      String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? ''))
    );
  });
  readonly totalSales = computed(() => this.orders().reduce((sum, o) => sum + o.total, 0));
  readonly averageTicket = computed(() =>
    this.orders().length > 0 ? this.totalSales() / this.orders().length : 0
  );

  readonly customerQuery = signal('');
  readonly customers = computed<CustomerSummary[]>(() => {
    const grouped = new Map<string, CustomerSummary>();
    for (const order of this.orders()) {
      const key = (order.customerEmail || order.customerName).toLowerCase();
      const existing = grouped.get(key);
      if (existing) {
        existing.ordersCount += 1;
        existing.totalSpent += order.total;
        if (order.createdAt > existing.lastOrderAt) existing.lastOrderAt = order.createdAt;
      } else {
        grouped.set(key, {
          key,
          name: order.customerName,
          email: order.customerEmail,
          phone: order.customerPhone,
          ordersCount: 1,
          totalSpent: order.total,
          lastOrderAt: order.createdAt
        });
      }
    }
    return Array.from(grouped.values());
  });

  readonly filteredCustomers = computed(() => {
    const q = this.customerQuery().trim().toLowerCase();
    if (!q) return this.customers();
    return this.customers().filter(
      c => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
    );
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

    try {
      const remoteOrders = await firstValueFrom(
        this.http.get<any[]>(`${environment.commerceApiUrl}/api/checkout/orders/${this.slug()}`)
      );
      if (Array.isArray(remoteOrders)) {
        this.apiOrders.set(remoteOrders);
      }
    } catch {
      this.apiOrders.set([]);
    }
  }

  selectCategory(cat: PresetCategory) {
    this.selectedCategory.set(cat.name);
    this.categoryQuery.set(cat.name);
  }

  addVariant() {
    this.variants.update(list => [...list, { label: '', price: this.productPrice(), stock: 1 }]);
  }

  removeVariant(index: number) {
    this.variants.update(list => list.filter((_, i) => i !== index));
  }

  saveProduct() {
    const name = this.productName().trim();
    if (!name) return;

    const newItem: StoreProduct = {
      id: crypto.randomUUID(),
      tenantSlug: this.slug(),
      name,
      category: this.selectedCategory() || 'Geral',
      price: Number(this.productPrice()) || 0,
      stock: Number(this.productStock()) || 0,
      active: true,
      description: this.productDescription().trim(),
      variants: this.variants().filter(v => v.label.trim().length > 0)
    };

    this.state.addProduct(newItem);
    this.productName.set('');
    this.productPrice.set(0);
    this.productStock.set(1);
    this.productDescription.set('');
    this.variants.set([]);
    this.productFeedback.set(`Produto "${newItem.name}" adicionado e já visível na vitrine!`);
  }

  async changeOrderStatus(orderId: string, status: 'PENDING' | 'PAID' | 'READY_FOR_PICKUP') {
    this.state.updateOrderStatus(orderId, status);
    try {
      await firstValueFrom(
        this.http.patch(
          `${environment.commerceApiUrl}/api/checkout/orders/${this.slug()}/${orderId}/status`,
          { status }
        )
      );
      this.apiOrders.update(list =>
        list.map(o => (o.id === orderId ? { ...o, status } : o))
      );
    } catch {
      return;
    }
  }

  removeProduct(id: string) {
    this.state.removeProduct(id);
  }
}
