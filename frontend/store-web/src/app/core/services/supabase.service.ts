import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient = createClient(
    environment.supabaseUrl,
    environment.supabaseAnonKey,
    {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: false,
        autoRefreshToken: true,
        persistSession: true
      }
    }
  );

  readonly currentUser = signal<User | null>(null);
  readonly accessToken = signal<string | null>(null);
  readonly isAuthReady = signal(false);

  constructor() {
    this.initSession();
  }

  private async initSession() {
    try {
      const url = new URL(window.location.href);
      const code = url.searchParams.get('code');

      if (code) {
        const { data, error } = await this.client.auth.exchangeCodeForSession(code);
        if (error) {
          console.error('Supabase PKCE exchange error:', error.message);
        } else {
          this.currentUser.set(data.session?.user ?? null);
          this.accessToken.set(data.session?.access_token ?? null);
        }
        window.history.replaceState({}, document.title, url.pathname);
      } else {
        const { data, error } = await this.client.auth.getSession();
        if (error) {
          console.error('Supabase session error:', error.message);
        }
        this.currentUser.set(data.session?.user ?? null);
        this.accessToken.set(data.session?.access_token ?? null);
      }
    } finally {
      this.isAuthReady.set(true);
    }

    this.client.auth.onAuthStateChange((_event, session) => {
      this.currentUser.set(session?.user ?? null);
      this.accessToken.set(session?.access_token ?? null);
    });
  }

  async signInWithGoogle() {
    await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
  }

  async signOut() {
    await this.client.auth.signOut();
    this.currentUser.set(null);
    this.accessToken.set(null);
  }
}
