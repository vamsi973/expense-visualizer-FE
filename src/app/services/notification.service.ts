import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, tap, map } from 'rxjs/operators';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface NotificationData {
  id: number;
  title: string;
  body: string;
  schedule?: {
    at: Date;
  };
  sound?: string;
  attachments?: any[];
  actionTypeId?: string;
  extra?: any;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private apiUrl = `${environment.apiUrl}/notifications`;
  private settingUrl = `${environment.apiUrl}/settings`;

  constructor(private http: HttpClient) {
    this.initializeNotifications();
  }

  private async initializeNotifications(): Promise<void> {
    try {
      // Request permission for local notifications
      const permission = await LocalNotifications.requestPermissions();
      console.log('Local notification permission:', permission);

      // Request permission for push notifications
      const pushPermission = await PushNotifications.requestPermissions();
      console.log('Push notification permission:', pushPermission);

      // Listen for notification events
      this.setupNotificationListeners();
    } catch (error) {
      console.error('Error initializing notifications:', error);
    }
  }

  private setupNotificationListeners(): void {
    // Local notification listeners
    LocalNotifications.addListener('localNotificationReceived', (notification) => {
      console.log('Local notification received:', notification);
    });

    LocalNotifications.addListener('localNotificationActionPerformed', (notificationAction) => {
      console.log('Local notification action performed:', notificationAction);
    });

    // Push notification listeners
    PushNotifications.addListener('registration', (token) => {
      console.log('Push registration success:', token.value);
    });

    PushNotifications.addListener('registrationError', (error) => {
      console.error('Push registration failed:', error);
    });

    PushNotifications.addListener('pushNotificationReceived', (notification) => {
      console.log('Push notification received:', notification);
    });

    PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
      console.log('Push notification action performed:', notification);
    });
  }

  // Local Notifications
  async scheduleNotification(notification: NotificationData): Promise<void> {
    try {
      await LocalNotifications.schedule({
        notifications: [{
          id: notification.id,
          title: notification.title,
          body: notification.body,
          schedule: notification.schedule,
          sound: notification.sound,
          attachments: notification.attachments,
          actionTypeId: notification.actionTypeId,
          extra: notification.extra
        }]
      });
    } catch (error) {
      console.error('Error scheduling notification:', error);
    }
  }

  async scheduleBillReminder(expenseId: string, amount: number, dueDate: Date, description: string): Promise<void> {
    const notification: NotificationData = {
      id: this.generateNotificationId(),
      title: 'Bill Reminder',
      body: `Your ${description} bill of $${amount} is due soon!`,
      schedule: {
        at: dueDate
      },
      extra: {
        expenseId,
        type: 'bill_reminder'
      }
    };

    await this.scheduleNotification(notification);
  }

  async scheduleBudgetAlert(category: string, currentAmount: number, budgetLimit: number): Promise<void> {
    const notification: NotificationData = {
      id: this.generateNotificationId(),
      title: 'Budget Alert',
      body: `You've spent $${currentAmount} on ${category}. Your budget limit is $${budgetLimit}.`,
      extra: {
        category,
        type: 'budget_alert'
      }
    };

    await this.scheduleNotification(notification);
  }

  async scheduleSharedExpenseReminder(expenseId: string, amount: number, participants: string[]): Promise<void> {
    const notification: NotificationData = {
      id: this.generateNotificationId(),
      title: 'Shared Expense Reminder',
      body: `You have a pending shared expense of $${amount} with ${participants.length} people.`,
      extra: {
        expenseId,
        type: 'shared_expense'
      }
    };

    await this.scheduleNotification(notification);
  }

  async cancelNotification(notificationId: number): Promise<void> {
    try {
      await LocalNotifications.cancel({
        notifications: [{ id: notificationId }]
      });
    } catch (error) {
      console.error('Error canceling notification:', error);
    }
  }

  async cancelAllNotifications(): Promise<void> {
    try {
      await LocalNotifications.cancel({
        notifications: []
      });
    } catch (error) {
      console.error('Error canceling all notifications:', error);
    }
  }

  async getPendingNotifications(): Promise<any[]> {
    try {
      const result = await LocalNotifications.getPending();
      return result.notifications || [];
    } catch (error) {
      console.error('Error getting pending notifications:', error);
      return [];
    }
  }

  // Push Notifications
  async registerForPushNotifications(): Promise<string | null> {
    try {
      await PushNotifications.register();

      // Set up a listener to send the token to the server when received
      PushNotifications.addListener('registration', (token) => {
        console.log('Push registration success:', token.value);
        this.sendPushTokenToServer(token.value);
      });

      return null;
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      return null;
    }
  }

  private sendPushTokenToServer(token: string): void {
    this.http.post<{ success: boolean }>(`${this.apiUrl}/push-token`, { token })
      .pipe(
        catchError(error => {
          console.error('Error sending push token to server:', error);
          return of({ success: false });
        })
      )
      .subscribe(response => {
        console.log('Push token registration response:', response);
      });
  }

  async unregisterFromPushNotifications(): Promise<void> {
    try {
      await PushNotifications.removeAllListeners();
    } catch (error) {
      console.error('Error unregistering from push notifications:', error);
    }
  }

  // Utility methods
  private generateNotificationId(): number {
    return Date.now();
  }

  // Notification templates
  createBillReminderNotification(expense: any): NotificationData {
    return {
      id: this.generateNotificationId(),
      title: 'Bill Due Soon',
      body: `Your ${expense.description} bill of $${expense.amount} is due on ${new Date(expense.reminderDate).toLocaleDateString()}`,
      schedule: {
        at: new Date(expense.reminderDate)
      },
      extra: {
        expenseId: expense.id,
        type: 'bill_reminder'
      }
    };
  }

  createBudgetExceededNotification(category: string, spent: number, budget: number): NotificationData {
    return {
      id: this.generateNotificationId(),
      title: 'Budget Exceeded',
      body: `You've exceeded your ${category} budget! Spent: $${spent}, Budget: $${budget}`,
      extra: {
        category,
        type: 'budget_exceeded'
      }
    };
  }

  createSharedExpenseNotification(expense: any, participants: string[]): NotificationData {
    return {
      id: this.generateNotificationId(),
      title: 'New Shared Expense',
      body: `You have a new shared expense: $${expense.amount} for ${expense.description}`,
      extra: {
        expenseId: expense.id,
        participants,
        type: 'shared_expense'
      }
    };
  }

  // Batch operations
  async scheduleMultipleNotifications(notifications: NotificationData[]): Promise<void> {
    try {
      const notificationList = notifications.map(notification => ({
        id: notification.id,
        title: notification.title,
        body: notification.body,
        schedule: notification.schedule,
        sound: notification.sound,
        attachments: notification.attachments,
        actionTypeId: notification.actionTypeId,
        extra: notification.extra
      }));

      await LocalNotifications.schedule({
        notifications: notificationList
      });
    } catch (error) {
      console.error('Error scheduling multiple notifications:', error);
    }
  }

  // Settings
  updateNotificationSettings(settings: {
    billReminders: boolean;
    budgetAlerts: boolean;
    sharedExpenses: boolean;
    systemNotifications: boolean;
    reminderTime?: string;
    frequency?: string;
  }): Observable<any> {
    // Use correct backend route for notification settings
    const url = `${environment.apiUrl}/users/notifications`;
    console.log('Updating notification settings:', settings);
    return this.http.put<{ success: boolean, data: any }>(url, settings)
      .pipe(
        tap(response => {
          console.log('Notification settings updated successfully:', response);
          // Store notification settings locally as well
          localStorage.setItem('notificationSettings', JSON.stringify(settings));
        }),
        catchError(error => {
          console.error('Error updating notification settings:', error);
          // Still update local storage even if API fails
          localStorage.setItem('notificationSettings', JSON.stringify(settings));
          return of({ success: false, message: 'Failed to update settings on server' });
        })
      );
  }

  getNotificationSettings(): Observable<any> {
    return this.http.get<{ success: boolean, data: any }>(`${environment.apiUrl}/users/notifications`)
      .pipe(
        map(response => response.data),
        catchError(error => {
          console.error('Error getting notification settings from API:', error);
          // Fallback to local storage
          try {
            const settings = localStorage.getItem('notificationSettings');
            return of(settings ? JSON.parse(settings) : {
              billReminders: true,
              budgetAlerts: true,
              sharedExpenses: true,
              systemNotifications: true,
              reminderTime: '09:00',
              frequency: 'daily'
            });
          } catch (storageError) {
            console.error('Error getting notification settings from storage:', storageError);
            return of({
              billReminders: true,
              budgetAlerts: true,
              sharedExpenses: true,
              systemNotifications: true,
              reminderTime: '09:00',
              frequency: 'daily'
            });
          }
        })
      );
  }
}