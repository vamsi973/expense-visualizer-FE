export interface SharedExpense {
  id: string;
  expenseId: string;
  createdBy: string;
  participants: SharedExpenseParticipant[];
  totalAmount: number;
  splitType: 'equal' | 'percentage' | 'custom';
  status: 'pending' | 'settled' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date;
  notes?: string;
}

export interface SharedExpenseParticipant {
  userId: string;
  displayName: string;
  email: string;
  amount: number;
  percentage?: number;
  status: 'pending' | 'paid' | 'declined';
  paidAt?: Date;
  paymentMethod?: string;
}

export interface Settlement {
  id: string;
  fromUserId: string;
  toUserId: string;
  amount: number;
  sharedExpenseId: string;
  status: 'pending' | 'completed' | 'cancelled';
  paymentMethod?: string;
  notes?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdBy: string;
  members: GroupMember[];
  defaultSplitType: 'equal' | 'percentage';
  createdAt: Date;
  updatedAt: Date;
}

export interface GroupMember {
  userId: string;
  displayName: string;
  email: string;
  role: 'admin' | 'member';
  joinedAt: Date;
} 