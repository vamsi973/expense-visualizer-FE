import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IonicModule, AlertController, ModalController, ToastController } from '@ionic/angular';
import { Observable, combineLatest } from 'rxjs';
import { map, take } from 'rxjs/operators';

import { Budget, BudgetProgress, BudgetAlert } from '../../shared/models/budget.model';
import { ExpenseCategory } from '../../shared/models/expense.model';
import { User } from '../../shared/models/user.model';
import { AuthService } from 'src/app/services/auth.service';
import { ExpenseService } from 'src/app/services/expense.service';
import { BudgetService } from 'src/app/services/budget.service';

@Component({
  selector: 'app-budgets',
  templateUrl: './budgets.page.html',
  styleUrls: ['./budgets.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, ReactiveFormsModule]
})
export class BudgetsPage implements OnInit {
  budgets$: Observable<Budget[]>;
  budgetAlerts$: Observable<BudgetAlert[]>;
  categories$: Observable<ExpenseCategory[]>;
  currentUser$: Observable<User | null>;

  showCreateForm = false;
  budgetForm: FormGroup;

  periods = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' }
  ];

  constructor(
    private formBuilder: FormBuilder,
    private budgetService: BudgetService,
    private expenseService: ExpenseService,
    private authService: AuthService,
    private alertController: AlertController,
    private modalController: ModalController,
    private toastController: ToastController
  ) {

    this.budgets$ = this.budgetService.budgets$;
    this.budgetAlerts$ = this.budgetService.budgetAlerts$;
    this.categories$ = this.expenseService.categories$;
    this.currentUser$ = this.authService.currentUser$;

    this.budgetForm = this.formBuilder.group({
      name: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0.01)]],
      currency: ['USD', Validators.required],
      period: ['monthly', Validators.required],
      startDate: [new Date().toISOString().split('T')[0], Validators.required],
      endDate: [''],
      categories: [[], Validators.required],
      alertThreshold: [80, [Validators.min(0), Validators.max(100)]],
      alertEnabled: [true],
      dailyUpdates: [false],
      weeklyReports: [true]
    });
  }

  ngOnInit() {
    // Load initial data

    this.categories$ = this.expenseService.categories$;
  }

  // Create new budget
  async createBudget(): Promise<void> {
    if (this.budgetForm.valid) {
      try {
        const formValue = this.budgetForm.value;
        const currentUser = await this.currentUser$.pipe(take(1)).toPromise();

        if (!currentUser) {
          this.showToast('Please log in to create budgets', 'danger');
          return;
        }

        const budgetData = {
          userId: currentUser.id,
          name: formValue.name,
          amount: formValue.amount,
          currency: formValue.currency,
          period: formValue.period,
          startDate: new Date(formValue.startDate),
          endDate: formValue.endDate ? new Date(formValue.endDate) : undefined,
          categories: await this.createBudgetCategories(formValue.categories),
          isActive: true,
          notifications: {
            alertThreshold: formValue.alertThreshold,
            alertEnabled: formValue.alertEnabled,
            dailyUpdates: formValue.dailyUpdates,
            weeklyReports: formValue.weeklyReports
          }
        };

        await this.budgetService.createBudget(budgetData).toPromise();

        this.showToast('Budget created successfully!', 'success');
        this.resetForm();
        this.showCreateForm = false;

      } catch (error) {
        console.error('Error creating budget:', error);
        this.showToast('Error creating budget. Please try again.', 'danger');
      }
    } else {
      this.markFormGroupTouched();
      this.showToast('Please fill in all required fields', 'warning');
    }
  }

  private async createBudgetCategories(categoryIds: string[]): Promise<any[]> {
    console.log("budget category", categoryIds);
    const categories = await this.categories$.pipe(take(1)).toPromise();
    console.log("categories list ", categories)
    return categoryIds.map(categoryId => {
      const category = categories?.find(cat => cat.id === categoryId);
      return {
        categoryId: categoryId,
        categoryName: category?.name || 'Unknown',
        allocatedAmount: 0, // Will be calculated based on total budget
        spentAmount: 0,
        color: category?.color || '#666666',
        icon: category?.icon || 'help-circle'
      };
    });
  }

  // Get budget progress
  getBudgetProgress(budgetId: string): Observable<BudgetProgress | null> {
    return this.budgetService.getBudgetProgress(budgetId);
  }

  // Format currency
  formatCurrency(amount: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency
    }).format(amount);
  }

  // Get progress color
  getProgressColor(progress: BudgetProgress): string {
    if (progress.isOverBudget) return 'danger';
    if (progress.percentageUsed >= 90) return 'warning';
    if (progress.percentageUsed >= 75) return 'medium';
    return 'success';
  }

  // Delete budget
  async deleteBudget(budget: Budget): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Delete Budget',
      message: `Are you sure you want to delete "${budget.name}"? This action cannot be undone.`,
      buttons: [
        {
          text: 'Cancel',
          role: 'cancel'
        },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            try {
              await this.budgetService.deleteBudget(budget._id!).toPromise();
              this.showToast('Budget deleted successfully', 'success');
            } catch (error) {
              console.error('Error deleting budget:', error);
              this.showToast('Error deleting budget', 'danger');
            }
          }
        }
      ]
    });

    await alert.present();
  }

  // Toggle budget active status
  async toggleBudgetStatus(budget: Budget): Promise<void> {
    try {
      await this.budgetService.updateBudget(budget.id!, { isActive: !budget.isActive }).toPromise();
      this.showToast(`Budget ${budget.isActive ? 'deactivated' : 'activated'} successfully`, 'success');
    } catch (error) {
      console.error('Error updating budget status:', error);
      this.showToast('Error updating budget status', 'danger');
    }
  }

  // Mark alert as read
  async markAlertAsRead(alert: BudgetAlert): Promise<void> {
    try {
      await this.budgetService.markAlertAsRead(alert.id).toPromise();
    } catch (error) {
      console.error('Error marking alert as read:', error);
    }
  }

  // Get unread alerts count
  getUnreadAlertsCount(alerts: BudgetAlert[]): number {
    return alerts.filter(alert => !alert.isRead).length;
  }

  // Form validation
  private markFormGroupTouched(): void {
    Object.keys(this.budgetForm.controls).forEach(key => {
      const control = this.budgetForm.get(key);
      control?.markAsTouched();
    });
  }

  // Reset form
  private resetForm(): void {
    this.budgetForm.reset({
      currency: 'USD',
      period: 'monthly',
      startDate: new Date().toISOString().split('T')[0],
      alertThreshold: 80,
      alertEnabled: true,
      dailyUpdates: false,
      weeklyReports: true
    });
  }

  // Toggle create form
  toggleCreateForm(): void {
    this.showCreateForm = !this.showCreateForm;
    if (!this.showCreateForm) {
      this.resetForm();
    }
  }

  // Utility methods
  private async showToast(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  // Get period label
  getPeriodLabel(period: string): string {
    const periodObj = this.periods.find(p => p.value === period);
    return periodObj?.label || period;
  }

  // Calculate remaining days
  getRemainingDays(budget: Budget): number {
    const today = new Date();
    const endDate = budget.endDate || this.calculateEndDate(budget.startDate, budget.period);
    return Math.max(0, Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 3600 * 24)));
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
} 