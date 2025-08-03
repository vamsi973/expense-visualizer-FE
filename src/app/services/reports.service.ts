import { Injectable } from '@angular/core';
import { Observable, combineLatest, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { Expense } from './../shared/models/expense.model';
import { Budget, BudgetProgress } from './../shared/models/budget.model';
import { ExpenseService } from './expense.service';
import { BudgetService } from './budget.service';

export interface SpendingTrend {
  date: string;
  amount: number;
  count: number;
}

export interface CategorySpending {
  category: string;
  amount: number;
  percentage: number;
  count: number;
  color: string;
  icon: string;
}

export interface MonthlyReport {
  month: string;
  totalSpent: number;
  totalIncome: number;
  netAmount: number;
  expenseCount: number;
  topCategories: CategorySpending[];
  averageDailySpending: number;
  budgetStatus: BudgetStatus[];
}

export interface BudgetStatus {
  budgetId: string;
  budgetName: string;
  totalBudget: number;
  totalSpent: number;
  remainingAmount: number;
  percentageUsed: number;
  isOverBudget: boolean;
  status: 'on-track' | 'near-limit' | 'over-budget';
}

export interface ExportData {
  expenses: Expense[];
  budgets: Budget[];
  summary: {
    totalExpenses: number;
    totalBudget: number;
    averageDailySpending: number;
    topCategories: CategorySpending[];
  };
}

@Injectable({
  providedIn: 'root'
})
export class ReportsService {

  constructor(
    private expenseService: ExpenseService,
    private budgetService: BudgetService
  ) {}

  // Spending Trends
  getSpendingTrends(period: 'daily' | 'weekly' | 'monthly' = 'daily', days: number = 30): Observable<SpendingTrend[]> {
    return this.expenseService.expenses$.pipe(
      map(expenses => {
        const trends: SpendingTrend[] = [];
        const today = new Date();
        const startDate = new Date(today);
        startDate.setDate(startDate.getDate() - days);

        // Filter expenses within the period
        const periodExpenses = expenses.filter(expense => {
          const expenseDate = new Date(expense.date);
          return expenseDate >= startDate && expenseDate <= today;
        });

        // Group by period
        const groupedExpenses = this.groupExpensesByPeriod(periodExpenses, period);

        // Create trend data
        for (let i = 0; i < days; i++) {
          const date = new Date(startDate);
          date.setDate(date.getDate() + i);
          const dateKey = this.formatDateKey(date, period);
          
          const dayExpenses = groupedExpenses[dateKey] || [];
          const amount = dayExpenses.reduce((sum, exp) => sum + exp.amount, 0);
          
          trends.push({
            date: this.formatDateForDisplay(date, period),
            amount,
            count: dayExpenses.length
          });
        }

        return trends;
      })
    );
  }

  // Category Spending Analysis
  getCategorySpending(period: 'month' | 'quarter' | 'year' = 'month'): Observable<CategorySpending[]> {
    return combineLatest([
      this.expenseService.expenses$,
      this.expenseService.categories$
    ]).pipe(
      map(([expenses, categories]) => {
        const periodExpenses = this.filterExpensesByPeriod(expenses, period);
        const totalSpent = periodExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        
        const categoryMap = new Map<string, CategorySpending>();
        
        // Initialize categories
        categories.forEach(category => {
          categoryMap.set(category.name, {
            category: category.name,
            amount: 0,
            percentage: 0,
            count: 0,
            color: category.color,
            icon: category.icon
          });
        });

        // Calculate spending per category
        periodExpenses.forEach(expense => {
          const category = categoryMap.get(expense.category);
          if (category) {
            category.amount += expense.amount;
            category.count += 1;
          }
        });

        // Calculate percentages and filter out zero amounts
        const result = Array.from(categoryMap.values())
          .filter(cat => cat.amount > 0)
          .map(cat => ({
            ...cat,
            percentage: totalSpent > 0 ? (cat.amount / totalSpent) * 100 : 0
          }))
          .sort((a, b) => b.amount - a.amount);

        return result;
      })
    );
  }

  // Monthly Reports
  getMonthlyReport(year: number, month: number): Observable<MonthlyReport> {
    return combineLatest([
      this.expenseService.expenses$,
      this.budgetService.getActiveBudgets()
    ]).pipe(
      map(([expenses, budgets]) => {
        const monthExpenses = expenses.filter(expense => {
          const expenseDate = new Date(expense.date);
          return expenseDate.getFullYear() === year && expenseDate.getMonth() === month;
        });

        const totalSpent = monthExpenses.reduce((sum, exp) => sum + exp.amount, 0);
        const totalIncome = 0; // TODO: Implement income tracking
        const netAmount = totalIncome - totalSpent;
        const expenseCount = monthExpenses.length;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const averageDailySpending = totalSpent / daysInMonth;

        // Get top categories
        const categorySpending = this.calculateCategorySpending(monthExpenses);
        const topCategories = categorySpending.slice(0, 5);

        // Get budget status
        const budgetStatus = budgets.map(budget => {
          const budgetExpenses = monthExpenses.filter(expense => 
            budget.categories.some(cat => cat.categoryName === expense.category)
          );
          const budgetSpent = budgetExpenses.reduce((sum, exp) => sum + exp.amount, 0);
          const percentageUsed = (budgetSpent / budget.amount) * 100;
          
          let status: 'on-track' | 'near-limit' | 'over-budget' = 'on-track';
          if (percentageUsed >= 100) status = 'over-budget';
          else if (percentageUsed >= 80) status = 'near-limit';

          return {
            budgetId: budget.id!,
            budgetName: budget.name,
            totalBudget: budget.amount,
            totalSpent: budgetSpent,
            remainingAmount: budget.amount - budgetSpent,
            percentageUsed,
            isOverBudget: percentageUsed >= 100,
            status
          };
        });

        return {
          month: this.getMonthName(month),
          totalSpent,
          totalIncome,
          netAmount,
          expenseCount,
          topCategories,
          averageDailySpending,
          budgetStatus
        };
      })
    );
  }

  // Budget vs Actual Analysis
  getBudgetVsActual(): Observable<BudgetStatus[]> {
    return combineLatest([
      this.budgetService.getActiveBudgets(),
      this.expenseService.expenses$
    ]).pipe(
      map(([budgets, expenses]) => {
        return budgets.map(budget => {
          const budgetExpenses = this.getExpensesForBudget(budget, expenses);
          const totalSpent = budgetExpenses.reduce((sum, exp) => sum + exp.amount, 0);
          const percentageUsed = (totalSpent / budget.amount) * 100;
          
          let status: 'on-track' | 'near-limit' | 'over-budget' = 'on-track';
          if (percentageUsed >= 100) status = 'over-budget';
          else if (percentageUsed >= 80) status = 'near-limit';

          return {
            budgetId: budget.id!,
            budgetName: budget.name,
            totalBudget: budget.amount,
            totalSpent,
            remainingAmount: budget.amount - totalSpent,
            percentageUsed,
            isOverBudget: percentageUsed >= 100,
            status
          };
        });
      })
    );
  }

  // Export Data
  exportData(format: 'csv' | 'json' | 'pdf' = 'csv'): Observable<string> {
    return combineLatest([
      this.expenseService.expenses$,
      this.budgetService.getActiveBudgets(),
      this.getCategorySpending('month')
    ]).pipe(
      map(([expenses, budgets, topCategories]) => {
        const exportData: ExportData = {
          expenses,
          budgets,
          summary: {
            totalExpenses: expenses.reduce((sum, exp) => sum + exp.amount, 0),
            totalBudget: budgets.reduce((sum, budget) => sum + budget.amount, 0),
            averageDailySpending: this.calculateAverageDailySpending(expenses),
            topCategories
          }
        };

        switch (format) {
          case 'csv':
            return this.generateCSV(exportData);
          case 'json':
            return JSON.stringify(exportData, null, 2);
          case 'pdf':
            return this.generatePDF(exportData);
          default:
            return '';
        }
      })
    );
  }

  // Utility methods
  private groupExpensesByPeriod(expenses: Expense[], period: string): { [key: string]: Expense[] } {
    const grouped: { [key: string]: Expense[] } = {};
    
    expenses.forEach(expense => {
      const date = new Date(expense.date);
      const key = this.formatDateKey(date, period);
      
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(expense);
    });
    
    return grouped;
  }

  private formatDateKey(date: Date, period: string): string {
    switch (period) {
      case 'daily':
        return date.toISOString().split('T')[0];
      case 'weekly':
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        return weekStart.toISOString().split('T')[0];
      case 'monthly':
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      default:
        return date.toISOString().split('T')[0];
    }
  }

  private formatDateForDisplay(date: Date, period: string): string {
    switch (period) {
      case 'daily':
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      case 'weekly':
        return `Week ${Math.ceil(date.getDate() / 7)}`;
      case 'monthly':
        return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      default:
        return date.toLocaleDateString();
    }
  }

  private filterExpensesByPeriod(expenses: Expense[], period: string): Expense[] {
    const today = new Date();
    const startDate = new Date(today);
    
    switch (period) {
      case 'month':
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case 'quarter':
        startDate.setMonth(startDate.getMonth() - 3);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
    }
    
    return expenses.filter(expense => {
      const expenseDate = new Date(expense.date);
      return expenseDate >= startDate && expenseDate <= today;
    });
  }

  private calculateCategorySpending(expenses: Expense[]): CategorySpending[] {
    const categoryMap = new Map<string, CategorySpending>();
    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    
    expenses.forEach(expense => {
      if (!categoryMap.has(expense.category)) {
        categoryMap.set(expense.category, {
          category: expense.category,
          amount: 0,
          percentage: 0,
          count: 0,
          color: '#666666',
          icon: 'help-circle'
        });
      }
      
      const category = categoryMap.get(expense.category)!;
      category.amount += expense.amount;
      category.count += 1;
    });
    
    return Array.from(categoryMap.values())
      .map(cat => ({
        ...cat,
        percentage: totalSpent > 0 ? (cat.amount / totalSpent) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);
  }

  private getExpensesForBudget(budget: Budget, expenses: Expense[]): Expense[] {
    return expenses.filter(expense => {
      const expenseDate = new Date(expense.date);
      const startDate = new Date(budget.startDate);
      const endDate = budget.endDate || this.calculateEndDate(budget.startDate, budget.period);
      
      return expenseDate >= startDate && expenseDate <= endDate;
    });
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

  private calculateAverageDailySpending(expenses: Expense[]): number {
    if (expenses.length === 0) return 0;
    
    const dates = expenses.map(exp => new Date(exp.date).toDateString());
    const uniqueDays = new Set(dates).size;
    const totalSpent = expenses.reduce((sum, exp) => sum + exp.amount, 0);
    
    return totalSpent / uniqueDays;
  }

  private getMonthName(month: number): string {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return months[month];
  }

  private generateCSV(data: ExportData): string {
    let csv = 'Date,Category,Description,Amount,Payment Method,Tags\n';
    
    data.expenses.forEach(expense => {
      const row = [
        new Date(expense.date).toLocaleDateString(),
        expense.category,
        `"${expense.description}"`,
        expense.amount.toString(),
        expense.paymentMethod,
        expense.tags.join(';')
      ].join(',');
      csv += row + '\n';
    });
    
    return csv;
  }

  private generatePDF(data: ExportData): string {
    // TODO: Implement PDF generation
    return 'PDF generation not implemented yet';
  }
} 