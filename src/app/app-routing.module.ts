import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { DashboardPage } from './features/dashboard/dashboard.page';
import { TabsPage } from './tabs/tabs.page';
import { AddExpensePage } from './features/add-expense/add-expense.page';
import { BudgetsPage } from './features/budgets/budgets.page';
import { ReportsPage } from './features/reports/reports.page';
import { SettingsPage } from './features/settings/settings.page';
import { SplitsPage } from './features/splits/splits.page';
import { LoginPage } from './features/auth/login/login.page';
import { RegisterPage } from './features/auth/register/register.page';
import { authGuard, nonAuthGuard } from './guards/auth.guard';

const routes: Routes = [
  {
    path: 'login',
    component: LoginPage,
    canActivate: [nonAuthGuard]
  },
  {
    path: 'register',
    component: RegisterPage,
    canActivate: [nonAuthGuard]
  },
  {
    path: 'tabs',
    component: TabsPage,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', component: DashboardPage },
      { path: 'expenses', component: AddExpensePage },
      { path: 'budget', component: BudgetsPage },
      { path: 'reports', component: ReportsPage },
      { path: 'settings', component: SettingsPage },
      { path: 'split-bill', component: SplitsPage },
      { path: 'add-expenses', component: AddExpensePage },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: '/login', pathMatch: 'full' },
];
@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
