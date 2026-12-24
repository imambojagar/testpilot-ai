import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl)) return next(req);
  const supabase = inject(SupabaseService);
  return from(supabase.session()).pipe(
    switchMap(session => {
      const request = session?.access_token
        ? req.clone({ setHeaders: { Authorization: `Bearer ${session.access_token}` } })
        : req;
      return next(request);
    })
  );
};
