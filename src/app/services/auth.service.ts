import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of, throwError } from 'rxjs';
import { map, tap, catchError, switchMap } from 'rxjs/operators';
import { User, UserPreferences } from './../shared/models/user.model';
import { StorageService } from './storage.service';
import { ExpenseService } from './expense.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  private userPreferencesSubject = new BehaviorSubject<UserPreferences | null>(null);

  public currentUser$ = this.currentUserSubject.asObservable();
  public userPreferences$ = this.userPreferencesSubject.asObservable();
  public serverUrl = `${environment.apiUrl}/auth`

  constructor(
    private http: HttpClient,
    private storage: StorageService, // Ensure this is always required, not optional
    private expenseService: ExpenseService,
    private router: Router
  ) {
    this.loadUserFromStorage();
  }

  // Authentication methods
  signIn(email: string, password: string): Observable<User> {
    return this.http.post<{ success: boolean, message: string, data: { user: User, token: string } }>(`${this.serverUrl}/login`, { email, password })
      .pipe(
        tap(response => {
          // Check if the response contains 'data', and if it does, extract 'user' and 'token'
          if (response && response.data && response.data.user && response.data.token) {
            const { user, token } = response.data;  // Extract user and token from 'data'
            console.log(response, 334); // Log full response for debugging
            console.log(user, 333); // Log user object
            console.log(token, 333); // Log token

            // Update the current user and store the token
            this.currentUserSubject.next(user);
            this.userPreferencesSubject.next((user as any).preferences || null);
            this.saveUserToStorage(user);
            this.storage.set('token', token);
            localStorage.setItem('token', token);
            // After successful auth, refresh data from backend
            this.expenseService.refreshAll();
          } else {
            console.error('Invalid response structure:', response);
          }
        }),
        map(response => response.data.user),  // Extract user from 'data' field
        catchError(error => {
          console.error('Login error:', error);
          throw error;  // Rethrow the error
        })
      );
  }

  signUp(email: string, password: string, displayName: string): Observable<User> {
    const userData = {
      email,
      password,
      displayName,
      currency: 'USD',
      timezone: 'UTC',
      language: 'en',
      theme: 'light',
      notifications: {
        billReminders: true,
        budgetAlerts: true,
        sharedExpenses: true,
        systemNotifications: true,
        reminderTime: '09:00',
        frequency: 'daily'
      }
    };

    return this.http.post<{ success: boolean, message: string, data: { user: User, token: string } }>(`${this.serverUrl}/register`, userData)
      .pipe(
        tap(response => {
          const { user, token } = response.data;
          this.currentUserSubject.next(user);
          this.userPreferencesSubject.next((user as any).preferences || null);
          this.saveUserToStorage(user);
          this.storage.set('token', token);
          localStorage.setItem('token', token);
          // After successful registration, refresh data from backend
          this.expenseService.refreshAll();
        }),
        map(response => response.data.user),
        catchError(error => {
          console.error('Registration error:', error);
          throw error;
        })
      );
  }

  signOut(): Observable<void> {
    // Backend has no logout endpoint; clear client state
    this.clearUserData();
    return of(void 0);
  }

  private clearUserData(): void {
    this.currentUserSubject.next(null);
    this.userPreferencesSubject.next(null);
    localStorage.removeItem('currentUser');
    localStorage.removeItem('userPreferences');
    localStorage.removeItem('token');
    this.storage.remove('currentUser');
    this.storage.remove('userPreferences');
    this.storage.remove('token');
    this.storage.remove('user');
    this.router.navigate(['']);
  }

  getCurrentUser(): Observable<User | null> {
    return of(this.currentUserSubject.value);
  }

  isAuthenticated(): Observable<boolean> {
    return this.currentUser$.pipe(
      map(user => user !== null)
    );
  }

  // User preferences
  updateUserPreferences(preferences: Partial<UserPreferences>): Observable<UserPreferences> {
    return this.http
      .put<{ success: boolean; message: string }>(`${environment.apiUrl}/users/preferences`, preferences)
      .pipe(
        tap(() => {
          const currentPreferences = this.userPreferencesSubject.value || this.getDefaultPreferences();
          const updatedPreferences = { ...currentPreferences, ...preferences } as UserPreferences;
          this.userPreferencesSubject.next(updatedPreferences);
          this.saveUserPreferencesToStorage(updatedPreferences);
        }),
        map(() => this.userPreferencesSubject.value as UserPreferences)
      );
  }

  getUserPreferences(): Observable<UserPreferences> {
    return of(this.userPreferencesSubject.value || this.getDefaultPreferences());
  }

  private getDefaultPreferences(): UserPreferences {
    return {
      defaultCurrency: 'USD',
      defaultPaymentMethod: undefined,
      defaultCategories: ['Food & Dining', 'Transportation', 'Shopping'],
      autoCategorization: true,
      locationTracking: false,
      biometricAuth: false,
      dataSync: true,
      backupFrequency: 'weekly'
    };
  }

  // Profile management
  updateProfile(updates: Partial<User>): Observable<User | null> {
    const currentUser = this.currentUserSubject.value;
    if (!currentUser) {
      return of(null);
    }

    return this.http
      .put<{ success: boolean; message: string; data: { user: User } }>(`${environment.apiUrl}/users/profile`, updates)
      .pipe(
        map(res => res.data.user),
        tap(user => {
          this.currentUserSubject.next(user);
          this.userPreferencesSubject.next((user as any).preferences || this.userPreferencesSubject.value);
          this.saveUserToStorage(user);
        })
      );
  }

  updateProfilePicture(fileOrUrl: File | string): Observable<User | null> {
    if (typeof fileOrUrl === 'string') {
      return this.updateProfile({ photoURL: fileOrUrl });
    }
    const form = new FormData();
    form.append('image', fileOrUrl);
    return this.http
      .post<{ success: boolean; message: string; data: { url: string } }>(`${environment.apiUrl}/uploads/profile-picture`, form)
      .pipe(switchMap(res => this.updateProfile({ photoURL: res.data.url })));
  }

  // Account Management
  changePassword(currentPassword: string, newPassword: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`${this.serverUrl}/change-password`, {
      currentPassword,
      newPassword
    });
  }

  forgotPassword(email: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`${this.serverUrl}/forgot-password`, { email });
  }

  deleteAccount(password: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`${environment.apiUrl}/users/delete-account`, { password })
      .pipe(
        tap(() => {
          // Clear user data after successful deletion
          this.clearUserData();
        })
      );
  }

  // Storage operations
  private loadUserFromStorage(): void {
    // Try to get token first
    const token = localStorage.getItem('token');

    if (token) {
      // If we have a token, try to get the current user from the API
      this.http.get<{ success: boolean, message: string, data: { user: User } }>(`${this.serverUrl}/me`)
        .pipe(
          catchError(error => {
            console.error('Error loading user from API:', error);
            // Fallback to storage if API fails
            return throwError(() => new Error('Failed to load user from API'));
          })
        )
        .subscribe({
          next: (response) => {
            let user: User | null = null;

            if ('success' in response && response.success && response.data) {
              // Response from API
              user = response.data.user;
            } else if (response.success) {
              // Response from storage
              user = response.data.user as User;
            }

            if (user) {
              this.currentUserSubject.next(user);
              this.userPreferencesSubject.next((user as any).preferences || null);
            }
          },
          error: (error) => {
            console.error('Error in user API call:', error);
            // Fallback to local storage
            this.loadUserFromLocalStorage();
          }
        });
    } else {
      // No token, just try storage
      this.loadUserFromLocalStorage();
    }
  }

  private loadUserFromLocalStorage(): void {
    try {
      const currentUser = localStorage.getItem('currentUser');
      if (currentUser) {
        const user = JSON.parse(currentUser);
        this.currentUserSubject.next(user);
        
        // Load preferences from local storage
        const userPreferences = localStorage.getItem('userPreferences');
        if (userPreferences) {
          this.userPreferencesSubject.next(JSON.parse(userPreferences));
        }
      }
    } catch (error) {
      console.error('Error loading user from local storage:', error);
    }
  }

  private saveUserToStorage(user: User): void {
    try {
      localStorage.setItem('currentUser', JSON.stringify(user));
    } catch (error) {
      console.error('Error saving user to storage:', error);
    }
  }

  private saveUserPreferencesToStorage(preferences: UserPreferences): void {
    try {
      localStorage.setItem('userPreferences', JSON.stringify(preferences));
    } catch (error) {
      console.error('Error saving user preferences to storage:', error);
    }
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}