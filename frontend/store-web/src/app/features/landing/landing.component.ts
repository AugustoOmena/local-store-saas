import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SupabaseService } from '../../core/services/supabase.service';

interface MyTenantItem {
  id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  isActive: boolean;
  role: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main style="max-width: 1080px; margin: 0 auto; padding: 32px 16px 64px;">
      <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 48px;">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="width: 14px; height: 14px; border-radius: 999px; background: linear-gradient(135deg, var(--brand-primary), var(--brand-secondary)); display: inline-block; box-shadow: 0 0 16px rgba(219,39,119,0.5);"></span>
          <strong style="font-size: 18px; letter-spacing: -0.02em;">LocalStore</strong>
        </div>

        @if (!supabase.currentUser()) {
          <button (click)="supabase.signInWithGoogle()" class="btn-outline">
            Entrar com Google
          </button>
        } @else {
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-size: 13px; color: var(--text-muted);">{{ supabase.currentUser()?.email }}</span>
            <button (click)="supabase.signOut()" class="btn-outline">Sair</button>
          </div>
        }
      </header>

      @if (!supabase.isAuthReady()) {
        <p style="text-align: center; padding: 64px; color: var(--text-muted);">Verificando autenticação...</p>
      } @else if (!supabase.currentUser()) {
        <section class="glass-card" style="padding: 56px 36px; text-align: center; max-width: 780px; margin: 0 auto;">
          <span class="badge-pink">SaaS para negócios locais</span>
          <h1 style="font-size: 42px; line-height: 1.15; margin-top: 16px; letter-spacing: -0.03em;">
            Seu site pronto em minutos, com a cara da sua marca.
          </h1>
          <p style="color: var(--text-muted); font-size: 17px; margin: 18px auto 32px; max-width: 560px; line-height: 1.5;">
            Crie sua vitrine para produtos físicos, serviços ou digitais, gerencie seu catálogo e venda online em um só lugar.
          </p>

          <button (click)="supabase.signInWithGoogle()" class="btn-primary" style="font-size: 16px; padding: 14px 28px;">
            Começar agora com Google
          </button>
        </section>

        <section style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; margin-top: 32px;">
          <article class="glass-card" style="padding: 24px;">
            <span class="badge-pink">Passo 1</span>
            <h3 style="margin: 10px 0 6px;">Entre com sua conta</h3>
            <p style="color: var(--text-muted); font-size: 14px;">Login rápido e seguro usando sua conta Google.</p>
          </article>
          <article class="glass-card" style="padding: 24px;">
            <span class="badge-pink">Passo 2</span>
            <h3 style="margin: 10px 0 6px;">Responda perguntas simples</h3>
            <p style="color: var(--text-muted); font-size: 14px;">Nome, endereço e estilo do seu negócio para montar o site.</p>
          </article>
          <article class="glass-card" style="padding: 24px;">
            <span class="badge-pink">Passo 3</span>
            <h3 style="margin: 10px 0 6px;">Gerencie e publique</h3>
            <p style="color: var(--text-muted); font-size: 14px;">Cadastre produtos, serviços e acompanhe tudo pelo painel.</p>
          </article>
        </section>
      } @else {
        <section class="glass-card" style="padding: 32px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
          <div>
            <span class="badge-pink">Painel do Criador</span>
            <h1 style="font-size: 28px; margin-top: 8px;">Meus sites</h1>
            <p style="color: var(--text-muted); font-size: 14px; margin-top: 4px;">
              Gerencie suas lojas existentes ou crie um novo site em poucos passos.
            </p>
          </div>
          <a routerLink="/criar-site" class="btn-primary" style="text-decoration: none;">
            + Criar novo site
          </a>
        </section>

        @if (isLoading()) {
          <p style="text-align: center; padding: 40px; color: var(--text-muted);">Carregando seus sites...</p>
        } @else if (tenants().length) {
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 20px;">
            @for (store of tenants(); track store.id) {
              <article class="glass-card" style="padding: 24px; display: flex; flex-direction: column; gap: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <span class="badge-pink">{{ store.role }}</span>
                  <span [style.background]="store.primaryColor" style="width: 18px; height: 18px; border-radius: 999px; display: inline-block; border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.12);"></span>
                </div>
                <div>
                  <h3 style="font-size: 20px;">{{ store.name }}</h3>
                  <p style="color: var(--text-muted); font-size: 13px; margin-top: 2px;">/loja/{{ store.slug }}</p>
                </div>
                <div style="display: flex; gap: 10px; margin-top: auto;">
                  <a [routerLink]="['/loja', store.slug]" class="btn-outline" style="text-decoration: none; font-size: 13px; flex: 1; text-align: center;">
                    Ver vitrine
                  </a>
                  <a [routerLink]="['/painel', store.slug, 'catalogo']" class="btn-primary" style="text-decoration: none; font-size: 13px; flex: 1; text-align: center;">
                    Gerenciar
                  </a>
                  <a [routerLink]="['/painel', store.slug, 'integracoes']" class="btn-outline" style="text-decoration: none; font-size: 13px; flex: 1; text-align: center;">
                    Integrações
                  </a>
                </div>
              </article>
            }
          </div>
        } @else {
          <section class="glass-card" style="padding: 48px 24px; text-align: center;">
            <h3 style="font-size: 20px; margin-bottom: 8px;">Você ainda não tem nenhum site</h3>
            <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 24px;">
              Responda algumas perguntas rápidas para publicar sua primeira loja agora mesmo.
            </p>
            <button (click)="router.navigate(['/criar-site'])" class="btn-primary">
              Criar meu primeiro site
            </button>
          </section>
        }
      }
    </main>
  `
})
export class LandingComponent implements OnInit {
  readonly supabase = inject(SupabaseService);
  private readonly http = inject(HttpClient);
  readonly router = inject(Router);

  readonly tenants = signal<MyTenantItem[]>([]);
  readonly isLoading = signal(false);
  private hasAutoRedirected = false;

  constructor() {
    effect(() => {
      const ready = this.supabase.isAuthReady();
      const token = this.supabase.accessToken();
      if (ready && token) {
        this.loadMyTenants();
      } else if (ready && !token) {
        this.tenants.set([]);
      }
    });
  }

  async ngOnInit() {
    if (this.supabase.isAuthReady() && this.supabase.accessToken()) {
      await this.loadMyTenants();
    }
  }

  private async loadMyTenants() {
    this.isLoading.set(true);
    try {
      const items = await firstValueFrom(
        this.http.get<MyTenantItem[]>(`${environment.identityApiUrl}/api/my-tenants`)
      );
      this.tenants.set(items);
      if (items.length === 0 && !this.hasAutoRedirected) {
        this.hasAutoRedirected = true;
        await this.router.navigate(['/criar-site']);
      }
    } catch {
      this.tenants.set([]);
    } finally {
      this.isLoading.set(false);
    }
  }
}
