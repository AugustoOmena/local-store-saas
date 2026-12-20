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
      <p style="text-align: center; padding: 64px; color: var(--text-muted);">Carregando loja...</p>
    } @else if (theme.activeTenant(); as tenant) {
      <header style="padding: 24px 16px;">
        <div class="glass-card" style="max-width: 1080px; margin: 0 auto; padding: 24px 28px; display: flex; align-items: center; gap: 18px;">
          @if (tenant.logoUrl) {
            <img [src]="tenant.logoUrl" [alt]="tenant.name" style="width: 56px; height: 56px; border-radius: 14px; object-fit: cover; box-shadow: 0 6px 18px rgba(219,39,119,0.18);" />
          }
          <div>
            <span class="badge-pink">Vitrine Oficial</span>
            <h1 style="margin-top: 6px; font-size: 26px;">{{ tenant.name }}</h1>
            @if (tenant.description) {
              <p style="color: var(--text-muted); margin-top: 2px;">{{ tenant.description }}</p>
            }
          </div>
        </div>
      </header>

      <main style="max-width: 1080px; margin: 16px auto 48px; padding: 0 16px;">
        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 22px;">
          @for (item of products(); track item.id) {
            <article class="glass-card" style="padding: 20px; display: flex; flex-direction: column; gap: 10px;">
              <span class="badge-pink" style="align-self: flex-start;">{{ item.productType }}</span>
              <h3 style="font-size: 18px;">{{ item.name }}</h3>
              @if (item.description) {
                <p style="color: var(--text-muted); font-size: 14px;">{{ item.description }}</p>
              }
              @if (item.variants.length) {
                <p style="margin-top: auto; font-size: 20px; font-weight: 700; color: var(--brand-primary);">
                  R$ {{ (item.variants[0].discountPrice ?? item.variants[0].price).toFixed(2) }}
                </p>
              }
            </article>
          } @empty {
            <div class="glass-card" style="padding: 36px; text-align: center; grid-column: 1 / -1;">
              <p style="color: var(--text-muted);">Nenhum produto ou serviço cadastrado ainda.</p>
            </div>
          }
        </div>
      </main>
    } @else {
      <p style="text-align: center; padding: 64px; color: var(--text-muted);">Loja não encontrada.</p>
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
