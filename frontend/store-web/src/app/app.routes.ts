import { Routes } from '@angular/router';
import { OnboardingComponent } from './features/onboarding/onboarding.component';
import { StorefrontComponent } from './features/storefront/storefront.component';

export const routes: Routes = [
  { path: '', component: OnboardingComponent },
  { path: 'loja/:slug', component: StorefrontComponent },
  { path: '**', redirectTo: '' }
];
