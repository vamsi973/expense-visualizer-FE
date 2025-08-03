import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController, ModalController, ToastController } from '@ionic/angular';
import { Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';

import { Expense } from '../../shared/models/expense.model';
import { SharedExpense, Group, Settlement } from '../../shared/models/shared-expense.model';
import { User } from '../../shared/models/user.model';
import { ExpenseService } from 'src/app/services/expense.service';
import { AuthService } from 'src/app/services/auth.service';

@Component({
  selector: 'app-splits',
  templateUrl: './splits.page.html',
  styleUrls: ['./splits.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class SplitsPage implements OnInit {
  // Data observables
  sharedExpenses$: Observable<SharedExpense[]>;
  groups$: Observable<Group[]>;
  currentUser$: Observable<User | null>;

  // Filtered data
  pendingExpenses$!: Observable<SharedExpense[]>;
  settledExpenses$!: Observable<SharedExpense[]>;
  myGroups$!: Observable<Group[]>;

  // UI state
  selectedTab = 'pending';
  showCreateGroup = false;
  showAddExpense = false;
  selectedExpense: SharedExpense | null = null;

  // Form data
  newGroup = {
    name: '',
    description: '',
    members: [] as string[]
  };

  newSharedExpense = {
    description: '',
    amount: 0,
    participants: [] as string[],
    splitType: 'equal' as 'equal' | 'percentage' | 'custom'
  };

  constructor(
    private expenseService: ExpenseService,
    private authService: AuthService,
    private alertController: AlertController,
    private modalController: ModalController,
    private toastController: ToastController
  ) {
    this.sharedExpenses$ = this.getSharedExpenses();
    this.groups$ = this.getGroups();
    this.currentUser$ = this.authService.currentUser$;

    this.setupDataStreams();
  }

  ngOnInit() {
    // Load initial data
  }

  private setupDataStreams(): void {
    // Pending expenses (not settled)
    this.pendingExpenses$ = this.sharedExpenses$.pipe(
      map(expenses => expenses.filter(exp => exp.status === 'pending'))
    );

    // Settled expenses
    this.settledExpenses$ = this.sharedExpenses$.pipe(
      map(expenses => expenses.filter(exp => exp.status === 'settled'))
    );

    // Groups where current user is a member
    this.myGroups$ = combineLatest([this.groups$, this.currentUser$]).pipe(
      map(([groups, user]) => {
        if (!user) return [];
        return groups.filter(group =>
          group.members.some(member => member.userId === user.id)
        );
      })
    );
  }

  // Mock data methods (replace with actual service calls)
  private getSharedExpenses(): Observable<SharedExpense[]> {
    // Mock data for demonstration
    const mockExpenses: SharedExpense[] = [
      {
        id: '1',
        expenseId: 'exp1',
        createdBy: 'user1',
        participants: [
          { userId: 'user1', displayName: 'John Doe', email: 'john@example.com', amount: 50, status: 'paid' },
          { userId: 'user2', displayName: 'Jane Smith', email: 'jane@example.com', amount: 50, status: 'pending' }
        ],
        totalAmount: 100,
        splitType: 'equal',
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
        notes: 'Dinner at restaurant'
      },
      {
        id: '2',
        expenseId: 'exp2',
        createdBy: 'user2',
        participants: [
          { userId: 'user1', displayName: 'John Doe', email: 'john@example.com', amount: 30, status: 'paid' },
          { userId: 'user2', displayName: 'Jane Smith', email: 'jane@example.com', amount: 70, status: 'paid' }
        ],
        totalAmount: 100,
        splitType: 'custom',
        status: 'settled',
        createdAt: new Date(Date.now() - 86400000),
        updatedAt: new Date(),
        notes: 'Movie tickets'
      }
    ];

    return new Observable(observer => {
      observer.next(mockExpenses);
      observer.complete();
    });
  }

  private getGroups(): Observable<Group[]> {
    // Mock data for demonstration
    const mockGroups: Group[] = [
      {
        id: '1',
        name: 'Roommates',
        description: 'Apartment expenses',
        createdBy: 'user1',
        members: [
          { userId: 'user1', displayName: 'John Doe', email: 'john@example.com', role: 'admin', joinedAt: new Date() },
          { userId: 'user2', displayName: 'Jane Smith', email: 'jane@example.com', role: 'member', joinedAt: new Date() }
        ],
        defaultSplitType: 'equal',
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: '2',
        name: 'Trip to Europe',
        description: 'Vacation expenses',
        createdBy: 'user2',
        members: [
          { userId: 'user1', displayName: 'John Doe', email: 'john@example.com', role: 'member', joinedAt: new Date() },
          { userId: 'user2', displayName: 'Jane Smith', email: 'jane@example.com', role: 'admin', joinedAt: new Date() },
          { userId: 'user3', displayName: 'Bob Johnson', email: 'bob@example.com', role: 'member', joinedAt: new Date() }
        ],
        defaultSplitType: 'equal',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    return new Observable(observer => {
      observer.next(mockGroups);
      observer.complete();
    });
  }

  // Group Management
  async createGroup(): Promise<void> {
    if (!this.newGroup.name.trim()) {
      this.showToast('Please enter a group name', 'warning');
      return;
    }

    try {
      const currentUser = await this.currentUser$.toPromise();
      if (!currentUser) {
        this.showToast('Please log in to create a group', 'danger');
        return;
      }

      const group: Group = {
        id: this.generateId(),
        name: this.newGroup.name,
        description: this.newGroup.description,
        createdBy: currentUser.id,
        members: [
          {
            userId: currentUser.id,
            displayName: currentUser.displayName,
            email: currentUser.email,
            role: 'admin',
            joinedAt: new Date()
          },
          ...this.newGroup.members.map(email => ({
            userId: this.generateId(),
            displayName: email.split('@')[0],
            email,
            role: 'member' as const,
            joinedAt: new Date()
          }))
        ],
        defaultSplitType: 'equal',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      // TODO: Save group to service
      this.showToast('Group created successfully!', 'success');
      this.resetNewGroup();
      this.showCreateGroup = false;

    } catch (error) {
      console.error('Error creating group:', error);
      this.showToast('Error creating group. Please try again.', 'danger');
    }
  }

  async addMemberToGroup(groupId: string, email: string): Promise<void> {
    if (!email.trim()) {
      this.showToast('Please enter an email address', 'warning');
      return;
    }

    try {
      // TODO: Add member to group via service
      this.showToast('Member added successfully!', 'success');
    } catch (error) {
      console.error('Error adding member:', error);
      this.showToast('Error adding member. Please try again.', 'danger');
    }
  }

  async removeMemberFromGroup(groupId: string, userId: string): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Remove Member',
      message: 'Are you sure you want to remove this member from the group?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Remove',
          role: 'destructive',
          handler: async () => {
            try {
              // TODO: Remove member from group via service
              this.showToast('Member removed successfully!', 'success');
            } catch (error) {
              console.error('Error removing member:', error);
              this.showToast('Error removing member. Please try again.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  // Shared Expense Management
  async createSharedExpense(): Promise<void> {
    if (!this.newSharedExpense.description.trim() || this.newSharedExpense.amount <= 0) {
      this.showToast('Please enter a description and valid amount', 'warning');
      return;
    }

    try {
      const currentUser = await this.currentUser$.toPromise();
      if (!currentUser) {
        this.showToast('Please log in to create a shared expense', 'danger');
        return;
      }

      const sharedExpense: SharedExpense = {
        id: this.generateId(),
        expenseId: this.generateId(),
        createdBy: currentUser.id,
        participants: [
          {
            userId: currentUser.id,
            displayName: currentUser.displayName,
            email: currentUser.email,
            amount: this.calculateUserShare(),
            status: 'paid'
          },
          ...this.newSharedExpense.participants.map(email => ({
            userId: this.generateId(),
            displayName: email.split('@')[0],
            email,
            amount: this.calculateUserShare(),
            status: 'pending' as const
          }))
        ],
        totalAmount: this.newSharedExpense.amount,
        splitType: this.newSharedExpense.splitType,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
        notes: this.newSharedExpense.description
      };

      // TODO: Save shared expense to service
      this.showToast('Shared expense created successfully!', 'success');
      this.resetNewSharedExpense();
      this.showAddExpense = false;

    } catch (error) {
      console.error('Error creating shared expense:', error);
      this.showToast('Error creating shared expense. Please try again.', 'danger');
    }
  }

  private calculateUserShare(): number {
    const participantCount = this.newSharedExpense.participants.length + 1; // +1 for creator
    return this.newSharedExpense.amount / participantCount;
  }

  async settleExpense(expenseId: string): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Settle Expense',
      message: 'Are you sure you want to mark this expense as settled?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Settle',
          handler: async () => {
            try {
              // TODO: Update expense status via service
              this.showToast('Expense settled successfully!', 'success');
            } catch (error) {
              console.error('Error settling expense:', error);
              this.showToast('Error settling expense. Please try again.', 'danger');
            }
          }
        }
      ]
    });
    await alert.present();
  }

  async markAsPaid(expenseId: string, participantId: string): Promise<void> {
    try {
      // TODO: Update participant status via service
      this.showToast('Payment marked as received!', 'success');
    } catch (error) {
      console.error('Error marking payment:', error);
      this.showToast('Error marking payment. Please try again.', 'danger');
    }
  }

  // Settlement Management
  async createSettlement(fromUserId: string, toUserId: string, amount: number, expenseId: string): Promise<void> {
    try {
      const settlement: Settlement = {
        id: this.generateId(),
        fromUserId,
        toUserId,
        amount,
        sharedExpenseId: expenseId,
        status: 'pending',
        createdAt: new Date()
      };

      // TODO: Save settlement to service
      this.showToast('Settlement created successfully!', 'success');
    } catch (error) {
      console.error('Error creating settlement:', error);
      this.showToast('Error creating settlement. Please try again.', 'danger');
    }
  }

  async completeSettlement(settlementId: string): Promise<void> {
    try {
      // TODO: Update settlement status via service
      this.showToast('Settlement completed successfully!', 'success');
    } catch (error) {
      console.error('Error completing settlement:', error);
      this.showToast('Error completing settlement. Please try again.', 'danger');
    }
  }

  // Utility methods
  private resetNewGroup(): void {
    this.newGroup = {
      name: '',
      description: '',
      members: []
    };
  }

  private resetNewSharedExpense(): void {
    this.newSharedExpense = {
      description: '',
      amount: 0,
      participants: [],
      splitType: 'equal'
    };
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  getParticipantStatus(status: string): { color: string; text: string } {
    switch (status) {
      case 'paid':
        return { color: 'success', text: 'Paid' };
      case 'pending':
        return { color: 'warning', text: 'Pending' };
      case 'declined':
        return { color: 'danger', text: 'Declined' };
      default:
        return { color: 'medium', text: 'Unknown' };
    }
  }

  getExpenseStatus(status: string): { color: string; text: string } {
    switch (status) {
      case 'pending':
        return { color: 'warning', text: 'Pending' };
      case 'settled':
        return { color: 'success', text: 'Settled' };
      case 'cancelled':
        return { color: 'danger', text: 'Cancelled' };
      default:
        return { color: 'medium', text: 'Unknown' };
    }
  }

  private async showToast(message: string, color: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'bottom'
    });
    await toast.present();
  }

  // Navigation
  goBack(): void {
    this.modalController.dismiss();
  }
} 