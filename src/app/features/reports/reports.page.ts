import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { Observable, combineLatest } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { BaseChartDirective } from 'ng2-charts';
import { Expense, ExpenseCategory } from '../../shared/models/expense.model';
import { User } from '../../shared/models/user.model';
import { BudgetStatus, CategorySpending, MonthlyReport, ReportsService, SpendingTrend } from 'src/app/services/reports.service';
import { ExpenseService } from 'src/app/services/expense.service';
import { BudgetService } from 'src/app/services/budget.service';
import { AuthService } from 'src/app/services/auth.service';
import { Chart, ChartConfiguration, ChartData, LinearScale, CategoryScale, PieController, BarController, LineController, ArcElement, BarElement, LineElement, PointElement, Tooltip, Legend } from 'chart.js';

Chart.register(
  LinearScale,
  CategoryScale,
  PieController,
  BarController,
  LineController,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  Tooltip,
  Legend
);
@Component({
  selector: 'app-reports',
  templateUrl: './reports.page.html',
  styleUrls: ['./reports.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, BaseChartDirective]
})
export class ReportsPage implements OnInit {
  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;

  // Data observables
  expenses$: Observable<Expense[]>;
  categories$: Observable<ExpenseCategory[]>;
  currentUser$: Observable<User | null>;

  // Reports service data
  spendingTrends$: Observable<SpendingTrend[]>;
  categorySpending$: Observable<CategorySpending[]>;
  monthlyReport$: Observable<MonthlyReport>;
  budgetVsActual$: Observable<BudgetStatus[]>;

  // Filtered data
  filteredExpenses$!: Observable<Expense[]>;
  totalExpenses$!: Observable<number>;
  monthlyExpenses$!: Observable<{ [month: string]: number }>;
  categoryExpenses$!: Observable<{ [category: string]: number }>;

  // Chart data
  pieChartData: ChartData<'pie'> = {
    labels: [],
    datasets: [{
      data: [],
      backgroundColor: [],
      borderColor: [],
      borderWidth: 2
    }]
  };

  barChartData: ChartData<'bar'> = {
    labels: [],
    datasets: [{
      label: 'Monthly Expenses',
      data: [],
      backgroundColor: 'rgba(54, 162, 235, 0.8)',
      borderColor: 'rgba(54, 162, 235, 1)',
      borderWidth: 1
    }]
  };

  lineChartData: ChartData<'line'> = {
    labels: [],
    datasets: [{
      label: 'Spending Trend',
      data: [],
      borderColor: 'rgba(75, 192, 192, 1)',
      backgroundColor: 'rgba(75, 192, 192, 0.2)',
      tension: 0.4,
      fill: true
    }]
  };

  // Chart options
  pieChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    plugins: {
      legend: {
        position: 'bottom',
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const label = context.label || '';
            const value = context.parsed;
            const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: $${value} (${percentage}%)`;
          }
        }
      }
    }
  };

  barChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value) => `$${value}`
        }
      }
    }
  };

  lineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value) => `$${value}`
        }
      }
    }
  };

  // Filter properties
  selectedPeriod = 'month';
  selectedYear = new Date().getFullYear();
  selectedMonth = new Date().getMonth();
  selectedCategories: string[] = [];
  minAmount = 0;
  maxAmount = 10000;

  // Export options
  exportFormats = ['CSV', 'PDF', 'JSON'];
  selectedExportFormat = 'CSV';

  constructor(
    private expenseService: ExpenseService,
    private reportsService: ReportsService,
    private budgetService: BudgetService,
    private authService: AuthService,
    private alertController: AlertController,
    private toastController: ToastController
  ) {
    this.expenses$ = this.expenseService.expenses$;
    this.categories$ = this.expenseService.categories$;
    this.currentUser$ = this.authService.currentUser$;

    // Initialize reports service data
    this.spendingTrends$ = this.reportsService.getSpendingTrends('daily', 30);
    this.categorySpending$ = this.reportsService.getCategorySpending('month');
    this.monthlyReport$ = this.reportsService.getMonthlyReport(this.selectedYear, this.selectedMonth);
    this.budgetVsActual$ = this.reportsService.getBudgetVsActual();

    this.setupDataStreams();
  }

  ngOnInit() {
    this.updateCharts();
  }

  private setupDataStreams(): void {
    // Filtered expenses based on current filters
    this.filteredExpenses$ = this.expenses$.pipe(
      map(expenses => this.applyFilters(expenses))
    );

    // Total expenses
    this.totalExpenses$ = this.filteredExpenses$.pipe(
      map(expenses => expenses.reduce((total, exp) => total + exp.amount, 0))
    );

    // Monthly expenses
    this.monthlyExpenses$ = this.expenses$.pipe(
      map(expenses => {
        const monthlyData: { [month: string]: number } = {};
        expenses.forEach(expense => {
          const date = new Date(expense.date);
          const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
          monthlyData[monthKey] = (monthlyData[monthKey] || 0) + expense.amount;
        });
        return monthlyData;
      })
    );

    // Category expenses
    this.categoryExpenses$ = this.filteredExpenses$.pipe(
      map(expenses => {
        const categoryData: { [category: string]: number } = {};
        expenses.forEach(expense => {
          categoryData[expense.category] = (categoryData[expense.category] || 0) + expense.amount;
        });
        return categoryData;
      })
    );
  }

  private applyFilters(expenses: Expense[]): Expense[] {
    return expenses.filter(expense => {
      const expenseDate = new Date(expense.date);

      // Period filter
      if (this.selectedPeriod === 'month') {
        if (expenseDate.getFullYear() !== this.selectedYear ||
          expenseDate.getMonth() !== this.selectedMonth) {
          return false;
        }
      } else if (this.selectedPeriod === 'year') {
        if (expenseDate.getFullYear() !== this.selectedYear) {
          return false;
        }
      }

      // Category filter
      if (this.selectedCategories.length > 0 &&
        !this.selectedCategories.includes(expense.category)) {
        return false;
      }

      // Amount filter
      if (expense.amount < this.minAmount || expense.amount > this.maxAmount) {
        return false;
      }

      return true;
    });
  }

  async updateCharts(): Promise<void> {
    // Update pie chart (category breakdown)
    this.categoryExpenses$.subscribe(async categoryData => {
      const categories = await this.categories$.toPromise() || [];
      const labels: string[] = [];
      const data: number[] = [];
      const colors: string[] = [];

      Object.entries(categoryData).forEach(([categoryName, amount]) => {
        const category = categories.find(cat => cat.name === categoryName);
        labels.push(categoryName);
        data.push(amount);
        colors.push(category?.color || '#666666');
      });

      this.pieChartData = {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderColor: colors.map(color => this.adjustBrightness(color, -20)),
          borderWidth: 2
        }]
      };
    });

    // Update bar chart (monthly comparison)
    this.monthlyExpenses$.subscribe(monthlyData => {
      const months = this.getLast12Months();
      const data = months.map(month => monthlyData[month] || 0);

      this.barChartData = {
        labels: months.map(month => this.formatMonthLabel(month)),
        datasets: [{
          label: 'Monthly Expenses',
          data,
          backgroundColor: 'rgba(54, 162, 235, 0.8)',
          borderColor: 'rgba(54, 162, 235, 1)',
          borderWidth: 1
        }]
      };
    });

    // Update line chart (trend)
    this.filteredExpenses$.subscribe(expenses => {
      const sortedExpenses = expenses.sort((a, b) =>
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );

      const labels: string[] = [];
      const data: number[] = [];
      let runningTotal = 0;

      sortedExpenses.forEach(expense => {
        const date = new Date(expense.date);
        labels.push(date.toLocaleDateString());
        runningTotal += expense.amount;
        data.push(runningTotal);
      });

      this.lineChartData = {
        labels,
        datasets: [{
          label: 'Cumulative Spending',
          data,
          borderColor: 'rgba(75, 192, 192, 1)',
          backgroundColor: 'rgba(75, 192, 192, 0.2)',
          tension: 0.4,
          fill: true
        }]
      };
    });
  }

  private getLast12Months(): string[] {
    const months: string[] = [];
    const currentDate = new Date();

    for (let i = 11; i >= 0; i--) {
      const date = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
      months.push(monthKey);
    }

    return months;
  }

  private formatMonthLabel(monthKey: string): string {
    const [year, month] = monthKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  }

  private adjustBrightness(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = (num >> 16) + amt;
    const G = (num >> 8 & 0x00FF) + amt;
    const B = (num & 0x0000FF) + amt;
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
  }

  // Filter methods
  onPeriodChange(): void {
    this.updateCharts();
  }

  onYearChange(): void {
    this.updateCharts();
  }

  onMonthChange(): void {
    this.updateCharts();
  }

  onCategoryChange(): void {
    this.updateCharts();
  }

  onAmountRangeChange(): void {
    this.updateCharts();
  }

  clearFilters(): void {
    this.selectedPeriod = 'month';
    this.selectedYear = new Date().getFullYear();
    this.selectedMonth = new Date().getMonth();
    this.selectedCategories = [];
    this.minAmount = 0;
    this.maxAmount = 10000;
    this.updateCharts();
  }

  // Export methods
  async exportData(): Promise<void> {
    try {
      const expenses = await this.filteredExpenses$.toPromise() || [];

      switch (this.selectedExportFormat) {
        case 'CSV':
          await this.exportToCSV(expenses);
          break;
        case 'PDF':
          await this.exportToPDF(expenses);
          break;
        case 'JSON':
          await this.exportToJSON(expenses);
          break;
      }

      this.showToast('Export completed successfully!', 'success');
    } catch (error) {
      console.error('Export error:', error);
      this.showToast('Export failed. Please try again.', 'danger');
    }
  }

  private async exportToCSV(expenses: Expense[]): Promise<void> {
    const headers = ['Date', 'Description', 'Category', 'Amount', 'Payment Method', 'Tags', 'Notes'];
    const csvContent = [
      headers.join(','),
      ...expenses.map(expense => [
        new Date(expense.date).toLocaleDateString(),
        `"${expense.description}"`,
        expense.category,
        expense.amount,
        expense.paymentMethod,
        `"${expense.tags.join(', ')}"`,
        `"${expense.notes || ''}"`
      ].join(','))
    ].join('\n');

    this.downloadFile(csvContent, 'expenses.csv', 'text/csv');
  }

  private async exportToPDF(expenses: Expense[]): Promise<void> {
    // TODO: Implement PDF export using jsPDF or similar library
    this.showToast('PDF export coming soon!', 'info');
  }

  private async exportToJSON(expenses: Expense[]): Promise<void> {
    const jsonContent = JSON.stringify(expenses, null, 2);
    this.downloadFile(jsonContent, 'expenses.json', 'application/json');
  }

  private downloadFile(content: string, filename: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  // Utility methods
  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  }

  getMonthName(month: number): string {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return months[month];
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

  // Chart refresh
  refreshCharts(): void {
    if (this.chart) {
      this.chart.update();
    }
  }
} 