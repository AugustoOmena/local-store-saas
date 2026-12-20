import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SupabaseService } from '../../core/services/supabase.service';

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main style="max-width: 720px; margin: 40px auto; padding: 0 16px;">
      <div style="margin-bottom: 16px;">
        <a routerLink="/" class="btn-outline" style="text-decoration: none; display: inline-block; font-size: 13px;">
          ← Voltar para meus sites
        </a>
      </div>

      <section class="glass-card" style="padding: 36px;">
        <header style="margin-bottom: 28px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <span class="badge-pink">Passo {{ step() }} de 3</span>
            <small style="color: var(--text-muted);">Criação guiada</small>
          </div>
          <div style="height: 6px; background: rgba(244, 114, 182, 0.18); border-radius: 999px; overflow: hidden;">
            <div
              [style.width]="(step() / 3) * 100 + '%'"
              style="height: 100%; background: linear-gradient(90deg, var(--brand-primary), var(--brand-secondary)); transition: width 0.3s ease;"
            ></div>
          </div>
        </header>

        @if (errorMessage()) {
          <div style="padding: 12px 16px; margin-bottom: 18px; background: #ffe4e6; color: #9f1239; border: 1px solid #fecdd3; border-radius: 12px; font-size: 14px;">
            {{ errorMessage() }}
          </div>
        }

        @if (!supabase.currentUser()) {
          <div style="text-align: center; padding: 24px 0;">
            <h2 style="margin-bottom: 10px;">Entre com sua conta Google</h2>
            <p style="color: var(--text-muted); margin-bottom: 24px; font-size: 14px;">
              Você precisa estar conectado para criar e gerenciar seu site.
            </p>
            <button (click)="supabase.signInWithGoogle()" class="btn-primary">
              Entrar com Google
            </button>
          </div>
        } @else {
          @if (step() === 1) {
            <div style="display: grid; gap: 18px;">
              <div>
                <h1 style="font-size: 26px;">Como vai se chamar seu site?</h1>
                <p style="color: var(--text-muted); font-size: 14px; margin-top: 4px;">Conte rapidamente sobre o seu negócio.</p>
              </div>

              <div>
                <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Nome da loja ou marca</label>
                <input class="modern-input" [(ngModel)]="name" (ngModelChange)="suggestSlug($event)" name="name" placeholder="Ex: Studio Bela Rosa" />
              </div>

              <div>
                <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">O que você vai oferecer?</label>
                <select class="modern-input" [(ngModel)]="themePreset" name="themePreset">
                  <option value="DEFAULT">Produtos gerais</option>
                  <option value="APPAREL">Moda e roupas</option>
                  <option value="BEAUTY">Beleza e estética</option>
                  <option value="SERVICES">Serviços e agendamentos</option>
                  <option value="DIGITAL">Produtos digitais</option>
                </select>
              </div>

              <div>
                <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Descrição curta (opcional)</label>
                <textarea class="modern-input" [(ngModel)]="description" name="description" rows="2" placeholder="Ex: Atendimento no bairro e envio rápido."></textarea>
              </div>

              <div style="display: flex; justify-content: flex-end; margin-top: 8px;">
                <button (click)="nextStep()" [disabled]="!name.trim()" class="btn-primary">Continuar</button>
              </div>
            </div>
          }

          @if (step() === 2) {
            <div style="display: grid; gap: 18px;">
              <div>
                <h1 style="font-size: 26px;">Qual será o endereço do seu site?</h1>
                <p style="color: var(--text-muted); font-size: 14px; margin-top: 4px;">Use apenas letras minúsculas, números e hífens.</p>
              </div>

              <div>
                <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Subdomínio / Link</label>
                <input class="modern-input" [(ngModel)]="slug" name="slug" placeholder="ex: studio-bela-rosa" />
                <p style="color: var(--text-muted); font-size: 12px; margin-top: 6px;">
                  Seu link ficará: <strong>/loja/{{ slug || 'sua-loja' }}</strong>
                </p>
              </div>

              <div>
                <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">WhatsApp (opcional)</label>
                <input class="modern-input" [(ngModel)]="whatsapp" name="whatsapp" placeholder="Ex: 24999999999" />
              </div>

              <div style="display: flex; justify-content: space-between; margin-top: 8px;">
                <button (click)="prevStep()" class="btn-outline">Voltar</button>
                <button (click)="nextStep()" [disabled]="!slug.trim()" class="btn-primary">Continuar</button>
              </div>
            </div>
          }

          @if (step() === 3) {
            <div style="display: grid; gap: 18px;">
              <div>
                <h1 style="font-size: 26px;">Escolha as cores iniciais</h1>
                <p style="color: var(--text-muted); font-size: 14px; margin-top: 4px;">Depois você poderá personalizar tudo com mais detalhes.</p>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
                <div>
                  <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Cor primária</label>
                  <input class="modern-input" type="color" [(ngModel)]="primaryColor" name="primaryColor" style="height: 46px; padding: 6px;" />
                </div>
                <div>
                  <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Cor secundária</label>
                  <input class="modern-input" type="color" [(ngModel)]="secondaryColor" name="secondaryColor" style="height: 46px; padding: 6px;" />
                </div>
              </div>

              <div
                [style.background]="'linear-gradient(135deg, ' + primaryColor + ', ' + secondaryColor + ')'"
                style="color: #fff; padding: 22px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 12px 28px rgba(219, 39, 119, 0.22);"
              >
                <div>
                  <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85;">Preview ao vivo</div>
                  <strong style="font-size: 19px;">{{ name || 'Sua Loja' }}</strong>
                </div>
                <span style="background: rgba(255,255,255,0.22); backdrop-filter: blur(8px); padding: 8px 14px; border-radius: 999px; font-size: 13px; font-weight: 600;">
                  Ver vitrine
                </span>
              </div>

              <div style="display: flex; justify-content: space-between; margin-top: 8px;">
                <button (click)="prevStep()" class="btn-outline">Voltar</button>
                <button (click)="createStore()" [disabled]="isSaving()" class="btn-primary">
                  {{ isSaving() ? 'Publicando...' : 'Publicar meu site' }}
                </button>
              </div>
            </div>
          }
        }
      </section>
    </main>
  `
})
export class OnboardingComponent {
  readonly supabase = inject(SupabaseService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly step = signal(1);
  name = '';
  slug = '';
  themePreset = 'DEFAULT';
  description = '';
  whatsapp = '';
  primaryColor = '#db2777';
  secondaryColor = '#f472b6';
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  suggestSlug(value: string) {
    if (this.slug && this.step() > 1) return;
    this.slug = value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  nextStep() {
    this.errorMessage.set(null);
    if (this.step() < 3) {
      this.step.update(s => s + 1);
    }
  }

  prevStep() {
    this.errorMessage.set(null);
    if (this.step() > 1) {
      this.step.update(s => s - 1);
    }
  }

  async createStore() {
    this.isSaving.set(true);
    this.errorMessage.set(null);

    try {
      const res = await firstValueFrom(
        this.http.post<{ slug: string }>(`${environment.identityApiUrl}/api/tenants`, {
          name: this.name,
          slug: this.slug,
          primaryColor: this.primaryColor,
          secondaryColor: this.secondaryColor,
          themePreset: this.themePreset,
          description: this.description || null,
          whatsapp: this.whatsapp || null
        })
      );
      await this.router.navigate(['/loja', res.slug]);
    } catch (err: any) {
      this.errorMessage.set(err?.error?.message ?? 'Não foi possível criar a loja agora.');
    } finally {
      this.isSaving.set(false);
    }
  }
}
