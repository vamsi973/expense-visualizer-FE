# Expense Tracker - Cross-Platform Mobile App

A comprehensive cross-platform mobile expense tracking application built with Ionic Framework and Angular. This app helps users track, manage, split, visualize, and automate personal expenses with modern features like OCR scanning, notifications, and data visualization.

## 🚀 Features

### Core Functionality
- **Expense Management**: Add, edit, delete expenses with comprehensive details
- **OCR Receipt Scanning**: Scan physical receipts using Tesseract.js
- **Recurring Expenses**: Set up weekly, monthly, or yearly recurring expenses
- **Bill Reminders**: Get notified about upcoming bills and payments
- **Auto-categorization**: Smart category suggestions based on expense descriptions

### Expense Splitting
- **Group Management**: Create and manage expense groups
- **Equal/Custom Splits**: Split expenses equally or with custom amounts
- **Settlement Tracking**: Track individual balances and settlements
- **Payment Status**: Monitor who has paid and who hasn't

### Data Visualization & Reports
- **Interactive Charts**: Pie charts, bar charts, and line charts using Chart.js
- **Monthly Trends**: View spending patterns over time
- **Category Breakdown**: Analyze spending by category
- **Export Options**: Export data in CSV, JSON, or PDF formats

### Notifications
- **Push Notifications**: Real-time alerts for bills and budgets
- **Local Notifications**: Offline notification support
- **Customizable Settings**: Control notification frequency and types
- **Smart Alerts**: Budget alerts and spending warnings

### User Experience
- **Modern UI**: Beautiful, responsive design with Ionic components
- **Dark Mode**: Support for light and dark themes
- **Offline Support**: Works without internet connection
- **Cross-Platform**: Runs on iOS, Android, and web browsers

## 🛠️ Technology Stack

- **Framework**: Ionic 8 + Angular 20
- **UI Components**: Ionic UI Components
- **Charts**: Chart.js with ng2-charts
- **OCR**: Tesseract.js for receipt scanning
- **Notifications**: Capacitor Local & Push Notifications
- **Camera**: Capacitor Camera API
- **Storage**: Local Storage + Firebase (optional)
- **Authentication**: Firebase Auth (optional)

## 📱 Screenshots

### Dashboard
- Overview of total expenses and monthly spending
- Recent transactions with quick actions
- Category breakdown with visual indicators
- Quick add expense functionality

### Add Expense
- Comprehensive expense form with all details
- OCR receipt scanning with camera integration
- Quick amount buttons for common values
- Advanced options for recurring and shared expenses

### Reports & Analytics
- Interactive charts showing spending patterns
- Filterable data by date, category, and amount
- Export functionality for data analysis
- Monthly and yearly comparisons

### Split Expenses
- Group management with member invitations
- Expense splitting with equal or custom amounts
- Payment tracking and settlement management
- Real-time balance calculations

### Settings
- User profile management
- Notification preferences
- App customization options
- Data backup and export

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- Ionic CLI
- Android Studio (for Android development)
- Xcode (for iOS development, macOS only)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/expense-tracker.git
   cd expense-tracker
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Install Ionic CLI globally**
   ```bash
   npm install -g @ionic/cli
   ```

4. **Run the development server**
   ```bash
   ionic serve
   ```

### Building for Mobile

1. **Add platforms**
   ```bash
   ionic capacitor add android
   ionic capacitor add ios
   ```

2. **Build the project**
   ```bash
   ionic build
   ```

3. **Sync with native platforms**
   ```bash
   ionic capacitor sync
   ```

4. **Open in native IDEs**
   ```bash
   ionic capacitor open android
   ionic capacitor open ios
   ```

## 📁 Project Structure

