import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { IonicModule, AlertController, ModalController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Observable, take } from 'rxjs';
import { Expense, ExpenseCategory, PaymentMethod } from '../../shared/models/expense.model';
import { User } from '../../shared/models/user.model';
import { AuthService } from 'src/app/services/auth.service';
import { OCRService, ReceiptData } from 'src/app/services/ocr.service';
import { ExpenseService } from 'src/app/services/expense.service';
import { NotificationService } from 'src/app/services/notification.service';
import { sharedImports } from 'src/app/shared/sharedImports';


@Component({
  selector: 'app-add-expense',
  templateUrl: './add-expense.page.html',
  styleUrls: ['./add-expense.page.scss'],
  standalone: true,
  imports: [...sharedImports, IonicModule]
})
export class AddExpensePage implements OnInit {
  expenseForm: FormGroup;
  categories$: Observable<ExpenseCategory[]>;
  paymentMethods$: Observable<PaymentMethod[]>;
  currentUser$: Observable<User | null>;

  isRecurring = false;
  isShared = false;
  showAdvancedOptions = false;
  isProcessingOCR = false;
  scannedReceiptData: ReceiptData | null = null;

  recurringTypes = [
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' }
  ];

  constructor(
    private formBuilder: FormBuilder,
    private expenseService: ExpenseService,
    private ocrService: OCRService,
    private notificationService: NotificationService,
    private authService: AuthService,
    private alertController: AlertController,
    private modalController: ModalController,
    private toastController: ToastController,
    private router: Router
  ) {
    this.categories$ = this.expenseService.categories$;
    this.paymentMethods$ = this.expenseService.paymentMethods$;
    this.currentUser$ = this.authService.currentUser$;

    this.expenseForm = this.formBuilder.group({
      amount: ['', [Validators.required, Validators.min(0.01)]],
      category: ['', Validators.required],
      description: [''],
      date: [new Date().toISOString().split('T')[0], Validators.required],
      tags: [''],
      paymentMethod: ['', Validators.required],
      vendor: [''],
      notes: [''],
      receiptImage: [''],
      location: [''],
      currency: ['INR', Validators.required],

      // Recurring options
      isRecurring: [false],
      recurringType: ['monthly'],
      reminderDate: [''],

      // Shared options
      isShared: [false],
      sharedWith: [''],
      splitAmount: ['']
    });
  }

  ngOnInit() {
    this.setupFormListeners();
    this.checkQueryParams();
  }

  private checkQueryParams() {
    // Check if we should auto-start scanning
    const urlParams = new URLSearchParams(window.location.search);
    const scanMode = urlParams.get('scan');
    const editMode = urlParams.get('edit');

    if (scanMode === 'true') {
      // Auto-start scanning when coming from scan receipt button
      setTimeout(() => {
        this.scanReceipt();
      }, 500);
    }

    if (editMode) {
      // TODO: Load expense for editing
      console.log('Edit mode for expense:', editMode);
    }
  }

  private setupFormListeners(): void {
    // Auto-suggest category based on description
    this.expenseForm.get('description')?.valueChanges.subscribe(description => {
      if (description && this.expenseForm.get('autoCategorization')?.value) {
        this.suggestCategory(description);
      }
    });
  }

  // OCR Scanning
  async scanReceipt(): Promise<void> {
    try {
      this.isProcessingOCR = true;

      const imageDataUrl = await this.ocrService.captureImage();
      const ocrResult = await this.ocrService.processImage(imageDataUrl);

      if (ocrResult.amount && ocrResult.amount > 0) {
        this.scannedReceiptData = {
          totalAmount: ocrResult.amount,
          date: ocrResult.date || new Date(),
          vendor: ocrResult.vendor || '',
          items: ocrResult.items
        };

        this.populateFormFromReceipt();
        this.showToast('Receipt scanned successfully!', 'success');
      } else {
        this.showToast('Could not extract data from receipt. Please enter manually.', 'warning');
      }
    } catch (error) {
      console.error('Error scanning receipt:', error);
      this.showToast('Error scanning receipt. Please try again.', 'danger');
    } finally {
      this.isProcessingOCR = false;
    }
  }

  async selectImageFromGallery(): Promise<void> {
    try {
      this.isProcessingOCR = true;

      const imageDataUrl = await this.ocrService.selectImageFromGallery();
      const ocrResult = await this.ocrService.processImage(imageDataUrl);

      if (ocrResult.amount && ocrResult.amount > 0) {
        this.scannedReceiptData = {
          totalAmount: ocrResult.amount,
          date: ocrResult.date || new Date(),
          vendor: ocrResult.vendor || '',
          items: ocrResult.items
        };

        this.populateFormFromReceipt();
        this.showToast('Receipt processed successfully!', 'success');
      } else {
        this.showToast('Could not extract data from image. Please enter manually.', 'warning');
      }
    } catch (error) {
      console.error('Error processing image:', error);
      this.showToast('Error processing image. Please try again.', 'danger');
    } finally {
      this.isProcessingOCR = false;
    }
  }

