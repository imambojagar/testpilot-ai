import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from './supabase.service';

export const authGuard: CanActivateFn = async () => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);

  try {
    const session = await supabase.session();
    return session
      ? true
      : router.createUrlTree(['/login']);
  } catch {
    return router.createUrlTree(['/login']);
  }
};