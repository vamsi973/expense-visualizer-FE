import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isAuthenticated().pipe(
    take(1),
    map(isAuthenticated => {
      if (isAuthenticated) {
        return true;
      } else {
        // Redirect to login page if not authenticated
        router.navigate(['/login']);
        return false;
      }
    })
  );
};

export const nonAuthGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isAuthenticated().pipe(
    take(1),
    map(isAuthenticated => {
      // console.log(new Error().stack);
      if (!isAuthenticated) {
        return true;
      } else {
        // Redirect to dashboard if already authenticated
        router.navigate(['/tabs/dashboard']);
        return false;
      }
    })
  );
};