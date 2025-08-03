import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { Router } from '@angular/router';
import { Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';

import { Expense, ExpenseCategory } from '../../shared/models/expense.model';
import { Budget, BudgetProgress } from '../../shared/models/budget.model';
import { User } from '../../shared/models/user.model';
import { ExpenseService } from 'src/app/services/expense.service';
import { AuthService } from 'src/app/services/auth.service';
import { BudgetService } from 'src/app/services/budget.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule]
})
export class DashboardPage implements OnInit {
  currentUser$: Observable<User | null>;
  expenses$: Observable<Expense[]>;
  categories$: Observable<ExpenseCategory[]>;

  // Dashboard data
  totalExpenses$: Observable<number>;
  monthlyExpenses$: Observable<number>;
  expensesByCategory$: Observable<{ [category: string]: number }>;
  recentExpenses$: Observable<Expense[]>;

  // Budget data
  activeBudgets$: Observable<Budget[]>;
  budgetAlerts$: Observable<any[]>;

  // Current month data
  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  constructor(
    private expenseService: ExpenseService,
    private budgetService: BudgetService,
    private authService: AuthService,
    private router: Router
  ) {
    this.currentUser$ = this.authService.currentUser$;
    this.expenses$ = this.expenseService.expenses$;
    this.categories$ = this.expenseService.categories$;

    // Calculate dashboard metrics
    this.totalExpenses$ = this.expenseService.getTotalExpenses();
    this.monthlyExpenses$ = this.expenseService.getExpensesByMonth(this.currentYear, this.currentMonth)
      .pipe(map(expenses => expenses.reduce((total, exp) => total + exp.amount, 0)));

    this.expensesByCategory$ = this.expenseService.getExpensesByCategory();

    // Get recent expenses (last 5)
    this.recentExpenses$ = this.expenses$.pipe(
      map(expenses => expenses
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 5)
      )
    );

    // Budget data
    this.activeBudgets$ = this.budgetService.getActiveBudgets();
    this.budgetAlerts$ = this.budgetService.budgetAlerts$;
  }

  ngOnInit() {
    // Load initial data
  }

  // Format currency
  formatCurrency(amount: number, currency?: string): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  // Get category icon and color
  getCategoryInfo(categoryName: string, categories: ExpenseCategory[]): { icon: string; color: string } {
    const category = categories.find(cat => cat.name === categoryName);
    return {
      icon: category?.icon || 'help-circle',
      color: category?.color || '#666666'
    };
  }

  // Calculate percentage of total
  calculatePercentage(amount: number, total: number): number {
    return total > 0 ? (amount / total) * 100 : 0;
  }

  // Get month name
  getMonthName(month: number): string {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return months[month];
  }

  // Refresh data
  refreshData(event: any) {
    // TODO: Implement refresh logic
    setTimeout(() => {
      event.target.complete();
    }, 1000);
  }

  // Navigate to add expense
  addExpense() {
    this.router.navigate(['/tabs/add-expense']);
  }

  // Navigate to scan receipt
  scanReceipt() {
    this.router.navigate(['/tabs/add-expense'], {
      queryParams: { scan: 'true' }
    });
  }

  // Navigate to expense details
  viewExpense(expense: Expense) {
    // TODO: Create expense details page
    console.log('View expense:', expense);
    // For now, navigate to add-expense with edit mode
    this.router.navigate(['/tabs/add-expense'], {
      queryParams: { edit: expense.id }
    });
  }

  // Navigate to all transactions
  viewAllTransactions() {
    // TODO: Create transactions list page
    console.log('View all transactions');
    // For now, navigate to reports page
    this.router.navigate(['/tabs/reports']);
  }

  // Get expense status (overdue, due soon, etc.)
  getExpenseStatus(expense: Expense): { status: string; color: string } {
    if (expense.isRecurring && expense.reminderDate) {
      const today = new Date();
      const reminderDate = new Date(expense.reminderDate);
      const daysDiff = Math.ceil((reminderDate.getTime() - today.getTime()) / (1000 * 3600 * 24));

      if (daysDiff < 0) {
        return { status: 'Overdue', color: 'danger' };
      } else if (daysDiff <= 3) {
        return { status: 'Due Soon', color: 'warning' };
      }
    }

    return { status: 'Paid', color: 'success' };
  }

  // Get budget progress
  getBudgetProgress(budgetId: string): Observable<BudgetProgress | null> {
    return this.budgetService.getBudgetProgress(budgetId);
  }

  // Get budget progress color
  getBudgetProgressColor(progress: BudgetProgress): string {
    if (progress.isOverBudget) return 'danger';
    if (progress.percentageUsed >= 90) return 'warning';
    if (progress.percentageUsed >= 75) return 'medium';
    return 'success';
  }
} 