```
src/
├── app/
│   ├── pages/
│   │   ├── add-expense/          # Add expense functionality
│   │   ├── reports/              # Data visualization and reports
│   │   ├── splits/               # Expense splitting features
│   │   └── settings/             # User settings and preferences
│   ├── services/
│   │   ├── expense.service.ts    # Expense management logic
│   │   ├── auth.service.ts       # Authentication handling
│   │   ├── notification.service.ts # Notification management
│   │   └── ocr.service.ts        # OCR receipt scanning
│   ├── models/
│   │   ├── expense.model.ts      # Expense data models
│   │   ├── user.model.ts         # User data models
│   │   └── shared-expense.model.ts # Shared expense models
│   └── components/               # Reusable UI components
├── assets/                       # Images, icons, and static files
└── theme/                        # Custom styling and themes
```

## 🔧 Configuration

### Environment Variables
Create an `environment.ts` file in `src/environments/`:

```typescript
export const environment = {
  production: false,
  firebase: {
    apiKey: 'your-api-key',
    authDomain: 'your-auth-domain',
    projectId: 'your-project-id',
    storageBucket: 'your-storage-bucket',
    messagingSenderId: 'your-sender-id',
    appId: 'your-app-id'
  }
};
```

### Capacitor Configuration
Update `capacitor.config.ts` for your app:

```typescript
import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yourcompany.expensetracker',
  appName: 'Expense Tracker',
  webDir: 'www',
  bundledWebRuntime: false,
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#488AFF",
    },
  },
};

export default config;
```

## 📊 Data Models

### Expense Model
```typescript
interface Expense {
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
```

### User Model
```typescript
interface User {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  currency: string;
  timezone: string;
  language: string;
  theme: 'light' | 'dark' | 'auto';
  notifications: NotificationSettings;
  createdAt: Date;
  updatedAt: Date;
}
```

## 🎨 Customization

### Themes
The app supports custom theming through SCSS variables. Modify `src/theme/variables.scss`:

```scss
:root {
  --ion-color-primary: #3880ff;
  --ion-color-primary-rgb: 56, 128, 255;
  --ion-color-primary-contrast: #ffffff;
  --ion-color-primary-contrast-rgb: 255, 255, 255;
  --ion-color-primary-shade: #3171e0;
  --ion-color-primary-tint: #4c8dff;
}
```

### Styling
Each page has its own SCSS file for component-specific styling. The app uses a modular approach to styling with:

- Global styles in `src/global.scss`
- Component-specific styles in each page's `.scss` file
- Theme variables for consistent design

## 🔒 Security

### Data Protection
- Local storage encryption for sensitive data
- Secure authentication with Firebase Auth
- Input validation and sanitization
- HTTPS enforcement for API calls

### Privacy
- User data is stored locally by default
- Optional cloud sync with user consent
- No data collection without permission
- GDPR compliant data handling

## 🧪 Testing

### Unit Tests
```bash
npm run test
```

### E2E Tests
```bash
npm run e2e
```

### Manual Testing
1. Test OCR functionality with various receipt types
2. Verify notification scheduling and delivery
3. Test expense splitting with multiple users
4. Validate data export functionality
5. Check responsive design on different screen sizes

## 📈 Performance

### Optimization Features
- Lazy loading for better initial load times
- Image compression for receipt storage
- Efficient data caching strategies
- Minimal bundle size through tree shaking

### Best Practices
- Use OnPush change detection strategy
- Implement virtual scrolling for large lists
- Optimize images and assets
- Monitor memory usage in mobile builds

## 🚀 Deployment

### Web Deployment
```bash
ionic build --prod
```

### Android Deployment
```bash
ionic capacitor build android --prod
```

### iOS Deployment
```bash
ionic capacitor build ios --prod
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow Angular style guide
- Write unit tests for new features
- Update documentation for API changes
- Ensure cross-platform compatibility

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Ionic Framework team for the amazing cross-platform framework
- Angular team for the robust frontend framework
- Chart.js for beautiful data visualization
- Tesseract.js for OCR capabilities
- Capacitor team for native functionality

## 📞 Support

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Join our community discussions

## 🔄 Changelog

### Version 1.0.0
- Initial release with core expense tracking features
- OCR receipt scanning
- Data visualization and reports
- Expense splitting functionality
- Push notifications
- Cross-platform support

---

**Built with ❤️ using Ionic Framework and Angular** 