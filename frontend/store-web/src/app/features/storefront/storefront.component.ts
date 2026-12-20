import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { TenantThemeService } from '../../core/services/tenant-theme.service';
import { environment } from '../../../environments/environment';

interface StorefrontProduct {
  id: string;
  name: string;
  description?: string;
  productType: string;
  variants: { id: string; price: number; discountPrice?: number }[];
  images: { imageUrl: string; isPrimary: boolean }[];
}

@Component({
  selector: 'app-storefront',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (theme.isLoading()) {
      <p style="text-align: center; padding: 48px;">Carregando loja...</p>
    } @else if (theme.activeTenant(); as tenant) {
      <header style="background: var(--brand-primary); color: #fff; padding: 24px;">
        <div style="max-width: 1080px; margin: 0 auto; display: flex; align-items: center; gap: 16px;">
          @if (tenant.logoUrl) {
            <img [src]="tenant.logoUrl" [alt]="tenant.name" style="width: 48px; height: 48px; border-radius: 8px; object-fit: cover;" />
          }
          <div>
            <h1>{{ tenant.name }}</h1>
            @if (tenant.description) {
              <p style="opacity: 0.85;">{{ tenant.description }}</p>
            }
          </div>
        </div>
      </header>

      <main style="max-width: 1080px; margin: 32px auto; padding: 0 16px;">
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 20px;">
          @for (item of products(); track item.id) {
            <article style="background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
              <div style="padding: 16px;">
                <span style="font-size: 11px; text-transform: uppercase; color: var(--brand-secondary); font-weight: 700;">
                  {{ item.productType }}
                </span>
                <h3 style="margin: 6px 0;">{{ item.name }}</h3>
                @if (item.variants.length) {
                  <p style="font-weight: 700;">
                    R$ {{ (item.variants[0].discountPrice ?? item.variants[0].price).toFixed(2) }}
                  </p>
                }
              </div>
            </article>
          } @empty {
            <p>Nenhum produto ou serviço cadastrado ainda.</p>
          }
        </div>
      </main>
    } @else {
      <p style="text-align: center; padding: 48px;">Loja não encontrada.</p>
    }
  `
})
export class StorefrontComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  readonly theme = inject(TenantThemeService);
  readonly products = signal<StorefrontProduct[]>([]);

  async ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) return;

    await this.theme.loadTenantBySlug(slug);
    const tenant = this.theme.activeTenant();
    if (!tenant) return;

    try {
      const items = await firstValueFrom(
        this.http.get<StorefrontProduct[]>(`${environment.catalogApiUrl}/api/storefront/${tenant.id}/products`)
      );
      this.products.set(items);
    } catch {
      this.products.set([]);
    }
  }
}
