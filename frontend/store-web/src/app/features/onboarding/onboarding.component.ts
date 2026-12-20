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
    <main style="max-width: 680px; margin: 40px auto; padding: 24px; background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,0.06);">
      <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
        <h1>Criar minha loja</h1>
        @if (!supabase.currentUser()) {
          <button (click)="supabase.signInWithGoogle()" style="padding: 10px 16px; background: var(--brand-primary); color: #fff; border: none; border-radius: 8px; cursor: pointer;">
            Entrar com Google
          </button>
        } @else {
          <button (click)="supabase.signOut()" style="padding: 8px 12px; border: 1px solid #cbd5e1; background: transparent; border-radius: 8px; cursor: pointer;">
            Sair
          </button>
        }
      </header>

      @if (errorMessage()) {
        <div style="padding: 12px; margin-bottom: 16px; background: #fee2e2; color: #991b1b; border-radius: 8px;">
          {{ errorMessage() }}
        </div>
      }

      <form (ngSubmit)="createStore()" style="display: grid; gap: 16px;">
        <div>
          <label>Nome da loja</label>
          <input [(ngModel)]="name" name="name" required placeholder="Ex: Salão da Ana" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
        </div>

        <div>
          <label>Endereço (subdomínio)</label>
          <input [(ngModel)]="slug" name="slug" required placeholder="ex: salao-da-ana" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px;" />
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div>
            <label>Cor primária</label>
            <input type="color" [(ngModel)]="primaryColor" name="primaryColor" style="width: 100%; height: 42px;" />
          </div>
          <div>
            <label>Cor secundária</label>
            <input type="color" [(ngModel)]="secondaryColor" name="secondaryColor" style="width: 100%; height: 42px;" />
          </div>
        </div>

        <div [style.background]="primaryColor" style="color: #fff; padding: 16px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
          <strong>{{ name || 'Preview da sua loja' }}</strong>
          <span [style.background]="secondaryColor" style="padding: 6px 12px; border-radius: 6px; font-size: 13px;">Botão</span>
        </div>

        <button type="submit" [disabled]="isSaving() || !supabase.currentUser()" style="padding: 12px; background: var(--brand-primary); color: #fff; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
          {{ isSaving() ? 'Criando...' : 'Publicar loja' }}
        </button>
      </form>
    </main>
  `
})
export class OnboardingComponent {
  readonly supabase = inject(SupabaseService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  name = '';
  slug = '';
  primaryColor = '#0F172A';
  secondaryColor = '#3B82F6';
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
