export interface Expense {
  id?: string;
  amount: number;
  category: string;
  description: string;
  date: Date;
  tags: string[];
  paymentMethod: string;
  isRecurring: boolean;
  recurringType?: 'weekly' | 'monthly' | 'yearly';
  reminderDate?: Date;
  isShared: boolean;
  sharedWith?: string[];
  splitAmount?: number;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  receiptImage?: string;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  currency: string;
  vendor?: string;
  notes?: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  budget?: number;
  isDefault: boolean;
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: 'cash' | 'card' | 'bank' | 'digital';
  icon: string;
  isDefault: boolean;
}

export interface ExpenseFilter {
  startDate?: Date;
  endDate?: Date;
  categories?: string[];
  minAmount?: number;
  maxAmount?: number;
  tags?: string[];
  paymentMethods?: string[];
  isShared?: boolean;
  isRecurring?: boolean;
} 