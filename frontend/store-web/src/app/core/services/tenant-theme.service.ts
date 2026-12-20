import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface PublicTenant {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  themePreset: string;
  description?: string;
  whatsapp?: string;
}

@Injectable({ providedIn: 'root' })
export class TenantThemeService {
  private readonly http = inject(HttpClient);
  readonly activeTenant = signal<PublicTenant | null>(null);
  readonly isLoading = signal(false);

  async loadTenantBySlug(slug: string) {
    this.isLoading.set(true);
    try {
      const tenant = await firstValueFrom(
        this.http.get<PublicTenant>(`${environment.identityApiUrl}/api/tenants/public/${slug}`)
      );
      this.activeTenant.set(tenant);
      this.applyThemeVariables(tenant.primaryColor, tenant.secondaryColor);
    } catch {
      this.activeTenant.set(null);
    } finally {
      this.isLoading.set(false);
    }
  }

  private applyThemeVariables(primary: string, secondary: string) {
    document.documentElement.style.setProperty('--brand-primary', primary);
    document.documentElement.style.setProperty('--brand-secondary', secondary);
  }
}
