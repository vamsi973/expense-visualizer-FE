import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of } from 'rxjs';
import { map, tap, catchError, switchMap } from 'rxjs/operators';
import { throwError } from 'rxjs';

import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Expense, ExpenseCategory, ExpenseFilter, PaymentMethod } from '../shared/models/expense.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ExpenseService {
  private expensesSubject = new BehaviorSubject<Expense[]>([]);
  private categoriesSubject = new BehaviorSubject<ExpenseCategory[]>([]);
  private paymentMethodsSubject = new BehaviorSubject<PaymentMethod[]>([]);

  public expenses$ = this.expensesSubject.asObservable();
  public categories$ = this.categoriesSubject.asObservable();
  public paymentMethods$ = this.paymentMethodsSubject.asObservable();

  public serverUrl = environment.apiUrl;

  // Expose a way to refresh data after auth
  public refreshAll(): void {
    this.loadCategories();
    this.loadPaymentMethods();
    this.loadExpenses().subscribe();
  }

  constructor(private http: HttpClient) {
    this.initializeDefaultData();
  }

  private initializeDefaultData(): void {
    // Load data from the backend
    this.loadCategories();
    this.loadPaymentMethods();
    this.loadExpenses();
  }

  private loadCategories(): void {
    this.http.get<{ success: boolean, data: { categories: any[] } }>(`${this.serverUrl}/categories`)
      .pipe(
        catchError(error => {
          console.error('Error loading categories:', error);
          // Fallback to default categories if API fails
          const defaultCategories: ExpenseCategory[] = [
            { id: '1', name: 'Food & Dining', icon: 'restaurant', color: '#FF6B6B', isDefault: true },
            { id: '2', name: 'Transportation', icon: 'car', color: '#4ECDC4', isDefault: true },
            { id: '3', name: 'Shopping', icon: 'bag', color: '#45B7D1', isDefault: true },
            { id: '4', name: 'Entertainment', icon: 'game-controller', color: '#96CEB4', isDefault: true },
            { id: '5', name: 'Bills & Utilities', icon: 'flash', color: '#FFEAA7', isDefault: true },
            { id: '6', name: 'Healthcare', icon: 'medical', color: '#DDA0DD', isDefault: true },
            { id: '7', name: 'Education', icon: 'school', color: '#98D8C8', isDefault: true },
            { id: '8', name: 'Travel', icon: 'airplane', color: '#F7DC6F', isDefault: true }
          ];
          return of({ success: true, data: { categories: defaultCategories } });
        })
      )
      .subscribe(response => {
        if (response.success && response.data.categories) {
          const mapped = response.data.categories.map(cat => this.mapCategory(cat));
          this.categoriesSubject.next(mapped);
        }
      });
  }

  private loadPaymentMethods(): void {
    this.http.get<{ success: boolean, data: { paymentMethods: any[] } }>(`${this.serverUrl}/payment-methods`)
      .pipe(
        catchError(error => {
          console.error('Error loading payment methods:', error);
          // Fallback to default payment methods if API fails
          const defaultPaymentMethods: PaymentMethod[] = [
            { id: '1', name: 'Cash', type: 'cash', icon: 'cash', isDefault: true },
            { id: '2', name: 'Credit Card', type: 'card', icon: 'card', isDefault: false },
            { id: '3', name: 'Debit Card', type: 'card', icon: 'card', isDefault: false },
            { id: '4', name: 'Bank Transfer', type: 'bank', icon: 'business', isDefault: false },
            { id: '5', name: 'Digital Wallet', type: 'digital', icon: 'phone-portrait', isDefault: false }
          ];
          return of({ success: true, data: { paymentMethods: defaultPaymentMethods } });
        })
      )
      .subscribe(response => {
        if (response.success && response.data.paymentMethods) {
          const mapped = response.data.paymentMethods.map(pm => this.mapPaymentMethod(pm));
          this.paymentMethodsSubject.next(mapped);
        }
      });
  }

  // CRUD Operations
  addExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Observable<Expense> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    return this.http.post<{ success: boolean, data: { expense: Expense } }>(`${this.serverUrl}/expenses`, expense, { headers })
      .pipe(
        map(response => this.mapExpense(response.data.expense)),
        tap(newExpense => {
          const currentExpenses = this.expensesSubject.value;
          const updatedExpenses = [...currentExpenses, newExpense];
          this.expensesSubject.next(updatedExpenses);
        }),
        catchError(error => {
          console.error('Error adding expense:', error);
          throw error;
        })
      );
  }

  updateExpense(id: string, updates: Partial<Expense>): Observable<Expense | null> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    return this.http.put<{ success: boolean, data: { expense: Expense } }>(`${this.serverUrl}/expenses/${id}`, updates, { headers })
      .pipe(
        map(response => this.mapExpense(response.data.expense)),
        tap(updatedExpense => {
          const currentExpenses = this.expensesSubject.value;
          const expenseIndex = currentExpenses.findIndex(exp => (exp as any)._id === id || exp.id === id);

          if (expenseIndex !== -1) {
            const updatedExpenses = [...currentExpenses];
            updatedExpenses[expenseIndex] = updatedExpense;
            this.expensesSubject.next(updatedExpenses);
          }
        }),
        catchError(error => {
          console.error('Error updating expense:', error);
          return of(null);
        })
      );
  }

  deleteExpense(id: string): Observable<boolean> {
    return this.http.delete<{ success: boolean }>(`${this.serverUrl}/expenses/${id}`)
      .pipe(
        map(response => response.success),
        tap(success => {
          if (success) {
            const currentExpenses = this.expensesSubject.value;
            const updatedExpenses = currentExpenses.filter(exp => exp.id !== id);
            this.expensesSubject.next(updatedExpenses);
          }
        }),
        catchError(error => {
          console.error('Error deleting expense:', error);
          return of(false);
        })
      );
  }

  getExpense(id: string): Observable<Expense | null> {
    return this.http.get<{ success: boolean, data: { expense: Expense } }>(`${this.serverUrl}/expenses/${id}`)
      .pipe(
        map(response => this.mapExpense(response.data.expense)),
        catchError(error => {
          console.error('Error getting expense:', error);
          // Fallback to local data if API fails
          const expense = this.expensesSubject.value.find(exp => (exp as any)._id === id || exp.id === id);
          return of(expense || null);
        })
      );
  }

  getExpenses(filter?: ExpenseFilter): Observable<Expense[]> {
    // If no filter, return all expenses from the API
    if (!filter) {
      return this.loadExpenses();
    }

    // Build query parameters for filtering
    let params = new HttpParams();
    if (filter.startDate) params = params.set('startDate', filter.startDate.toISOString());
    if (filter.endDate) params = params.set('endDate', filter.endDate.toISOString());
    if (filter.categories) params = params.set('categories', filter.categories.join(','));
    if (filter.minAmount) params = params.set('minAmount', filter.minAmount.toString());
    if (filter.maxAmount) params = params.set('maxAmount', filter.maxAmount.toString());
    if (filter.tags) params = params.set('tags', filter.tags.join(','));
    if (filter.paymentMethods) params = params.set('paymentMethods', filter.paymentMethods.join(','));
    if (filter.isShared !== undefined) params = params.set('isShared', filter.isShared.toString());
    if (filter.isRecurring !== undefined) params = params.set('isRecurring', filter.isRecurring.toString());

    return this.http.get<{ success: boolean, data: { expenses: any[] } }>(`${this.serverUrl}/expenses`, { params })
      .pipe(
        map(response => response.data.expenses.map(exp => this.mapExpense(exp))),
        tap(expenses => {
          // Update the local cache with the filtered results
          // Note: This might not be the complete list of expenses, just the filtered ones
          this.expensesSubject.next(expenses);
        }),
        catchError(error => {
          console.error('Error getting expenses with filter:', error);
          // Fallback to local filtering if API fails
          let expenses = this.expensesSubject.value;
          if (filter) {
            expenses = this.applyFilter(expenses, filter);
          }
          return of(expenses);
        })
      );
  }

  // Filtering and Analytics
  private applyFilter(expenses: Expense[], filter: ExpenseFilter): Expense[] {
    return expenses.filter(expense => {
      if (filter.startDate && expense.date < filter.startDate) return false;
      if (filter.endDate && expense.date > filter.endDate) return false;
      if (filter.categories && !filter.categories.includes(expense.category)) return false;
      if (filter.minAmount && expense.amount < filter.minAmount) return false;
      if (filter.maxAmount && expense.amount > filter.maxAmount) return false;
      if (filter.tags && !filter.tags.some(tag => expense.tags.includes(tag))) return false;
      if (filter.paymentMethods && !filter.paymentMethods.includes(expense.paymentMethod)) return false;
      if (filter.isShared !== undefined && expense.isShared !== filter.isShared) return false;
      if (filter.isRecurring !== undefined && expense.isRecurring !== filter.isRecurring) return false;
      return true;
    });
  }

  getExpensesByMonth(year: number, month: number): Observable<Expense[]> {
    return this.http
      .get<{ success: boolean; data: { expenses: any[] } }>(`${this.serverUrl}/expenses/month/${year}/${month + 1}`)
      .pipe(map(res => res.data.expenses.map(exp => this.mapExpense(exp))));
  }

  getTotalExpenses(filter?: ExpenseFilter): Observable<number> {
    return this.getExpenses(filter).pipe(
      map(expenses => expenses.reduce((total, expense) => total + expense.amount, 0))
    );
  }

  getExpensesByCategory(filter?: ExpenseFilter): Observable<{ [category: string]: number }> {
    return this.getExpenses(filter).pipe(
      map(expenses => {
        const categoryTotals: { [category: string]: number } = {};
        expenses.forEach(expense => {
          categoryTotals[expense.category] = (categoryTotals[expense.category] || 0) + expense.amount;
        });
        return categoryTotals;
      })
    );
  }

  // Categories and Payment Methods
  addCategory(category: Omit<ExpenseCategory, 'id'>): Observable<ExpenseCategory> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    return this.http.post<{ success: boolean, data: { category: any } }>(`${this.serverUrl}/categories`, category, { headers })
      .pipe(
        map(response => this.mapCategory(response.data.category)),
        tap(newCategory => {
          const currentCategories = this.categoriesSubject.value;
          const updatedCategories = [...currentCategories, newCategory];
          this.categoriesSubject.next(updatedCategories);
        }),
        catchError(error => {
          console.error('Error adding category:', error);
          // Fallback to local operation if API fails
          const newCategory: ExpenseCategory = {
            ...category,
            id: this.generateId()
          };
          const currentCategories = this.categoriesSubject.value;
          const updatedCategories = [...currentCategories, newCategory];
          this.categoriesSubject.next(updatedCategories);
          return of(newCategory);
        })
      );
  }

  addPaymentMethod(paymentMethod: Omit<PaymentMethod, 'id'>): Observable<PaymentMethod> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    return this.http.post<{ success: boolean, data: { paymentMethod: any } }>(`${this.serverUrl}/payment-methods`, paymentMethod, { headers })
      .pipe(
        map(response => this.mapPaymentMethod(response.data.paymentMethod)),
        tap(newPaymentMethod => {
          const currentPaymentMethods = this.paymentMethodsSubject.value;
          const updatedPaymentMethods = [...currentPaymentMethods, newPaymentMethod];
          this.paymentMethodsSubject.next(updatedPaymentMethods);
        }),
        catchError(error => {
          console.error('Error adding payment method:', error);
          // Fallback to local operation if API fails
          const newPaymentMethod: PaymentMethod = {
            ...paymentMethod,
            id: this.generateId()
          };
          const currentPaymentMethods = this.paymentMethodsSubject.value;
          const updatedPaymentMethods = [...currentPaymentMethods, newPaymentMethod];
          this.paymentMethodsSubject.next(updatedPaymentMethods);
          return of(newPaymentMethod);
        })
      );
  }

  // Auto-categorization
  suggestCategory(description: string): Observable<string | null> {
    const keywords: { [key: string]: string } = {
      'restaurant': 'Food & Dining',
      'cafe': 'Food & Dining',
      'food': 'Food & Dining',
      'meal': 'Food & Dining',
      'uber': 'Transportation',
      'taxi': 'Transportation',
      'gas': 'Transportation',
      'fuel': 'Transportation',
      'shopping': 'Shopping',
      'store': 'Shopping',
      'mall': 'Shopping',
      'movie': 'Entertainment',
      'cinema': 'Entertainment',
      'game': 'Entertainment',
      'electricity': 'Bills & Utilities',
      'water': 'Bills & Utilities',
      'internet': 'Bills & Utilities',
      'doctor': 'Healthcare',
      'hospital': 'Healthcare',
      'medicine': 'Healthcare',
      'school': 'Education',
      'university': 'Education',
      'course': 'Education',
      'flight': 'Travel',
      'hotel': 'Travel',
      'vacation': 'Travel'
    };

    const lowerDescription = description.toLowerCase();
    for (const [keyword, category] of Object.entries(keywords)) {
      if (lowerDescription.includes(keyword)) {
        return of(category);
      }
    }

    return of(null);
  }

  // Load data from backend
  private loadExpenses(): Observable<Expense[]> {
    return this.http.get<{ success: boolean, data: { expenses: Expense[], pagination: any } }>(`${this.serverUrl}/expenses`)
      .pipe(
        map(response => response.data.expenses.map(exp => this.mapExpense(exp))),
        tap(expenses => {
          this.expensesSubject.next(expenses);
        }),
        catchError(error => {
          console.error('Error loading expenses from API:', error);
          // Fallback to local storage if API fails
          try {
            const stored = localStorage.getItem('expenses');
            if (stored) {
              const expenses = JSON.parse(stored).map((exp: any) => ({
                ...exp,
                date: new Date(exp.date),
                createdAt: new Date(exp.createdAt),
                updatedAt: new Date(exp.updatedAt),
                reminderDate: exp.reminderDate ? new Date(exp.reminderDate) : undefined
              }));
              this.expensesSubject.next(expenses);
              return of(expenses);
            }
          } catch (storageError) {
            console.error('Error loading expenses from storage:', storageError);
          }
          return of([]);
        })
      );
  }
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  private mapExpense(exp: any): Expense {
    const mapped: any = {
      ...exp,
      id: exp.id || exp._id || exp.id,
      date: new Date(exp.date),
      createdAt: new Date(exp.createdAt),
      updatedAt: new Date(exp.updatedAt),
      reminderDate: exp.reminderDate ? new Date(exp.reminderDate) : undefined,
    };
    return mapped as Expense;
  }

  private mapCategory(cat: any): ExpenseCategory {
    return {
      id: cat.id || cat._id || cat.id,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      budget: cat.budget,
      isDefault: !!cat.isDefault,
    } as ExpenseCategory;
  }

  private mapPaymentMethod(pm: any): PaymentMethod {
    return {
      id: pm.id || pm._id || pm.id,
      name: pm.name,
      type: pm.type,
      icon: pm.icon,
      isDefault: !!pm.isDefault,
    } as PaymentMethod;
  }
}