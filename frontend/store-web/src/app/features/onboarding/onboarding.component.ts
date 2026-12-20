import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { maskCepBr, maskPhoneBr, onlyDigits } from '../../core/utils/input-masks';

interface AvailabilityResponse {
  nameAvailable: boolean;
  slugValid: boolean;
  slugAvailable: boolean;
}

interface CreatedTenantResponse {
  id: string;
  name: string;
  slug: string;
}

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main style="max-width: 680px; margin: 0 auto; padding: 32px 16px 64px;">
      <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
        <a routerLink="/" style="text-decoration: none; color: var(--text-muted); font-size: 14px;">← Voltar para Meus sites</a>
        <span class="badge-pink">Passo {{ step() }} de 4</span>
      </header>

      <section class="glass-card" style="padding: 36px;">
        @if (errorMessage()) {
          <div style="background: #FEE2E2; color: #991B1B; padding: 12px 16px; border-radius: 12px; font-size: 14px; margin-bottom: 20px;">
            {{ errorMessage() }}
          </div>
        }

        @if (step() === 1) {
          <h1 style="font-size: 26px; margin-bottom: 6px;">Qual o nome e endereço do seu site?</h1>
          <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 24px;">
            Essas informações definem a identidade inicial da sua loja.
          </p>

          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div>
              <label for="store-name" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Nome da loja</label>
              <input
                id="store-name"
                name="storeName"
                type="text"
                autocomplete="organization"
                [ngModel]="name()"
                (ngModelChange)="onNameChange($event)"
                placeholder="Ex.: Studio Rosa"
                style="width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 15px;"
              />
            </div>

            <div>
              <label for="store-slug" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Endereço (slug)</label>
              <input
                id="store-slug"
                name="storeSlug"
                type="text"
                autocomplete="off"
                [ngModel]="slug()"
                (ngModelChange)="slug.set($event)"
                placeholder="studio-rosa"
                style="width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 15px;"
              />
              <small style="color: var(--text-muted); font-size: 12px;">Seu link ficará: /loja/{{ slug() || 'sua-loja' }}</small>
            </div>

            <button (click)="validateStep1()" [disabled]="isChecking()" class="btn-primary" style="margin-top: 8px;">
              {{ isChecking() ? 'Verificando...' : 'Continuar' }}
            </button>
          </div>
        }

        @if (step() === 2) {
          <h1 style="font-size: 26px; margin-bottom: 6px;">Contato e localização</h1>
          <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 24px;">
            Ajude seus clientes a falarem com você pelo WhatsApp ou retirarem pedidos.
          </p>

          <div style="display: flex; flex-direction: column; gap: 16px;">
            <div>
              <label for="store-whatsapp" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">WhatsApp</label>
              <input
                id="store-whatsapp"
                name="whatsapp"
                type="tel"
                inputmode="numeric"
                autocomplete="tel"
                maxlength="15"
                [ngModel]="whatsapp()"
                (ngModelChange)="onWhatsappChange($event)"
                placeholder="(24) 99999-9999"
                style="width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 15px;"
              />
            </div>

            <div style="display: grid; grid-template-columns: 1fr 140px; gap: 12px;">
              <div>
                <label for="store-city" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Cidade</label>
                <input
                  id="store-city"
                  name="city"
                  type="text"
                  autocomplete="address-level2"
                  [ngModel]="city()"
                  (ngModelChange)="city.set($event)"
                  placeholder="Angra dos Reis"
                  style="width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 15px;"
                />
              </div>
              <div>
                <label for="store-cep" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">CEP</label>
                <input
                  id="store-cep"
                  name="zipCode"
                  type="text"
                  inputmode="numeric"
                  autocomplete="postal-code"
                  maxlength="9"
                  [ngModel]="zipCode()"
                  (ngModelChange)="onCepChange($event)"
                  placeholder="23900-000"
                  style="width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #E2E8F0; font-size: 15px;"
                />
              </div>
            </div>

            <div style="display: flex; gap: 12px; margin-top: 8px;">
              <button (click)="step.set(1)" class="btn-outline" style="flex: 1;">Voltar</button>
              <button (click)="step.set(3)" class="btn-primary" style="flex: 2;">Continuar</button>
            </div>
          </div>
        }

        @if (step() === 3) {
          <h1 style="font-size: 26px; margin-bottom: 6px;">Cores da sua marca</h1>
          <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 24px;">
            Escolha as cores principais que vão aparecer na sua vitrine.
          </p>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
            <div>
              <label for="primary-color" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Cor principal</label>
              <input id="primary-color" type="color" [ngModel]="primaryColor()" (ngModelChange)="primaryColor.set($event)" style="width: 100%; height: 48px; border: none; border-radius: 12px; cursor: pointer;" />
            </div>
            <div>
              <label for="secondary-color" style="display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px;">Cor secundária</label>
              <input id="secondary-color" type="color" [ngModel]="secondaryColor()" (ngModelChange)="secondaryColor.set($event)" style="width: 100%; height: 48px; border: none; border-radius: 12px; cursor: pointer;" />
            </div>
          </div>

          <div style="display: flex; gap: 12px;">
            <button (click)="step.set(2)" class="btn-outline" style="flex: 1;">Voltar</button>
            <button (click)="step.set(4)" class="btn-primary" style="flex: 2;">Continuar</button>
          </div>
        }

        @if (step() === 4) {
          <h1 style="font-size: 26px; margin-bottom: 6px;">Entregas e pagamentos</h1>
          <p style="color: var(--text-muted); font-size: 14px; margin-bottom: 24px;">
            Selecione o que deseja usar na sua loja. As integrações OAuth podem ser autorizadas com 1 clique logo após publicar.
          </p>

          <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px;">
            <label style="display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid #E2E8F0; border-radius: 12px; cursor: pointer;">
              <input type="checkbox" [ngModel]="enablePickup()" (ngModelChange)="enablePickup.set($event)" />
              <span>
                <strong>Retirada no local / WhatsApp</strong><br />
                <small style="color: var(--text-muted);">Sem custo adicional de integração.</small>
              </span>
            </label>

            <label style="display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid #E2E8F0; border-radius: 12px; cursor: pointer;">
              <input type="checkbox" [ngModel]="enableMelhorEnvio()" (ngModelChange)="enableMelhorEnvio.set($event)" />
              <span>
                <strong>Melhor Envio (Cálculo de frete e etiquetas)</strong><br />
                <small style="color: var(--text-muted);">Conectar conta via autorização 1-clique.</small>
              </span>
            </label>

            <label style="display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid #E2E8F0; border-radius: 12px; cursor: pointer;">
              <input type="checkbox" [ngModel]="enableMercadoPago()" (ngModelChange)="enableMercadoPago.set($event)" />
              <span>
                <strong>Mercado Pago (Pix e Cartão de Crédito)</strong><br />
                <small style="color: var(--text-muted);">Receba direto na sua conta via autorização 1-clique.</small>
              </span>
            </label>
          </div>

          <div style="display: flex; gap: 12px;">
            <button (click)="step.set(3)" class="btn-outline" style="flex: 1;">Voltar</button>
            <button (click)="publishSite()" [disabled]="isPublishing()" class="btn-primary" style="flex: 2;">
              {{ isPublishing() ? 'Publicando...' : 'Publicar meu site' }}
            </button>
          </div>
        }
      </section>
    </main>
  `
})
export class OnboardingComponent {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly step = signal(1);
  readonly isChecking = signal(false);
  readonly isPublishing = signal(false);
  readonly errorMessage = signal('');

  readonly name = signal('');
  readonly slug = signal('');
  readonly whatsapp = signal('');
  readonly city = signal('');
  readonly zipCode = signal('');
  readonly primaryColor = signal('#DB2777');
  readonly secondaryColor = signal('#F472B6');

  readonly enablePickup = signal(true);
  readonly enableMelhorEnvio = signal(false);
  readonly enableMercadoPago = signal(false);

  onNameChange(value: string) {
    this.name.set(value);
    const autoSlug = value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    this.slug.set(autoSlug);
  }

  onWhatsappChange(value: string) {
    this.whatsapp.set(maskPhoneBr(value));
  }

  onCepChange(value: string) {
    this.zipCode.set(maskCepBr(value));
  }

  async validateStep1() {
    this.errorMessage.set('');
    if (!this.name().trim() || !this.slug().trim()) {
      this.errorMessage.set('Preencha o nome e o endereço da loja para continuar.');
      return;
    }

    this.isChecking.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<AvailabilityResponse>(
          `${environment.identityApiUrl}/api/tenants/check-availability`,
          { params: { name: this.name().trim(), slug: this.slug().trim() } }
        )
      );

      if (!res.nameAvailable) {
        this.errorMessage.set('Já existe uma loja cadastrada com esse nome. Tente outro nome.');
        return;
      }
      if (!res.slugValid) {
        this.errorMessage.set('O endereço deve conter apenas letras minúsculas, números e hífens.');
        return;
      }
      if (!res.slugAvailable) {
        this.errorMessage.set('Esse endereço já está em uso. Escolha outro slug.');
        return;
      }

      this.step.set(2);
    } catch {
      this.errorMessage.set('Não foi possível verificar a disponibilidade agora.');
    } finally {
      this.isChecking.set(false);
    }
  }

  async publishSite() {
    this.errorMessage.set('');
    this.isPublishing.set(true);
    try {
      const created = await firstValueFrom(
        this.http.post<CreatedTenantResponse>(`${environment.identityApiUrl}/api/tenants`, {
          name: this.name().trim(),
          slug: this.slug().trim().toLowerCase(),
          primaryColor: this.primaryColor(),
          secondaryColor: this.secondaryColor(),
          themePreset: 'DEFAULT',
          whatsapp: onlyDigits(this.whatsapp()) || null,
          city: this.city().trim() || null,
          zipCode: onlyDigits(this.zipCode()) || null
        })
      );

      await this.router.navigate(['/loja', created.slug]);
    } catch (err: any) {
      this.errorMessage.set(err?.error?.message || 'Erro ao publicar sua loja. Tente novamente.');
    } finally {
      this.isPublishing.set(false);
    }
  }
}
