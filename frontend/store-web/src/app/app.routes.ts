import { Routes } from '@angular/router';
import { LandingComponent } from './features/landing/landing.component';
import { OnboardingComponent } from './features/onboarding/onboarding.component';
import { StorefrontComponent } from './features/storefront/storefront.component';
import { CatalogPanelComponent } from './features/merchant/catalog-panel.component';

import { IntegrationsPanelComponent } from './features/panel/integrations-panel.component';

export const routes: Routes = [
  { path: 'painel/:slug/integracoes', component: IntegrationsPanelComponent },
  { path: '', component: LandingComponent },
  { path: 'criar-site', component: OnboardingComponent },
  { path: 'loja/:slug', component: StorefrontComponent },
  { path: 'painel/:slug/catalogo', component: CatalogPanelComponent },
  { path: '**', redirectTo: '' }
];
