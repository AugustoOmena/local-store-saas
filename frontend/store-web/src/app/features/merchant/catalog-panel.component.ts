import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TenantThemeService } from '../../core/services/tenant-theme.service';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
}

interface ProductItem {
  id: string;
  name: string;
  slug: string;
  productType: 'PHYSICAL' | 'SERVICE' | 'DIGITAL';
  variants: { id: string; sku?: string; price: number; discountPrice?: number; stockQuantity?: number }[];
}

@Component({
  selector: 'app-catalog-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main style="max-width: 1080px; margin: 32px auto; padding: 0 16px; display: grid; gap: 24px;">
      <header style="display: flex; justify-content: space-between; align-items: center;">
        <div>
          <h1>Catálogo da Loja</h1>
          @if (theme.activeTenant(); as tenant) {
            <p style="opacity: 0.75;">{{ tenant.name }} ({{ tenant.slug }})</p>
          }
        </div>
      </header>

      @if (feedback()) {
        <div [style.background]="isError() ? '#fee2e2' : '#dcfce7'" [style.color]="isError() ? '#991b1b' : '#166534'" style="padding: 12px; border-radius: 8px;">
          {{ feedback() }}
        </div>
      }

      <section style="background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
        <h2 style="margin-bottom: 12px;">Nova Categoria</h2>
        <form (ngSubmit)="createCategory()" style="display: grid; grid-template-columns: 1fr 1fr auto; gap: 12px;">
          <input [(ngModel)]="catName" name="catName" required placeholder="Nome (ex: Unhas em Gel)" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
          <input [(ngModel)]="catSlug" name="catSlug" required placeholder="Slug (ex: unhas-em-gel)" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
          <button type="submit" style="padding: 10px 16px; background: var(--brand-primary); color: #fff; border: none; border-radius: 8px; cursor: pointer;">
            Adicionar
          </button>
        </form>
      </section>

      <section style="background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
        <h2 style="margin-bottom: 12px;">Novo Produto ou Serviço</h2>
        <form (ngSubmit)="createProduct()" style="display: grid; gap: 12px;">
          <div style="display: grid; grid-template-columns: 1fr 1fr 180px; gap: 12px;">
            <input [(ngModel)]="prodName" name="prodName" required placeholder="Nome" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
            <input [(ngModel)]="prodSlug" name="prodSlug" required placeholder="Slug" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
            <select [(ngModel)]="prodType" name="prodType" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;">
              <option value="PHYSICAL">Físico</option>
              <option value="SERVICE">Serviço</option>
              <option value="DIGITAL">Digital</option>
            </select>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <select [(ngModel)]="prodCategoryId" name="prodCategoryId" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;">
              <option value="">Sem categoria</option>
              @for (cat of categories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>

            @if (prodType === 'SERVICE') {
              <input type="number" [(ngModel)]="serviceDurationMinutes" name="serviceDurationMinutes" required placeholder="Duração (minutos)" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
            }
            @if (prodType === 'DIGITAL') {
              <input [(ngModel)]="digitalAccessUrl" name="digitalAccessUrl" required placeholder="URL de acesso digital" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
            }
          </div>

          <textarea [(ngModel)]="prodDescription" name="prodDescription" rows="2" placeholder="Descrição" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;"></textarea>

          <button type="submit" style="justify-self: start; padding: 10px 18px; background: var(--brand-primary); color: #fff; border: none; border-radius: 8px; cursor: pointer;">
            Salvar Produto
          </button>
        </form>
      </section>

      <section style="background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
        <h2 style="margin-bottom: 12px;">Produtos Cadastrados</h2>
        @for (item of products(); track item.id) {
          <article style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <strong>{{ item.name }}</strong>
                <span style="margin-left: 8px; font-size: 12px; color: var(--brand-secondary); font-weight: 700;">{{ item.productType }}</span>
              </div>
              <small>{{ item.variants.length }} variante(s)</small>
            </div>

            <form (ngSubmit)="addVariant(item.id)" style="display: grid; grid-template-columns: 120px 120px 120px 1fr auto; gap: 8px; margin-top: 12px;">
              <input type="number" step="0.01" [(ngModel)]="variantPrice" [name]="'price-' + item.id" required placeholder="Preço" style="padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px;" />
              <input type="number" step="0.01" [(ngModel)]="variantDiscount" [name]="'disc-' + item.id" placeholder="Desconto" style="padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px;" />
              <input type="number" [(ngModel)]="variantStock" [name]="'stock-' + item.id" placeholder="Estoque" style="padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px;" />
              <input [(ngModel)]="variantSku" [name]="'sku-' + item.id" placeholder="SKU (opcional)" style="padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px;" />
              <button type="submit" style="padding: 8px 12px; background: var(--brand-secondary); color: #fff; border: none; border-radius: 6px; cursor: pointer;">
                + Variante
              </button>
            </form>
          </article>
        } @empty {
          <p>Nenhum produto cadastrado ainda.</p>
        }
      </section>
    </main>
  `
})
export class CatalogPanelComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  readonly theme = inject(TenantThemeService);

  readonly categories = signal<CategoryItem[]>([]);
  readonly products = signal<ProductItem[]>([]);
  readonly feedback = signal<string | null>(null);
  readonly isError = signal(false);

  catName = '';
  catSlug = '';

  prodName = '';
  prodSlug = '';
  prodType: 'PHYSICAL' | 'SERVICE' | 'DIGITAL' = 'PHYSICAL';
  prodCategoryId = '';
  prodDescription = '';
  serviceDurationMinutes: number | null = null;
  digitalAccessUrl = '';

  variantPrice: number | null = null;
  variantDiscount: number | null = null;
  variantStock: number | null = null;
  variantSku = '';

  async ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) return;

    await this.theme.loadTenantBySlug(slug);
    await this.reloadCatalog();
  }

  private async reloadCatalog() {
    const tenant = this.theme.activeTenant();
    if (!tenant) return;

    const [cats, prods] = await Promise.all([
      firstValueFrom(this.http.get<CategoryItem[]>(`${environment.catalogApiUrl}/api/storefront/${tenant.id}/categories`)),
      firstValueFrom(this.http.get<ProductItem[]>(`${environment.catalogApiUrl}/api/storefront/${tenant.id}/products`))
    ]);
    this.categories.set(cats);
    this.products.set(prods);
  }

  private showMessage(msg: string, error = false) {
    this.isError.set(error);
    this.feedback.set(msg);
  }

  async createCategory() {
    const tenant = this.theme.activeTenant();
    if (!tenant) return;

    try {
      await firstValueFrom(this.http.post(`${environment.catalogApiUrl}/api/catalog/categories`, {
        tenantId: tenant.id,
        name: this.catName,
        slug: this.catSlug
      }));
      this.catName = '';
      this.catSlug = '';
      this.showMessage('Categoria criada com sucesso.');
      await this.reloadCatalog();
    } catch (err: any) {
      this.showMessage(err?.error?.message ?? 'Erro ao criar categoria.', true);
    }
  }

  async createProduct() {
    const tenant = this.theme.activeTenant();
    if (!tenant) return;

    try {
      await firstValueFrom(this.http.post(`${environment.catalogApiUrl}/api/catalog/products`, {
        tenantId: tenant.id,
        categoryId: this.prodCategoryId || null,
        name: this.prodName,
        slug: this.prodSlug,
        description: this.prodDescription || null,
        productType: this.prodType,
        serviceDurationMinutes: this.prodType === 'SERVICE' ? this.serviceDurationMinutes : null,
        digitalAccessUrl: this.prodType === 'DIGITAL' ? this.digitalAccessUrl : null
      }));
      this.prodName = '';
      this.prodSlug = '';
      this.prodDescription = '';
      this.serviceDurationMinutes = null;
      this.digitalAccessUrl = '';
      this.showMessage('Produto cadastrado com sucesso.');
      await this.reloadCatalog();
    } catch (err: any) {
      this.showMessage(err?.error?.message ?? 'Erro ao cadastrar produto.', true);
    }
  }

  async addVariant(productId: string) {
    const tenant = this.theme.activeTenant();
    if (!tenant || this.variantPrice === null) return;

    try {
      await firstValueFrom(this.http.post(`${environment.catalogApiUrl}/api/catalog/products/${productId}/variants`, {
        tenantId: tenant.id,
        sku: this.variantSku || null,
        price: this.variantPrice,
        discountPrice: this.variantDiscount,
        stockQuantity: this.variantStock
      }));
      this.variantPrice = null;
      this.variantDiscount = null;
      this.variantStock = null;
      this.variantSku = '';
      this.showMessage('Variante adicionada com sucesso.');
      await this.reloadCatalog();
    } catch (err: any) {
      this.showMessage(err?.error?.message ?? 'Erro ao adicionar variante.', true);
    }
  }
}
