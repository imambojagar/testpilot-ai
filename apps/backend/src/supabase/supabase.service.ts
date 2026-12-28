import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  readonly admin: SupabaseClient;
  readonly authClient: SupabaseClient;

  constructor() {
    const url = process.env.SUPABASE_URL;
    const anon = process.env.SUPABASE_ANON_KEY;
    const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anon || !serviceRole) {
      throw new InternalServerErrorException('Missing Supabase environment variables. Check apps/backend/.env');
    }
    this.admin = createClient(url, serviceRole, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    this.authClient = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }

  async verifyAccessToken(token: string) {
    const { data, error } = await this.authClient.auth.getUser(token);
    if (error || !data.user) return null;
    return data.user;
  }
}
