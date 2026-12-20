import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SupabaseService } from '../../core/services/supabase.service';

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main style="max-width: 700px; margin: 48px auto; padding: 0 16px;">
      <section class="glass-card" style="padding: 36px;">
        <header style="display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 28px;">
          <div>
            <span class="badge-pink">SaaS Local</span>
            <h1 style="margin-top: 8px; font-size: 28px; font-weight: 700;">Criar minha loja</h1>
            <p style="color: var(--text-muted); margin-top: 4px; font-size: 14px;">
              Monte sua vitrine moderna com identidade própria em minutos.
            </p>
          </div>
          @if (!supabase.currentUser()) {
            <button (click)="supabase.signInWithGoogle()" class="btn-primary">
              Entrar com Google
            </button>
          } @else {
            <button (click)="supabase.signOut()" class="btn-outline">
              Sair
            </button>
          }
        </header>

        @if (errorMessage()) {
          <div style="padding: 12px 16px; margin-bottom: 18px; background: #ffe4e6; color: #9f1239; border: 1px solid #fecdd3; border-radius: 12px; font-size: 14px;">
            {{ errorMessage() }}
          </div>
        }

        <form (ngSubmit)="createStore()" style="display: grid; gap: 18px;">
          <div>
            <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Nome da loja</label>
            <input class="modern-input" [(ngModel)]="name" name="name" required placeholder="Ex: Studio Rosa" />
          </div>

          <div>
            <label style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Endereço (subdomínio)</label>
            <input class="modern-input" [(ngModel)]="slug" name="slug" required placeholder="ex: studio-rosa" />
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
            style="color: #fff; padding: 20px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 12px 28px rgba(219, 39, 119, 0.22);"
          >
            <div>
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85;">Preview ao vivo</div>
              <strong style="font-size: 18px;">{{ name || 'Sua Loja Incrível' }}</strong>
            </div>
            <span style="background: rgba(255,255,255,0.22); backdrop-filter: blur(8px); padding: 8px 14px; border-radius: 999px; font-size: 13px; font-weight: 600;">
              Ver vitrine
            </span>
          </div>

          <button type="submit" [disabled]="isSaving() || !supabase.currentUser()" class="btn-primary" style="width: 100%; padding: 14px;">
            {{ isSaving() ? 'Publicando...' : 'Publicar loja' }}
          </button>
        </form>
      </section>
    </main>
  `
})
export class OnboardingComponent {
  readonly supabase = inject(SupabaseService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  name = '';
  slug = '';
  primaryColor = '#db2777';
  secondaryColor = '#f472b6';
  readonly isSaving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  async createStore() {
    this.isSaving.set(true);
    this.errorMessage.set(null);

    try {
      const res = await firstValueFrom(
        this.http.post<{ slug: string }>(`${environment.identityApiUrl}/api/tenants`, {
          name: this.name,
          slug: this.slug,
          primaryColor: this.primaryColor,
          secondaryColor: this.secondaryColor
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
