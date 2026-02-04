import { Routes } from '@angular/router';

import { LoginComponent } from './auth/login/login';
import { ForgotPasswordComponent } from './auth/forgot-password/forgot-password';
import { ResetPasswordComponent } from './auth/reset-password/reset-password';

import { EmployeeDashboardComponent } from './dashboards/employee-dashboard/employee-dashboard';
import { ManagerDashboardComponent } from './dashboards/manager-dashboard/manager-dashboard';
import { HrDashboardComponent } from './dashboards/hr-dashboard/hr-dashboard';

import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },

  {
    path: 'employee-dashboard',
    component: EmployeeDashboardComponent,
    canActivate: [authGuard]
  },
  {
    path: 'manager-dashboard',
    component: ManagerDashboardComponent,
    canActivate: [authGuard]
  },
  {
    path: 'hr-dashboard',
    component: HrDashboardComponent,
    canActivate: [authGuard]
  },

  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];
