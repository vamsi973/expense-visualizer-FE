export interface User {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  currency: string;
  timezone: string;
  language: string;
  theme: 'light' | 'dark' | 'auto';
  notifications: NotificationSettings;
  preferences?: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationSettings {
  billReminders: boolean;
  budgetAlerts: boolean;
  sharedExpenses: boolean;
  systemNotifications: boolean;
  reminderTime: string; // HH:mm format
  frequency: 'immediate' | 'daily' | 'weekly';
}

export interface UserPreferences {
  defaultCurrency: string;
  defaultPaymentMethod?: string;
  defaultCategories: string[];
  autoCategorization: boolean;
  locationTracking: boolean;
  biometricAuth: boolean;
  dataSync: boolean;
  backupFrequency: 'daily' | 'weekly' | 'monthly';
} 