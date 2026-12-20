import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface IntegrationStatusItem {
  provider: 'MERCADO_PAGO' | 'MELHOR_ENVIO';
  connected: boolean;
  connectedAt?: string;
}

interface TenantPublicInfo {
  id: string;
  name: string;
  slug: string;
}

@Component({
  selector: 'app-integrations-panel',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main style="max-width: 860px; margin: 0 auto; padding: 32px 16px 64px;">
      <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
        <a routerLink="/" style="text-decoration: none; color: var(--text-muted); font-size: 14px;">← Voltar para Meus sites</a>
        <span class="badge-pink">Integrações 1-clique</span>
      </header>

      <section class="glass-card" style="padding: 32px; margin-bottom: 24px;">
        <h1 style="font-size: 26px; margin-bottom: 6px;">Conectar pagamentos e fretes</h1>
        <p style="color: var(--text-muted); font-size: 14px;">
          Loja: <strong>{{ tenant()?.name || slug() }}</strong>. Autorize sua conta com 1 clique via OAuth oficial.
        </p>

        @if (feedback()) {
          <div style="margin-top: 16px; background: #DCFCE7; color: #166534; padding: 12px 16px; border-radius: 12px; font-size: 14px;">
            {{ feedback() }}
          </div>
        }
        @if (errorMessage()) {
          <div style="margin-top: 16px; background: #FEE2E2; color: #991B1B; padding: 12px 16px; border-radius: 12px; font-size: 14px;">
            {{ errorMessage() }}
          </div>
        }
      </section>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
        <article class="glass-card" style="padding: 24px; display: flex; flex-direction: column; gap: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <h2 style="font-size: 18px;">Mercado Pago</h2>
            <span class="badge-pink">{{ isConnected('MERCADO_PAGO') ? 'Conectado' : 'Não conectado' }}</span>
          </div>
          <p style="color: var(--text-muted); font-size: 14px;">
            Receba pagamentos via Pix e Cartão de Crédito diretamente na sua conta Mercado Pago.
          </p>
          <div style="display: flex; gap: 10px; margin-top: auto;">
            @if (!isConnected('MERCADO_PAGO')) {
              <button (click)="connect('mercadopago')" class="btn-primary" style="flex: 1;">
                Conectar Mercado Pago
              </button>
            } @else {
              <button (click)="disconnect('mercadopago')" class="btn-outline" style="flex: 1;">
                Desconectar
              </button>
            }
          </div>
        </article>

        <article class="glass-card" style="padding: 24px; display: flex; flex-direction: column; gap: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <h2 style="font-size: 18px;">Melhor Envio</h2>
            <span class="badge-pink">{{ isConnected('MELHOR_ENVIO') ? 'Conectado' : 'Não conectado' }}</span>
          </div>
          <p style="color: var(--text-muted); font-size: 14px;">
            Cálculo de frete automático e geração de etiquetas para envios nacionais.
          </p>
          <div style="display: flex; gap: 10px; margin-top: auto;">
            @if (!isConnected('MELHOR_ENVIO')) {
              <button (click)="connect('melhorenvio')" class="btn-primary" style="flex: 1;">
                Conectar Melhor Envio
              </button>
            } @else {
              <button (click)="disconnect('melhorenvio')" class="btn-outline" style="flex: 1;">
                Desconectar
              </button>
            }
          </div>
        </article>
      </div>
    </main>
  `
})
export class IntegrationsPanelComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);

  readonly slug = signal('');
  readonly tenant = signal<TenantPublicInfo | null>(null);
  readonly statuses = signal<IntegrationStatusItem[]>([]);
  readonly feedback = signal('');
  readonly errorMessage = signal('');

  async ngOnInit() {
    this.slug.set(this.route.snapshot.paramMap.get('slug') ?? '');

    const connectedParam = this.route.snapshot.queryParamMap.get('connected');
    if (connectedParam === 'mercadopago') {
      this.feedback.set('Mercado Pago conectado com sucesso!');
    } else if (connectedParam === 'melhorenvio') {
      this.feedback.set('Melhor Envio conectado com sucesso!');
    }

    const errParam = this.route.snapshot.queryParamMap.get('integration_error');
    if (errParam) {
      this.errorMessage.set(`Erro na autorização: ${errParam}`);
    }

    await this.loadTenantAndStatus();
  }

  private async loadTenantAndStatus() {
    try {
      const store = await firstValueFrom(
        this.http.get<TenantPublicInfo>(`${environment.identityApiUrl}/api/tenants/public/${this.slug()}`)
      );
      this.tenant.set(store);

      const list = await firstValueFrom(
        this.http.get<IntegrationStatusItem[]>(`${environment.commerceApiUrl}/api/integrations/${store.id}/status`)
      );
      this.statuses.set(list);
    } catch {
      this.errorMessage.set('Não foi possível carregar o status das integrações.');
    }
  }

  isConnected(provider: 'MERCADO_PAGO' | 'MELHOR_ENVIO'): boolean {
    return this.statuses().some(x => x.provider === provider && x.connected);
  }

  async connect(provider: 'mercadopago' | 'melhorenvio') {
    const store = this.tenant();
    if (!store) return;

    this.errorMessage.set('');
    try {
      const returnUrl = `${window.location.origin}/painel/${store.slug}/integracoes`;
      const res = await firstValueFrom(
        this.http.get<{ authorizeUrl: string }>(
          `${environment.commerceApiUrl}/api/integrations/${provider}/authorize`,
          { params: { tenantId: store.id, returnUrl } }
        )
      );
      window.location.href = res.authorizeUrl;
    } catch {
      this.errorMessage.set('Não foi possível iniciar a autorização OAuth.');
    }
  }

  async disconnect(provider: 'mercadopago' | 'melhorenvio') {
    const store = this.tenant();
    if (!store) return;

    try {
      await firstValueFrom(
        this.http.delete(`${environment.commerceApiUrl}/api/integrations/${store.id}/${provider}`)
      );
      this.feedback.set('Integração desconectada.');
      await this.loadTenantAndStatus();
    } catch {
      this.errorMessage.set('Não foi possível desconectar a integração.');
    }
  }
}
