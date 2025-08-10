export interface Budget {
  _id?: string,
  id?: string;
  userId?: string;
  name: string;
  amount: number;
  currency: string;
  period: 'daily' | 'weekly' | 'monthly' | 'yearly';
  startDate: Date;
  endDate?: Date;
  categories: BudgetCategory[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  notifications: BudgetNotifications;
}

export interface BudgetCategory {
  categoryId: string;
  categoryName: string;
  allocatedAmount: number;
  spentAmount: number;
  color: string;
  icon: string;
}

export interface BudgetNotifications {
  alertThreshold: number; // Percentage (e.g., 80 for 80%)
  alertEnabled: boolean;
  dailyUpdates: boolean;
  weeklyReports: boolean;
}

export interface BudgetProgress {
  totalBudget: number;
  totalSpent: number;
  remainingAmount: number;
  percentageUsed: number;
  isOverBudget: boolean;
  daysRemaining: number;
  dailyAverage: number;
  projectedOverspend: number;
}

export interface BudgetAlert {
  id: string;
  budgetId: string;
  type: 'threshold' | 'overspend' | 'daily_update';
  message: string;
  severity: 'info' | 'warning' | 'danger';
  isRead: boolean;
  createdAt: Date;
} 