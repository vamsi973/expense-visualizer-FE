import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of, combineLatest } from 'rxjs';
import { map, tap, switchMap, catchError } from 'rxjs/operators';
import { Budget, BudgetCategory, BudgetProgress, BudgetAlert } from './../shared/models/budget.model';
import { Expense } from './../shared/models/expense.model';
import { ExpenseService } from './expense.service';
import { NotificationService } from './notification.service';
import { AuthService } from './auth.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class BudgetService {
  private budgetsSubject = new BehaviorSubject<Budget[]>([]);
  private budgetAlertsSubject = new BehaviorSubject<BudgetAlert[]>([]);

  public budgets$ = this.budgetsSubject.asObservable();
  public budgetAlerts$ = this.budgetAlertsSubject.asObservable();

  private apiUrl = `${environment.apiUrl}/budgets`;

  constructor(
    private http: HttpClient,
    private expenseService: ExpenseService,
    private notificationService: NotificationService,
    private authService: AuthService
  ) {
    this.loadBudgetsFromAPI();
    this.loadBudgetAlertsFromStorage();
    this.setupBudgetMonitoring();
  }

  // CRUD Operations
  createBudget(budget: Omit<Budget, 'id' | 'createdAt' | 'updatedAt'>): Observable<Budget> {
    console.log("budget data", budget);

    return this.http.post<{ success: boolean, message: string, data: { budget: Budget } }>(this.apiUrl, budget)
      .pipe(
        tap(response => {
          if (response.success && response.data.budget) {
            const currentBudgets = this.budgetsSubject.value;
            const updatedBudgets = [...currentBudgets, response.data.budget];
            this.budgetsSubject.next(updatedBudgets);
          }
        }),
        map(response => response.data.budget),
        catchError(error => {
          console.error('Error creating budget:', error);
          throw error;
        })
      );
  }

  updateBudget(id: string, updates: Partial<Budget>): Observable<Budget | null> {
    return this.http.put<{ success: boolean, message: string, data: { budget: Budget } }>(`${this.apiUrl}/${id}`, updates)
      .pipe(
        tap(response => {
          if (response.success && response.data.budget) {
            const currentBudgets = this.budgetsSubject.value;
            const budgetIndex = currentBudgets.findIndex(budget => budget.id === id);
            if (budgetIndex !== -1) {
              const updatedBudgets = [...currentBudgets];
              updatedBudgets[budgetIndex] = response.data.budget;
              this.budgetsSubject.next(updatedBudgets);
            }
          }
        }),
        map(response => response.data.budget),
        catchError(error => {
          console.error('Error updating budget:', error);
          throw error;
        })
      );
  }

  deleteBudget(id: string): Observable<boolean> {
    return this.http.delete<{ success: boolean, message: string }>(`${this.apiUrl}/${id}`)
      .pipe(
        tap(response => {
          if (response.success) {
            const currentBudgets = this.budgetsSubject.value;
            const updatedBudgets = currentBudgets.filter(budget => budget.id !== id);
            this.budgetsSubject.next(updatedBudgets);
          }
        }),
        map(response => response.success),
        catchError(error => {
          console.error('Error deleting budget:', error);
          throw error;
        })
      );
  }

  getBudget(id: string): Observable<Budget | null> {
    const budget = this.budgetsSubject.value.find(budget => budget.id === id);
    return of(budget || null);
  }

  getActiveBudgets(): Observable<Budget[]> {
    return this.budgets$.pipe(
      map(budgets => budgets.filter(budget => budget.isActive))
    );
  }

  // Budget Progress Tracking
  getBudgetProgress(budgetId: string): Observable<BudgetProgress | null> {
    return combineLatest([
      this.getBudget(budgetId),
      this.expenseService.expenses$
    ]).pipe(
      map(([budget, expenses]) => {
        if (!budget) return null;

        const budgetExpenses = this.getExpensesForBudget(budget, expenses);
        const totalSpent = budgetExpenses.reduce((sum, expense) => sum + expense.amount, 0);
        const remainingAmount = budget.amount - totalSpent;
        const percentageUsed = (totalSpent / budget.amount) * 100;
        const isOverBudget = totalSpent > budget.amount;

        // Calculate days remaining
        const today = new Date();
        const endDate = budget.endDate || this.calculateEndDate(budget.startDate, budget.period);
        const daysRemaining = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 3600 * 24));

        // Calculate daily average
        const startDate = new Date(budget.startDate);
        const daysElapsed = Math.ceil((today.getTime() - startDate.getTime()) / (1000 * 3600 * 24));
        const dailyAverage = daysElapsed > 0 ? totalSpent / daysElapsed : 0;

        // Project overspend
        const projectedOverspend = dailyAverage * daysRemaining - remainingAmount;

        return {
          totalBudget: budget.amount,
          totalSpent,
          remainingAmount,
          percentageUsed,
          isOverBudget,
          daysRemaining: Math.max(0, daysRemaining),
          dailyAverage,
          projectedOverspend: Math.max(0, projectedOverspend)
        };
      })
    );
  }

  // Category-specific budget tracking
  getCategoryBudgetProgress(budgetId: string, categoryId: string): Observable<BudgetCategory | null> {
    return combineLatest([
      this.getBudget(budgetId),
      this.expenseService.expenses$
    ]).pipe(
      map(([budget, expenses]) => {
        if (!budget) return null;

        const categoryBudget = budget.categories.find(cat => cat.categoryId === categoryId);
        if (!categoryBudget) return null;

        const categoryExpenses = expenses.filter(expense =>
          expense.category === categoryBudget.categoryName &&
          this.isExpenseInBudgetPeriod(expense, budget)
        );

        const spentAmount = categoryExpenses.reduce((sum, expense) => sum + expense.amount, 0);

        return {
          ...categoryBudget,
          spentAmount
        };
      })
    );
  }

  // Budget Alerts
  checkBudgetAlerts(budgetId: string): Observable<BudgetAlert[]> {
    return combineLatest([
      this.getBudget(budgetId),
      this.getBudgetProgress(budgetId)
    ]).pipe(
      map(([budget, progress]) => {
        if (!budget || !progress) return [];

        const alerts: BudgetAlert[] = [];

        // Check threshold alert
        if (budget.notifications.alertEnabled &&
          progress.percentageUsed >= budget.notifications.alertThreshold) {
          alerts.push({
            id: this.generateId(),
            budgetId,
            type: 'threshold',
            message: `You've used ${progress.percentageUsed.toFixed(1)}% of your ${budget.name} budget`,
            severity: progress.percentageUsed >= 90 ? 'danger' : 'warning',
            isRead: false,
            createdAt: new Date()
          });
        }

        // Check overspend alert
        if (progress.isOverBudget) {
          alerts.push({
            id: this.generateId(),
            budgetId,
            type: 'overspend',
            message: `You've exceeded your ${budget.name} budget by ${Math.abs(progress.remainingAmount).toFixed(2)}`,
            severity: 'danger',
            isRead: false,
            createdAt: new Date()
          });
        }

        return alerts;
      })
    );
  }

  // Add budget alert
  addBudgetAlert(alert: Omit<BudgetAlert, 'id' | 'createdAt'>): Observable<BudgetAlert> {
    const newAlert: BudgetAlert = {
      ...alert,
      id: this.generateId(),
      createdAt: new Date()
    };

    const currentAlerts = this.budgetAlertsSubject.value;
    const updatedAlerts = [...currentAlerts, newAlert];

    this.budgetAlertsSubject.next(updatedAlerts);
    this.saveBudgetAlertsToStorage(updatedAlerts);

    // Send notification
    this.notificationService.scheduleNotification({
      id: Date.now(),
      title: 'Budget Alert',
      body: newAlert.message,
      extra: {
        budgetId: alert.budgetId,
        type: 'budget_alert',
        severity: newAlert.severity
      }
    });

    return of(newAlert);
  }

  // Mark alert as read
  markAlertAsRead(alertId: string): Observable<boolean> {
    const currentAlerts = this.budgetAlertsSubject.value;
    const alertIndex = currentAlerts.findIndex(alert => alert.id === alertId);

    if (alertIndex === -1) return of(false);

    const updatedAlerts = [...currentAlerts];
    updatedAlerts[alertIndex] = { ...updatedAlerts[alertIndex], isRead: true };

    this.budgetAlertsSubject.next(updatedAlerts);
    this.saveBudgetAlertsToStorage(updatedAlerts);

    return of(true);
  }

  // Utility methods
  private getExpensesForBudget(budget: Budget, expenses: Expense[]): Expense[] {
    return expenses.filter(expense => this.isExpenseInBudgetPeriod(expense, budget));
  }

  private isExpenseInBudgetPeriod(expense: Expense, budget: Budget): boolean {
    const expenseDate = new Date(expense.date);
    const startDate = new Date(budget.startDate);
    const endDate = budget.endDate || this.calculateEndDate(budget.startDate, budget.period);

    return expenseDate >= startDate && expenseDate <= endDate;
  }

  private calculateEndDate(startDate: Date, period: string): Date {
    const endDate = new Date(startDate);

    switch (period) {
      case 'daily':
        endDate.setDate(endDate.getDate() + 1);
        break;
      case 'weekly':
        endDate.setDate(endDate.getDate() + 7);
        break;
      case 'monthly':
        endDate.setMonth(endDate.getMonth() + 1);
        break;
      case 'yearly':
        endDate.setFullYear(endDate.getFullYear() + 1);
        break;
    }

    return endDate;
  }

  private setupBudgetMonitoring(): void {
    // Monitor expenses and check for budget alerts
    this.expenseService.expenses$.pipe(
      switchMap(() => this.getActiveBudgets()),
      switchMap(budgets =>
        combineLatest(budgets.map(budget => this.checkBudgetAlerts(budget.id!)))
      )
    ).subscribe(alertArrays => {
      const allAlerts = alertArrays.flat();
      allAlerts.forEach(alert => this.addBudgetAlert(alert));
    });
  }

  // API and Storage operations
  private loadBudgetsFromAPI(): void {
    this.http.get<{ success: boolean, message: string, data: { budgets: Budget[] } }>(this.apiUrl)
      .pipe(
        tap(response => {
          if (response.success && response.data.budgets) {
            this.budgetsSubject.next(response.data.budgets);
          }
        }),
        catchError(error => {
          return of({ success: false, message: 'Error occurred', data: { budgets: [] } });
          console.error('Error loading budgets from API:', error);
          // Fallback to storage if API fails
          this.loadBudgetsFromStorage();
        })
      )
      .subscribe();
  }

  private loadBudgetsFromStorage(): void {
    try {
      const stored = localStorage.getItem('budgets');
      if (stored) {
        const budgets = JSON.parse(stored).map((budget: any) => ({
          ...budget,
          startDate: new Date(budget.startDate),
          endDate: budget.endDate ? new Date(budget.endDate) : undefined,
          createdAt: new Date(budget.createdAt),
          updatedAt: new Date(budget.updatedAt)
        }));
        this.budgetsSubject.next(budgets);
      }
    } catch (error) {
      console.error('Error loading budgets from storage:', error);
    }
  }

  private saveBudgetsToStorage(budgets: Budget[]): void {
    try {
      localStorage.setItem('budgets', JSON.stringify(budgets));
    } catch (error) {
      console.error('Error saving budgets to storage:', error);
    }
  }

  private loadBudgetAlertsFromStorage(): void {
    try {
      const stored = localStorage.getItem('budgetAlerts');
      if (stored) {
        const alerts = JSON.parse(stored).map((alert: any) => ({
          ...alert,
          createdAt: new Date(alert.createdAt)
        }));
        this.budgetAlertsSubject.next(alerts);
      }
    } catch (error) {
      console.error('Error loading budget alerts from storage:', error);
    }
  }

  private saveBudgetAlertsToStorage(alerts: BudgetAlert[]): void {
    try {
      localStorage.setItem('budgetAlerts', JSON.stringify(alerts));
    } catch (error) {
      console.error('Error saving budget alerts to storage:', error);
    }
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Refresh budgets from API
  refreshBudgets(): void {
    this.loadBudgetsFromAPI();
  }
} 