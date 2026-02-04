import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

export const authGuard = (route: any) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) {
    const userRole = authService.getRole();
    const expectedRoute = route.routeConfig.path;

    // Basic Role Protection
    if (expectedRoute.includes('manager') && userRole !== 'manager') {
      router.navigate(['/employee-dashboard']);
      return false;
    }
    if (expectedRoute.includes('hr') && userRole !== 'hr') {
      router.navigate(['/employee-dashboard']);
      return false;
    }
    return true;
  }

  router.navigate(['/login']);
  return false;
};