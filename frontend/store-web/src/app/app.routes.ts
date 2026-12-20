import { Routes } from '@angular/router';
import { OnboardingComponent } from './features/onboarding/onboarding.component';
import { StorefrontComponent } from './features/storefront/storefront.component';
import { CatalogPanelComponent } from './features/merchant/catalog-panel.component';

export const routes: Routes = [
  { path: '', component: OnboardingComponent },
  { path: 'loja/:slug', component: StorefrontComponent },
  { path: 'painel/:slug/catalogo', component: CatalogPanelComponent },
  { path: '**', redirectTo: '' }
];
