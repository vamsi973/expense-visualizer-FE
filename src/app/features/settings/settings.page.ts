import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { Observable } from 'rxjs';
import { take } from 'rxjs/operators';
import { User, UserPreferences } from '../../shared/models/user.model';
import { AuthService } from 'src/app/services/auth.service';
import { NotificationService } from 'src/app/services/notification.service';
import { DataManagementService, BackupData } from 'src/app/services/data-management.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class SettingsPage implements OnInit {
  currentUser$: Observable<User | null>;
  userPreferences$: Observable<UserPreferences>;

  // Settings sections
  showProfileSection = true;
  showNotificationSection = true;
  showAppSection = true;
  showDataSection = true;

  // Form data
  profileData = {
    displayName: '',
    email: '',
    photoURL: ''
  };

  notificationSettings = {
    billReminders: true,
    budgetAlerts: true,
    sharedExpenses: true,
    systemNotifications: true,
    reminderTime: '09:00',
    frequency: 'daily' as 'immediate' | 'daily' | 'weekly'
  };

  appSettings = {
    theme: 'light' as 'light' | 'dark' | 'auto',
    currency: 'USD',
    language: 'en',
    biometricAuth: false,
    locationTracking: false,
    autoCategorization: true
  };

  dataSettings = {
    dataSync: true,
    backupFrequency: 'weekly' as 'daily' | 'weekly' | 'monthly',
    exportFormat: 'CSV'
  };

  // Available backups
  availableBackups: BackupData[] = [];
  
  minTime: string = '00:00';
  maxTime: string = '23:59';

  constructor(
    private authService: AuthService,
    private notificationService: NotificationService,
    private dataManagementService: DataManagementService,
    private alertController: AlertController,
    private toastController: ToastController
  ) {
    this.currentUser$ = this.authService.currentUser$;
    this.userPreferences$ = this.authService.getUserPreferences();
  }

  ngOnInit() {
    this.loadUserData();
    this.loadNotificationSettings();
    this.loadAvailableBackups();
  }

  private async loadUserData(): Promise<void> {
    try {
      const user = await this.currentUser$.pipe(take(1)).toPromise();
      const preferences = await this.userPreferences$.pipe(take(1)).toPromise();

      if (user) {
        this.profileData = {
          displayName: user.displayName || '',
          email: user.email || '',
          photoURL: user.photoURL || ''
        };
      }

      if (preferences) {
        this.appSettings = {
          theme: preferences.defaultCurrency ? 'light' : 'light',
          currency: preferences.defaultCurrency || 'USD',
          language: 'en',
          biometricAuth: preferences.biometricAuth || false,
          locationTracking: preferences.locationTracking || false,
          autoCategorization: preferences.autoCategorization || true
        };

        this.dataSettings = {
          dataSync: preferences.dataSync || true,
          backupFrequency: preferences.backupFrequency || 'weekly',
          exportFormat: 'CSV'
        };
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  }

  private async loadNotificationSettings(): Promise<void> {
    try {
      const settings = await this.notificationService.getNotificationSettings().pipe(take(1)).toPromise();
      if (settings) {
        this.notificationSettings = {
          billReminders: settings.billReminders ?? true,
          budgetAlerts: settings.budgetAlerts ?? true,
          sharedExpenses: settings.sharedExpenses ?? true,
          systemNotifications: settings.systemNotifications ?? true,
          reminderTime: settings.reminderTime || '09:00',
          frequency: settings.frequency || 'daily'
        };
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  }

  private loadAvailableBackups(): void {
    this.availableBackups = this.dataManagementService.getAvailableBackups();
  }

  // Profile Management
  async updateProfile(): Promise<void> {
    try {
      const updates = {
        displayName: this.profileData.displayName,
        email: this.profileData.email,
        photoURL: this.profileData.photoURL
      };

      await this.authService.updateProfile(updates).toPromise();
      this.showToast('Profile updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating profile:', error);
      this.showToast('Error updating profile. Please try again.', 'danger');
    }
  }

  async changeProfilePicture(): Promise<void> {
    // TODO: Implement image picker
    this.showToast('Profile picture change coming soon!', 'info');
  }

  // Notification Settings
  async updateNotificationSettings(): Promise<void> {
    try {
      const settings = {
        billReminders: this.notificationSettings.billReminders,
        budgetAlerts: this.notificationSettings.budgetAlerts,
        sharedExpenses: this.notificationSettings.sharedExpenses,
        systemNotifications: this.notificationSettings.systemNotifications,
        reminderTime: this.notificationSettings.reminderTime,
        frequency: this.notificationSettings.frequency
      };
    
      await this.notificationService.updateNotificationSettings(settings).toPromise();
      this.showToast('Notification settings updated!', 'success');
    } catch (error) {
      console.error('Error updating notification settings:', error);
      this.showToast('Error updating notification settings.', 'danger');
    }
  }

  async testNotification(): Promise<void> {
    try {
      await this.notificationService.scheduleNotification({
        id: Date.now(),
        title: 'Test Notification',
        body: 'This is a test notification from your expense tracker app!',
        extra: { type: 'test' }
      });
      this.showToast('Test notification sent!', 'success');
    } catch (error) {
      console.error('Error sending test notification:', error);
      this.showToast('Error sending test notification.', 'danger');
    }
  }

  // App Settings
  async updateAppSettings(): Promise<void> {
    try {
      const preferences: Partial<UserPreferences> = {
        defaultCurrency: this.appSettings.currency,
        biometricAuth: this.appSettings.biometricAuth,
        locationTracking: this.appSettings.locationTracking,
        autoCategorization: this.appSettings.autoCategorization
      };

      await this.authService.updateUserPreferences(preferences).toPromise();
      this.showToast('App settings updated!', 'success');
    } catch (error) {
      console.error('Error updating app settings:', error);
      this.showToast('Error updating app settings.', 'danger');
    }
  }

  async changeTheme(): Promise<void> {
    // TODO: Implement theme switching
    this.showToast('Theme change coming soon!', 'info');
  }

  async toggleBiometricAuth(): Promise<void> {
    if (this.appSettings.biometricAuth) {
      const alert = await this.alertController.create({
        header: 'Enable Biometric Auth',
        message: 'This will allow you to unlock the app using your fingerprint or face ID.',
        buttons: [
          { text: 'Cancel', role: 'cancel' },
          {
            text: 'Enable',
            handler: () => {
              this.appSettings.biometricAuth = true;
              this.updateAppSettings();
            }
          }
        ]
      });
      await alert.present();
    } else {
      this.appSettings.biometricAuth = false;
      this.updateAppSettings();
    }
  }

  // Data Management
  async exportData(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Export Data',
      message: 'Choose export format:',
      inputs: [
        {
          type: 'radio',
          label: 'CSV',
          value: 'CSV',
          checked: this.dataSettings.exportFormat === 'CSV'
        },
        {
          type: 'radio',
          label: 'JSON',
          value: 'JSON',
          checked: this.dataSettings.exportFormat === 'JSON'
        },
        {
          type: 'radio',
          label: 'PDF',
          value: 'PDF',
          checked: this.dataSettings.exportFormat === 'PDF'
        }
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Export',
          handler: (data) => {
            this.performDataExport(data);
          }
        }
      ]
    });
    await alert.present();
  }

  private async performDataExport(format: string): Promise<void> {
    try {
      const formatMap = { 'CSV': 'csv', 'JSON': 'json', 'PDF': 'pdf' };
      const exportFormat = formatMap[format as keyof typeof formatMap] as 'csv' | 'json' | 'pdf';
      
      const data = await this.dataManagementService.exportData(exportFormat).toPromise();
      
      if (!data) {
        this.showToast('No data available to export.', 'warning');
        return;
      }
      
      // Create and download file
      const blob = new Blob([data], { type: 'text/plain' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expense-tracker-export-${new Date().toISOString().split('T')[0]}.${exportFormat}`;
      a.click();
      window.URL.revokeObjectURL(url);
      
      this.showToast(`Data exported as ${format}!`, 'success');
    } catch (error) {
      console.error('Error exporting data:', error);
      this.showToast('Error exporting data.', 'danger');
    }
  }

  async backupData(): Promise<void> {
    try {
      const alert = await this.alertController.create({
        header: 'Create Backup',
        message: 'This will create a backup of all your data. Continue?',
        buttons: [
          { text: 'Cancel', role: 'cancel' },
          {
            text: 'Create Backup',
            handler: async () => {
              try {
                await this.dataManagementService.createBackup();
                this.loadAvailableBackups(); // Refresh backup list
                this.showToast('Data backup completed!', 'success');
              } catch (error) {
                console.error('Error creating backup:', error);
                this.showToast('Error creating backup.', 'danger');
              }
            }
          }
        ]
      });
      await alert.present();
    } catch (error) {
      console.error('Error backing up data:', error);
      this.showToast('Error backing up data.', 'danger');
    }
  }

  async restoreData(): Promise<void> {
    if (this.availableBackups.length === 0) {
      this.showToast('No backups available. Please create a backup first.', 'warning');
      return;
    }

    const alert = await this.alertController.create({
      header: 'Restore Data',
      message: 'This will replace all current data with the selected backup. Are you sure?',
      inputs: this.availableBackups.map(backup => ({
        type: 'radio',
        label: `${new Date(backup.timestamp).toLocaleString()} (${backup.metadata.totalExpenses} expenses, ${backup.metadata.totalBudgets} budgets)`,
        value: backup.timestamp,
        checked: false
      })),
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Restore',
          role: 'destructive',
          handler: async (data) => {
            try {
              const selectedBackup = this.availableBackups.find(backup => backup.timestamp === data);
              if (selectedBackup) {
                await this.dataManagementService.restoreFromBackup(selectedBackup);
                this.showToast('Data restored successfully!', 'success');
                // Refresh the page to show restored data
                window.location.reload();
              }
            } catch (error) {
              console.error('Error restoring data:', error);
              this.showToast('Error restoring data.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async clearAllData(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Clear All Data',
      message: 'This will permanently delete all your expense data. This action cannot be undone. Are you sure?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Clear All Data',
          role: 'destructive',
          handler: async () => {
            try {
              await this.dataManagementService.clearAllData();
              this.showToast('All data cleared!', 'success');
              // Refresh the page
              window.location.reload();
            } catch (error) {
              console.error('Error clearing data:', error);
              this.showToast('Error clearing data.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  // Account Management
  async changePassword(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Change Password',
      inputs: [
        {
          type: 'password',
          placeholder: 'Current Password',
          name: 'currentPassword'
        },
        {
          type: 'password',
          placeholder: 'New Password',
          name: 'newPassword'
        },
        {
          type: 'password',
          placeholder: 'Confirm New Password',
          name: 'confirmPassword'
        }
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Change Password',
          handler: async (data) => {
            if (data.newPassword === data.confirmPassword) {
              try {
                await this.authService.changePassword(data.currentPassword, data.newPassword).toPromise();
                this.showToast('Password changed successfully!', 'success');
              } catch (error) {
                console.error('Error changing password:', error);
                this.showToast('Error changing password. Please check your current password.', 'danger');
              }
            } else {
              this.showToast('Passwords do not match!', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async deleteAccount(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Delete Account',
      message: 'This will permanently delete your account and all associated data. This action cannot be undone. Are you sure?',
      inputs: [
        {
          type: 'password',
          placeholder: 'Enter your password to confirm',
          name: 'password'
        }
      ],
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete Account',
          role: 'destructive',
          handler: async (data) => {
            try {
              await this.authService.deleteAccount(data.password).toPromise();
              this.showToast('Account deleted successfully!', 'success');
            } catch (error) {
              console.error('Error deleting account:', error);
              this.showToast('Error deleting account. Please check your password.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async signOut(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Sign Out',
      message: 'Are you sure you want to sign out?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Sign Out',
          handler: async () => {
            try {
              this.authService.signOut();
              this.showToast('Signed out successfully!', 'success');
            } catch (error) {
              console.error('Error signing out:', error);
              this.showToast('Error signing out.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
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

  // Toggle sections
  toggleSection(section: string): void {
    switch (section) {
      case 'profile':
        this.showProfileSection = !this.showProfileSection;
        break;
      case 'notifications':
        this.showNotificationSection = !this.showNotificationSection;
        break;
      case 'app':
        this.showAppSection = !this.showAppSection;
        break;
      case 'data':
        this.showDataSection = !this.showDataSection;
        break;
    }
  }
} 