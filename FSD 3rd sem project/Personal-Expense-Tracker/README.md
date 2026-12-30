# Personal Expense Tracker

## 1. Project Overview

Personal Expense Tracker is a private, browser-based finance dashboard for tracking expenses, income, budgets, recurring payments and savings goals. It uses only HTML, CSS, vanilla JavaScript and browser `localStorage`; no account, backend or external service is required.

## 2. Why Do We Need This Project?

Students often make multiple small daily expenses on food, transportation, stationery, shopping, subscriptions, and other activities. Since each expense can seem minor, it is easy to lose track of where money goes over the course of a month.

Recording expenses digitally keeps them together in one place. Reviewing the list and totals makes everyday spending easier to understand and can help students notice basic spending patterns.

## 3. Problem Statement

Students often find it difficult to keep track of their small daily expenses. Without a proper record, they may lose track of their total spending and spending patterns. A simple digital expense tracker can help them record, organize and review their expenses efficiently.

## 4. Objectives

- Record, edit, delete, search, filter and sort expense and income transactions
- Track a monthly budget, remaining balance and 80% / 100% utilization warnings
- Review income, expenses and available balance
- Compare monthly and weekly spending, category totals and average daily spend
- Schedule daily, weekly and monthly recurring expenses
- Create savings goals and record contributions
- Export transactions as CSV and print a monthly report
- Switch between light and dark themes
- Keep all financial records in this browser's local storage

## 5. Features

- Expense and income management
- Budget tracking with progress warnings
- Analytics charts and monthly reports
- Recurring expense scheduling with duplicate prevention
- Savings goal progress tracking
- Transaction filters, CSV export and print-friendly reports
- Responsive layout, validation, notifications and theme preference
- Separate local storage for expenses, income, budgets, savings goals, recurring transactions and settings
- Sample expenses on the first visit when no existing data is found

## 6. Technologies Used

- **HTML5** for page structure, navigation, forms, and the expense table
- **CSS3** for layout, typography, colors, spacing, and responsive design
- **JavaScript** for validation, DOM updates, event handling, and calculations
- **localStorage** for saving expense records in the browser

## 7. How the Project Works

1. Enter expenses, income, budgets, recurring expenses and savings goals in the relevant forms.
2. JavaScript validates the data and stores each record type separately in `localStorage`.
3. Dashboard totals, charts and reports are calculated from the saved transactions.
4. Search, filters and sort controls narrow or reorder the transaction list.
5. Recurring entries are generated when the app is opened, without creating an entry twice for the same due date.

## 8. Project Structure

```text
Personal-Expense-Tracker/
├── index.html   # Dashboard, transaction forms, charts, and reports
├── style.css    # Themes, responsive layout, and CSS charts
├── script.js    # Storage, validation, calculations, and rendering
└── README.md    # Project documentation
```

## 9. How to Run

Open `index.html` in a modern web browser. No installation or backend is required.

## 10. Data and Privacy

The app stores records only in the browser, under separate keys for expenses, income, budgets, savings goals, recurring transactions and settings. Existing expense records saved by the earlier version are migrated the first time the upgraded app opens. Data is not synchronized or sent to a server; clearing browser storage removes it.

Recurring transactions are generated when the app runs in the browser. The browser does not run scheduled work while the app is closed, so due entries are added the next time the app is opened.

## 11. Learning Outcomes

This project demonstrates:

- HTML structure
- CSS layout
- Forms
- JavaScript functions
- DOM manipulation
- Event handling
- Arrays and objects
- Form validation
- localStorage
- Financial calculations and analytics

## 12. Educational Purpose

This project was created as an educational web development project to practice building a small, functional application with HTML, CSS, and vanilla JavaScript.