import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of, throwError } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { User, UserPreferences } from './../shared/models/user.model';
import { StorageService } from './storage.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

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
    private storage: StorageService // Ensure this is always required, not optional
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
            this.saveUserToStorage(user);
            this.storage.set('token', token);
            localStorage.setItem('token', token);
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

    return this.http.post<{ user: User, token: string }>(`${this.serverUrl}/register`, userData)
      .pipe(
        tap(response => {
          const { user, token } = response;
          this.currentUserSubject.next(user);
          this.saveUserToStorage(user);
          this.storage.set('token', token);
          localStorage.setItem('token', token);
        }),
        map(response => response.user),
        catchError(error => {
          console.error('Registration error:', error);
          throw error;
        })
      );
  }

  signOut(): Observable<void> {
    // Get the token before clearing it
    const token = localStorage.getItem('token');

    // Call the logout endpoint if we have a token
    if (token) {
      return this.http.post<{ success: boolean }>(`${this.serverUrl}/logout`, {})
        .pipe(
          tap(() => {
            // Clear user data from state and storage regardless of API response
            this.clearUserData();
          }),
          map(() => void 0),
          catchError(error => {
            console.error('Error during logout:', error);
            // Still clear user data even if API call fails
            this.clearUserData();
            return of(void 0);
          })
        );
    } else {
      // No token, just clear local data
      this.clearUserData();
      return of(void 0);
    }
  }

  private clearUserData(): void {
    // Clear user data from state and storage
    this.currentUserSubject.next(null);
    this.userPreferencesSubject.next(null);
    localStorage.removeItem('currentUser');
    localStorage.removeItem('userPreferences');
    localStorage.removeItem('token');
    this.storage.remove('currentUser');
    this.storage.remove('userPreferences');
    this.storage.remove('token');
    this.storage.remove('user');
  }

  getCurrentUser(): Observable<User | null> {
    return of(this.currentUserSubject.value);
  }

  isAuthenticated(): Observable<boolean> {
    console.log(new Error().stack);
    this.currentUser$.subscribe(user => {
      console.log("string user", user);
    })
    return this.currentUser$.pipe(
      // tap(user => console.log('Current user:', user)),
      map(user => {
        
        return user !== null})
    );
  }

  // User preferences
  updateUserPreferences(preferences: Partial<UserPreferences>): Observable<UserPreferences> {
    const currentPreferences = this.userPreferencesSubject.value || this.getDefaultPreferences();
    const updatedPreferences = { ...currentPreferences, ...preferences };

    this.userPreferencesSubject.next(updatedPreferences);
    this.saveUserPreferencesToStorage(updatedPreferences);

    return of(updatedPreferences);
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

    const updatedUser = {
      ...currentUser,
      ...updates,
      updatedAt: new Date()
    };

    this.currentUserSubject.next(updatedUser);
    this.saveUserToStorage(updatedUser);
    return of(updatedUser);
  }

  updateProfilePicture(photoURL: string): Observable<User | null> {
    return this.updateProfile({ photoURL });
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
            return throwError(() => new Error('Something went wrong'));
          })
        )
        .subscribe(response => {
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
          }
        });
    } else {
      // No token, just try storage
      if (this.storage) {
        this.storage.get('currentUser').then(user => {
          if (user) {
            this.currentUserSubject.next(user);
          }
        });
      }
    }

    // Load preferences
    if (this.storage) {
      // this.storage!.get('userPreferences').then(prefs => {
      //   if (prefs) {
      //     this.userPreferencesSubject.next(prefs);
      //   }
      // });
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