  private populateFormFromReceipt(): void {
    if (this.scannedReceiptData) {
      this.expenseForm.patchValue({
        amount: this.scannedReceiptData.totalAmount,
        description: this.scannedReceiptData.vendor,
        vendor: this.scannedReceiptData.vendor,
        date: this.scannedReceiptData.date.toISOString().split('T')[0],
        receiptImage: 'data:image/jpeg;base64,...' // Store image data
      });
    }
  }

  // Category suggestion
  private async suggestCategory(description: string): Promise<void> {
    const suggestedCategory = await this.expenseService.suggestCategory(description).toPromise();
    if (suggestedCategory) {
      this.expenseForm.patchValue({ category: suggestedCategory });
    }
  }

  // Form submission
  async onSubmit(): Promise<void> {

    console.log(this.expenseForm);
    if (this.expenseForm.valid) {

      try {
        const formValue = this.expenseForm.value;
        console.log("formValue", formValue);

        const currentUser = await this.currentUser$.pipe(take(1)).toPromise();

        // debugger;
        console.log("current user", currentUser);
        if (!currentUser) {
          this.showToast('Please log in to add expenses', 'danger');
          return;
        };

        const expenseData = {
          ...formValue,
          userId: currentUser.id,
          tags: formValue.tags ? formValue.tags.split(',').map((tag: string) => tag.trim()) : [],
          sharedWith: formValue.isShared && formValue.sharedWith ?
            formValue.sharedWith.split(',').map((email: string) => email.trim()) : [],
          splitAmount: formValue.isShared ? formValue.splitAmount || formValue.amount : undefined
        };
        console.log(expenseData, 212)
        await this.expenseService.addExpense(expenseData).toPromise();

        // Schedule notification if recurring
        if (formValue.isRecurring && formValue.reminderDate) {
          await this.scheduleReminder(expenseData);
        }

        this.showToast('Expense added successfully!', 'success');
        this.resetForm();
        // Navigate back to dashboard after successful addition
        setTimeout(() => {
          this.router.navigate(['/tabs/dashboard']);
        }, 1500);

      } catch (error) {
        console.error('Error adding expense:', error);
        this.showToast('Error adding expense. Please try again.', 'danger');
      }
    } else {
      this.markFormGroupTouched();
      this.showToast('Please fill in all required fields', 'warning');
    }
  }

  private async scheduleReminder(expenseData: any): Promise<void> {
    if (expenseData.reminderDate) {
      await this.notificationService.scheduleBillReminder(
        expenseData.id,
        expenseData.amount,
        new Date(expenseData.reminderDate),
        expenseData.description
      );
    }
  }

  // Form validation
  private markFormGroupTouched(): void {
    Object.keys(this.expenseForm.controls).forEach(key => {
      const control = this.expenseForm.get(key);
      control?.markAsTouched();
    });
  }

  // Reset form
  private resetForm(): void {
    this.expenseForm.reset({
      date: new Date().toISOString().split('T')[0],
      currency: 'USD',
      isRecurring: false,
      isShared: false,
      recurringType: 'monthly'
    });
    this.scannedReceiptData = null;
    this.showAdvancedOptions = false;
  }

  // Toggle recurring options
  toggleRecurring(): void {
    this.isRecurring = !this.isRecurring;
    if (!this.isRecurring) {
      this.expenseForm.patchValue({
        recurringType: 'monthly',
        reminderDate: ''
      });
    }
  }

  // Toggle shared options
  toggleShared(): void {
    this.isShared = !this.isShared;
    if (!this.isShared) {
      this.expenseForm.patchValue({
        sharedWith: '',
        splitAmount: ''
      });
    }
  }

  // Toggle advanced options
  toggleAdvancedOptions(): void {
    this.showAdvancedOptions = !this.showAdvancedOptions;
  }

  // Add tag
  addTag(tag: string): void {
    const currentTags = this.expenseForm.get('tags')?.value || '';
    const tags = currentTags ? currentTags.split(',').map((t: string) => t.trim()) : [];

    if (!tags.includes(tag)) {
      tags.push(tag);
      this.expenseForm.patchValue({ tags: tags.join(', ') });
    }
  }

  // Quick amount buttons
  setQuickAmount(amount: number): void {
    this.expenseForm.patchValue({ amount });
  }

  // Voice input (placeholder for future implementation)
  async startVoiceInput(): Promise<void> {
    this.showToast('Voice input feature coming soon!', 'info');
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

  async showAlert(header: string, message: string): Promise<void> {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    });
    await alert.present();
  }

  // Navigation
  goBack(): void {
    this.router.navigate(['/tabs/dashboard']);
  }
} 