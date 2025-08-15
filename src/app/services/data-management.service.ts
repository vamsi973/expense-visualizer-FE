import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { ExpenseService } from './expense.service';
import { BudgetService } from './budget.service';
import { AuthService } from './auth.service';
import { Expense } from '../shared/models/expense.model';
import { Budget } from '../shared/models/budget.model';
import { User } from '../shared/models/user.model';

export interface BackupData {
  version: string;
  timestamp: string;
  user: User;
  expenses: Expense[];
  budgets: Budget[];
  categories: any[];
  paymentMethods: any[];
  metadata: {
    totalExpenses: number;
    totalBudgets: number;
    exportDate: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class DataManagementService {
  private apiUrl = `${environment.apiUrl}/data-management`;

  constructor(
    private http: HttpClient,
    private expenseService: ExpenseService,
    private budgetService: BudgetService,
    private authService: AuthService
  ) {}

  // Create backup of all user data
  async createBackup(): Promise<BackupData> {
    try {
      const user = await this.authService.currentUser$.pipe().toPromise();
      const expenses = await this.expenseService.expenses$.pipe().toPromise();
      const budgets = await this.budgetService.getActiveBudgets().pipe().toPromise();
      const categories = await this.expenseService.categories$.pipe().toPromise();
      const paymentMethods = await this.expenseService.paymentMethods$.pipe().toPromise();

      const backupData: BackupData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        user: user!,
        expenses: expenses || [],
        budgets: budgets || [],
        categories: categories || [],
        paymentMethods: paymentMethods || [],
        metadata: {
          totalExpenses: expenses?.length || 0,
          totalBudgets: budgets?.length || 0,
          exportDate: new Date().toISOString()
        }
      };

      // Save backup to local storage
      this.saveBackupToStorage(backupData);
      
      // Also save to backend if available
      try {
        await this.saveBackupToBackend(backupData).toPromise();
      } catch (error) {
        console.warn('Failed to save backup to backend:', error);
      }

      return backupData;
    } catch (error) {
      console.error('Error creating backup:', error);
      throw error;
    }
  }

  // Restore data from backup
  async restoreFromBackup(backupData: BackupData): Promise<void> {
    try {
      // Validate backup data
      if (!this.validateBackupData(backupData)) {
        throw new Error('Invalid backup data format');
      }

      // Clear existing data
      await this.clearAllData();

      // Restore data
      if (backupData.expenses && backupData.expenses.length > 0) {
        await this.restoreExpenses(backupData.expenses);
      }

      if (backupData.budgets && backupData.budgets.length > 0) {
        await this.restoreBudgets(backupData.budgets);
      }

      // Update user preferences if available
      if (backupData.user.preferences) {
        await this.authService.updateUserPreferences(backupData.user.preferences).toPromise();
      }

      // Refresh services
      this.expenseService.refreshAll();
      this.budgetService.refreshBudgets();
    } catch (error) {
      console.error('Error restoring from backup:', error);
      throw error;
    }
  }

  // Export data in different formats
  exportData(format: 'json' | 'csv' | 'pdf' = 'json'): Observable<string> {
    return new Observable(observer => {
      this.createBackup().then(backupData => {
        try {
          let data: string;
          switch (format.toLowerCase()) {
            case 'csv':
              data = this.generateCSV(backupData);
              break;
            case 'pdf':
              data = this.generatePDF(backupData);
              break;
            case 'json':
            default:
              data = JSON.stringify(backupData, null, 2);
              break;
          }
          observer.next(data);
          observer.complete();
        } catch (error) {
          observer.error(error);
        }
      }).catch(error => {
        observer.error(error);
      });
    });
  }

  // Import data from file
  importData(file: File): Observable<BackupData> {
    return new Observable(observer => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          const backupData: BackupData = JSON.parse(content);
          
          if (this.validateBackupData(backupData)) {
            observer.next(backupData);
            observer.complete();
          } else {
            observer.error(new Error('Invalid backup file format'));
          }
        } catch (error) {
          observer.error(new Error('Failed to parse backup file'));
        }
      };

      reader.onerror = () => {
        observer.error(new Error('Failed to read file'));
      };

      reader.readAsText(file);
    });
  }

  // Get available backups
  getAvailableBackups(): BackupData[] {
    try {
      const backups = localStorage.getItem('expense-tracker-backups');
      return backups ? JSON.parse(backups) : [];
    } catch (error) {
      console.error('Error getting backups:', error);
      return [];
    }
  }

  // Delete backup
  deleteBackup(timestamp: string): void {
    try {
      const backups = this.getAvailableBackups();
      const filteredBackups = backups.filter(backup => backup.timestamp !== timestamp);
      localStorage.setItem('expense-tracker-backups', JSON.stringify(filteredBackups));
    } catch (error) {
      console.error('Error deleting backup:', error);
    }
  }

  // Clear all data
  async clearAllData(): Promise<void> {
    try {
      // Clear expenses
      const expenses = await this.expenseService.expenses$.pipe().toPromise();
      if (expenses) {
        for (const expense of expenses) {
          await this.expenseService.deleteExpense(expense.id!).toPromise();
        }
      }

      // Clear budgets
      const budgets = await this.budgetService.getActiveBudgets().pipe().toPromise();
      if (budgets) {
        for (const budget of budgets) {
          await this.budgetService.deleteBudget(budget.id!).toPromise();
        }
      }

      // Clear local storage
      localStorage.removeItem('expenses');
      localStorage.removeItem('budgets');
      localStorage.removeItem('categories');
      localStorage.removeItem('paymentMethods');
    } catch (error) {
      console.error('Error clearing data:', error);
      throw error;
    }
  }

  // Private methods
  private saveBackupToStorage(backupData: BackupData): void {
    try {
      const backups = this.getAvailableBackups();
      backups.push(backupData);
      
      // Keep only last 10 backups
      if (backups.length > 10) {
        backups.splice(0, backups.length - 10);
      }
      
      localStorage.setItem('expense-tracker-backups', JSON.stringify(backups));
    } catch (error) {
      console.error('Error saving backup to storage:', error);
    }
  }

  private saveBackupToBackend(backupData: BackupData): Observable<any> {
    return this.http.post(`${this.apiUrl}/backup`, backupData).pipe(
      catchError(error => {
        console.error('Error saving backup to backend:', error);
        return of({ success: false });
      })
    );
  }

  private validateBackupData(backupData: any): backupData is BackupData {
    return (
      backupData &&
      backupData.version &&
      backupData.timestamp &&
      backupData.user &&
      backupData.expenses &&
      Array.isArray(backupData.expenses) &&
      backupData.budgets &&
      Array.isArray(backupData.budgets)
    );
  }

  private async restoreExpenses(expenses: Expense[]): Promise<void> {
    for (const expense of expenses) {
      // Remove ID to create new expense
      const { id, ...expenseData } = expense;
      await this.expenseService.addExpense(expenseData).toPromise();
    }
  }

  private async restoreBudgets(budgets: Budget[]): Promise<void> {
    for (const budget of budgets) {
      // Remove ID to create new budget
      const { id, ...budgetData } = budget;
      await this.budgetService.createBudget(budgetData).toPromise();
    }
  }

  private generateCSV(backupData: BackupData): string {
    const headers = ['Date', 'Description', 'Amount', 'Category', 'Payment Method'];
    const rows = backupData.expenses.map(expense => [
      new Date(expense.date).toLocaleDateString(),
      expense.description || '',
      expense.amount.toString(),
      expense.category || '',
      expense.paymentMethod || ''
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    return csvContent;
  }

  private generatePDF(backupData: BackupData): string {
    // Simple PDF generation - in a real app, you'd use a library like jsPDF
    const pdfContent = `
      Expense Tracker - Data Export
      Generated: ${new Date().toLocaleDateString()}
      
      Summary:
      - Total Expenses: ${backupData.metadata.totalExpenses}
      - Total Budgets: ${backupData.metadata.totalBudgets}
      - Export Date: ${backupData.metadata.exportDate}
      
      This is a placeholder for PDF generation.
      In a production app, you would implement proper PDF generation.
    `;
    
    return pdfContent;
  }
}
