import { Injectable, signal } from '@angular/core';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient = createClient(
    environment.supabaseUrl,
    environment.supabaseAnonKey
  );

  readonly currentUser = signal<User | null>(null);
  readonly accessToken = signal<string | null>(null);

  constructor() {
    this.initSession();
  }

  private async initSession() {
    const { data } = await this.client.auth.getSession();
    this.currentUser.set(data.session?.user ?? null);
    this.accessToken.set(data.session?.access_token ?? null);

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
  }
}
