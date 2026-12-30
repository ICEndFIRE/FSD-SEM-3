const STORAGE_KEYS = {
  expenses: "personalExpenseTracker.expenses",
  income: "personalExpenseTracker.income",
  budgets: "personalExpenseTracker.budgets",
  goals: "personalExpenseTracker.savingsGoals",
  recurring: "personalExpenseTracker.recurring",
  settings: "personalExpenseTracker.settings",
  legacyExpenses: "personalExpenseTrackerExpenses"
};

const today = getDateInputValue(new Date());
const currentMonth = today.slice(0, 7);
let toastTimer;
let editingExpenseId = null;

function getDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && getDateInputValue(date) === value;
}

function createId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getStoredValue(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.error(`Could not access saved data for ${key}.`, error);
    return null;
  }
}

function readStorage(key, fallback, validator) {
  const raw = getStoredValue(key);
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (validator(parsed)) return parsed;
    console.warn(`Ignoring invalid saved data for ${key}.`);
    return fallback;
  } catch (error) {
    console.error(`Could not read saved data for ${key}.`, error);
    return fallback;
  }
}

function validExpense(item) {
  return item && typeof item.id === "string" && typeof item.title === "string" &&
    item.title.trim().length > 0 &&
    Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 &&
    typeof item.category === "string" && isValidDate(item.date) &&
    typeof item.paymentMethod === "string";
}

function normalizeExpenses(items) {
  if (!Array.isArray(items)) return [];
  return items.filter(validExpense).map((item) => ({
    ...item,
    amount: Number(item.amount),
    title: item.title.trim(),
    note: typeof item.note === "string" ? item.note : ""
  }));
}

function normalizeIncome(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => item && typeof item.id === "string" &&
    typeof item.source === "string" && item.source.trim().length > 0 && Number.isFinite(Number(item.amount)) &&
    Number(item.amount) > 0 && isValidDate(item.date)).map((item) => ({
    ...item,
    amount: Number(item.amount),
    note: typeof item.note === "string" ? item.note : ""
  }));
}

function loadInitialExpenses() {
  const saved = getStoredValue(STORAGE_KEYS.expenses);
  if (saved !== null) return normalizeExpenses(readStorage(STORAGE_KEYS.expenses, [], Array.isArray));
  const legacy = getStoredValue(STORAGE_KEYS.legacyExpenses);
  if (legacy !== null) {
    const expenses = normalizeExpenses(readStorage(STORAGE_KEYS.legacyExpenses, [], Array.isArray));
    try {
      localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(expenses));
    } catch (error) {
      console.error("Could not migrate existing expenses.", error);
    }
    return expenses;
  }
  const sampleDate = (daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    return getDateInputValue(date);
  };
  return [
    { id: "sample-1", title: "Lunch", amount: 120, category: "Food", date: sampleDate(0), paymentMethod: "UPI", note: "" },
    { id: "sample-2", title: "Bus fare", amount: 80, category: "Travel", date: sampleDate(1), paymentMethod: "Cash", note: "" },
    { id: "sample-3", title: "Course notebook", amount: 250, category: "Education", date: sampleDate(2), paymentMethod: "Card", note: "" },
    { id: "sample-4", title: "Shopping", amount: 500, category: "Shopping", date: sampleDate(3), paymentMethod: "UPI", note: "" },
    { id: "sample-5", title: "Movie ticket", amount: 200, category: "Entertainment", date: sampleDate(4), paymentMethod: "Card", note: "" }
  ];
}

let expenses = loadInitialExpenses();
let incomes = normalizeIncome(readStorage(STORAGE_KEYS.income, [], Array.isArray));
let budgets = readStorage(STORAGE_KEYS.budgets, {}, (value) => value && typeof value === "object" && !Array.isArray(value));
let goals = readStorage(STORAGE_KEYS.goals, [], Array.isArray).filter((goal) =>
  goal && typeof goal.id === "string" && typeof goal.name === "string" && goal.name.trim().length > 0 &&
  Number.isFinite(Number(goal.target)) && Number(goal.target) > 0
).map((goal) => ({
  ...goal,
  target: Number(goal.target),
  contributions: Array.isArray(goal.contributions) ? goal.contributions.filter((entry) =>
    entry && Number.isFinite(Number(entry.amount)) && Number(entry.amount) > 0 && isValidDate(entry.date)
  ).map((entry) => ({ amount: Number(entry.amount), date: entry.date })) : []
}));
let recurring = readStorage(STORAGE_KEYS.recurring, [], Array.isArray).filter((item) =>
  item && typeof item.id === "string" && typeof item.title === "string" && item.title.trim().length > 0 &&
  Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 &&
  ["daily", "weekly", "monthly"].includes(item.frequency) && isValidDate(item.nextDate)
).map((item) => ({
  ...item,
  amount: Number(item.amount),
  monthlyDay: Number(item.monthlyDay) || Number(item.nextDate.slice(-2))
}));
let settings = readStorage(STORAGE_KEYS.settings, {}, (value) => value && typeof value === "object" && !Array.isArray(value));

const expenseForm = document.getElementById("expense-form");
const incomeForm = document.getElementById("income-form");
const expenseDateInput = document.getElementById("expense-date");
const incomeDateInput = document.getElementById("income-date");
const expenseSearch = document.getElementById("expense-search");
const categoryFilter = document.getElementById("category-filter");
const paymentFilter = document.getElementById("payment-filter");
const typeFilter = document.getElementById("type-filter");
const expenseTableBody = document.getElementById("expense-table-body");
const emptyMessage = document.getElementById("empty-message");
const formMessage = document.getElementById("form-message");
const toast = document.getElementById("toast");

function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDate(value) {
  if (!isValidDate(value)) return "—";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN");
}

function notify(message, type) {
  toast.textContent = message;
  toast.className = `toast is-visible${type === "error" ? " is-error" : ""}`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.className = "toast";
  }, 3500);
}

function persist(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key}.`, error);
    notify("Could not save your changes. Check browser storage and try again.", "error");
    return false;
  }
}

function saveExpenses() {
  return persist(STORAGE_KEYS.expenses, expenses);
}

function saveIncome() { return persist(STORAGE_KEYS.income, incomes); }
function saveBudgets() { return persist(STORAGE_KEYS.budgets, budgets); }
function saveGoals() { return persist(STORAGE_KEYS.goals, goals); }
function saveRecurring() { return persist(STORAGE_KEYS.recurring, recurring); }

function sum(items) {
  return items.reduce((total, item) => total + Number(item.amount), 0);
}

function monthExpenses(month) {
  return expenses.filter((item) => item.date.startsWith(month));
}

function monthIncome(month) {
  return incomes.filter((item) => item.date.startsWith(month));
}

function renderBudget() {
  const amount = Number(budgets[currentMonth]) || 0;
  const spent = sum(monthExpenses(currentMonth));
  const percentage = amount > 0 ? spent / amount * 100 : 0;
  const bar = document.getElementById("budget-progress");
  const track = bar.parentElement;
  bar.style.width = `${Math.min(percentage, 100)}%`;
  track.setAttribute("aria-valuenow", String(Math.min(Math.round(percentage), 100)));
  document.getElementById("budget-month-label").textContent = new Date(`${currentMonth}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  document.getElementById("budget-amount").value = amount > 0 ? String(amount) : "";
  const caption = document.getElementById("budget-caption");
  const status = document.getElementById("budget-status");
  const warning = document.getElementById("budget-warning");
  warning.textContent = "";
  warning.className = "budget-warning";

  if (amount <= 0) {
    caption.textContent = "Set a budget to track progress";
    status.textContent = "No monthly budget set.";
    return;
  }

  const remaining = amount - spent;
  caption.textContent = `${formatCurrency(spent)} of ${formatCurrency(amount)} · ${Math.round(percentage)}%`;
  status.textContent = remaining >= 0
    ? `${formatCurrency(remaining)} remaining this month.`
    : `${formatCurrency(Math.abs(remaining))} over budget.`;
  if (percentage >= 100) {
    warning.textContent = "Budget reached or exceeded. Review your spending for this month.";
    warning.classList.add("is-over");
  } else if (percentage >= 80) {
    warning.textContent = "You have used at least 80% of your monthly budget.";
    warning.classList.add("is-warning");
  }
}

function renderDashboard() {
  const totalExpenses = sum(expenses);
  const totalIncome = sum(incomes);
  const thisMonthExpenses = sum(monthExpenses(currentMonth));
  const thisMonthIncome = sum(monthIncome(currentMonth));
  document.getElementById("dashboard-total").textContent = formatCurrency(totalExpenses);
  document.getElementById("dashboard-month").textContent = formatCurrency(thisMonthExpenses);
  document.getElementById("dashboard-income").textContent = formatCurrency(totalIncome);
  document.getElementById("dashboard-balance").textContent = formatCurrency(totalIncome - totalExpenses);
  document.getElementById("income-month").textContent = formatCurrency(thisMonthIncome);
  document.getElementById("expense-month").textContent = formatCurrency(thisMonthExpenses);
  document.getElementById("monthly-net").textContent = formatCurrency(thisMonthIncome - thisMonthExpenses);
  renderBudget();
}

function getTransactions() {
  const expenseTransactions = expenses.map((item) => ({ ...item, type: "expense", name: item.title }));
  const incomeTransactions = incomes.map((item) => ({
    ...item,
    type: "income",
    name: item.source,
    category: "Income",
    paymentMethod: item.paymentMethod || "—"
  }));
  return [...expenseTransactions, ...incomeTransactions];
}

function matchesFilters(transaction) {
  const search = expenseSearch.value.trim().toLowerCase();
  const category = categoryFilter.value;
  const payment = paymentFilter.value;
  const type = typeFilter.value;
  const from = document.getElementById("date-from").value;
  const to = document.getElementById("date-to").value;
  const min = document.getElementById("amount-min").value;
  const max = document.getElementById("amount-max").value;
  if (search && !transaction.name.toLowerCase().includes(search)) return false;
  if (category !== "All" && transaction.category !== category) return false;
  if (payment !== "All" && transaction.paymentMethod !== payment) return false;
  if (type !== "All" && transaction.type !== type) return false;
  if (from && transaction.date < from) return false;
  if (to && transaction.date > to) return false;
  if (min !== "" && transaction.amount < Number(min)) return false;
  if (max !== "" && transaction.amount > Number(max)) return false;
  return true;
}

function appendCell(row, value, className) {
  const cell = document.createElement("td");
  cell.textContent = value;
  if (className) cell.className = className;
  row.append(cell);
  return cell;
}

function renderTransactions() {
  const sortBy = document.getElementById("sort-transactions").value;
  const visible = getTransactions().filter(matchesFilters);
  visible.sort((first, second) => {
    if (sortBy === "amount-asc") return first.amount - second.amount;
    if (sortBy === "amount-desc") return second.amount - first.amount;
    if (sortBy === "date-asc") return first.date.localeCompare(second.date);
    return second.date.localeCompare(first.date);
  });

  expenseTableBody.replaceChildren();
  visible.forEach((transaction) => {
    const row = document.createElement("tr");
    row.dataset.id = transaction.id;
    row.dataset.type = transaction.type;
    appendCell(row, formatDate(transaction.date));
    const typeCell = appendCell(row, transaction.type === "income" ? "Income" : "Expense");
    typeCell.classList.add(transaction.type === "income" ? "type-income" : "type-expense");
    appendCell(row, transaction.name);
    const categoryCell = appendCell(row, transaction.category);
    categoryCell.replaceChildren();
    const badge = document.createElement("span");
    badge.className = "category-badge";
    badge.textContent = transaction.category;
    categoryCell.append(badge);
    appendCell(row, transaction.paymentMethod);
    appendCell(row, formatCurrency(transaction.amount), "amount-cell");
    const actions = document.createElement("td");
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "action-button";
    edit.dataset.action = "edit";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${transaction.name}`);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.dataset.action = "delete";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${transaction.name}`);
    actions.append(edit, remove);
    row.append(actions);
    expenseTableBody.append(row);
  });
  emptyMessage.hidden = visible.length > 0;
}

function createBarChart(containerId, data, formatter) {
  const container = document.getElementById(containerId);
  container.replaceChildren();
  if (!data.length || data.every((item) => item.value === 0)) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = "No spending data yet.";
    container.append(empty);
    return;
  }
  const maximum = Math.max(...data.map((item) => item.value));
  data.forEach((item) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = item.label;
    const track = document.createElement("div");
    track.className = "bar-track";
    const bar = document.createElement("span");
    bar.className = "bar-fill";
    bar.style.width = `${item.value > 0 ? Math.max(item.value / maximum * 100, 2) : 0}%`;
    bar.setAttribute("aria-label", `${item.label}: ${formatter(item.value)}`);
    track.append(bar);
    const value = document.createElement("strong");
    value.className = "bar-value";
    value.textContent = formatter(item.value);
    row.append(label, track, value);
    container.append(row);
  });
}

function getLastMonths(count) {
  const months = [];
  const date = new Date(`${currentMonth}-01T00:00:00`);
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const monthDate = new Date(date.getFullYear(), date.getMonth() - offset, 1);
    months.push({
      key: getDateInputValue(monthDate).slice(0, 7),
      label: monthDate.toLocaleDateString("en-IN", { month: "short" })
    });
  }
  return months;
}

function renderAnalytics() {
  const daysElapsed = new Date().getDate();
  const monthSpend = sum(monthExpenses(currentMonth));
  document.getElementById("average-daily").textContent = formatCurrency(monthSpend / Math.max(daysElapsed, 1));

  const highest = expenses.reduce((record, item) => item.amount > (record ? record.amount : 0) ? item : record, null);
  document.getElementById("analytics-highest").textContent = highest ? `${highest.title} · ${formatCurrency(highest.amount)}` : "None";
  const categoryTotals = new Map();
  expenses.forEach((item) => categoryTotals.set(item.category, (categoryTotals.get(item.category) || 0) + item.amount));
  const topCategory = [...categoryTotals.entries()].sort((first, second) => second[1] - first[1])[0];
  document.getElementById("highest-category").textContent = topCategory ? `${topCategory[0]} · ${formatCurrency(topCategory[1])}` : "None";

  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - 6);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return { key: getDateInputValue(date), label: date.toLocaleDateString("en-IN", { weekday: "short" }) };
  });
  const weekTotal = sum(expenses.filter((item) => item.date >= days[0].key && item.date <= today));
  document.getElementById("weekly-total").textContent = formatCurrency(weekTotal);
  createBarChart("monthly-chart", getLastMonths(6).map((month) => ({
    label: month.label,
    value: sum(monthExpenses(month.key))
  })), formatCurrency);
  createBarChart("weekly-chart", days.map((day) => ({
    label: day.label,
    value: sum(expenses.filter((item) => item.date === day.key))
  })), formatCurrency);
  createBarChart("category-chart", [...categoryTotals.entries()]
    .sort((first, second) => second[1] - first[1])
    .map(([label, value]) => ({ label, value })), formatCurrency);
}

function renderReport() {
  const month = document.getElementById("report-month").value || currentMonth;
  const reportExpenses = monthExpenses(month);
  const reportIncome = monthIncome(month);
  document.getElementById("report-income").textContent = formatCurrency(sum(reportIncome));
  document.getElementById("report-expenses").textContent = formatCurrency(sum(reportExpenses));
  document.getElementById("report-net").textContent = formatCurrency(sum(reportIncome) - sum(reportExpenses));
  document.getElementById("report-count").textContent = String(reportExpenses.length + reportIncome.length);
  const categories = new Map();
  reportExpenses.forEach((item) => categories.set(item.category, (categories.get(item.category) || 0) + item.amount));
  const breakdown = document.getElementById("report-category-summary");
  breakdown.replaceChildren();
  if (!categories.size) {
    breakdown.textContent = "No expense breakdown for this month.";
    return;
  }
  const heading = document.createElement("h3");
  heading.textContent = "Expense categories";
  breakdown.append(heading);
  [...categories.entries()].sort((first, second) => second[1] - first[1]).forEach(([category, amount]) => {
    const line = document.createElement("p");
    line.textContent = `${category}: ${formatCurrency(amount)}`;
    breakdown.append(line);
  });
}

function renderGoals() {
  const list = document.getElementById("goal-list");
  list.replaceChildren();
  document.getElementById("goal-empty").hidden = goals.length > 0;
  goals.forEach((goal) => {
    const contributed = sum(goal.contributions);
    const percentage = contributed / goal.target * 100;
    const card = document.createElement("article");
    card.className = "goal-card";
    const title = document.createElement("h3");
    title.textContent = goal.name;
    const amounts = document.createElement("p");
    amounts.textContent = `${formatCurrency(contributed)} of ${formatCurrency(goal.target)} · ${Math.round(percentage)}%`;
    const track = document.createElement("div");
    track.className = "progress-track";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `${goal.name} progress`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(Math.min(Math.round(percentage), 100)));
    const bar = document.createElement("span");
    bar.style.width = `${Math.min(percentage, 100)}%`;
    track.append(bar);
    const actions = document.createElement("div");
    actions.className = "goal-actions";
    const contribute = document.createElement("button");
    contribute.type = "button";
    contribute.className = "action-button";
    contribute.dataset.action = "contribute";
    contribute.dataset.id = goal.id;
    contribute.textContent = "Add contribution";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.dataset.action = "delete-goal";
    remove.dataset.id = goal.id;
    remove.textContent = "Delete goal";
    actions.append(contribute, remove);
    card.append(title, amounts, track, actions);
    list.append(card);
  });
}

function addDays(dateValue, amount) {
  const date = new Date(`${dateValue}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return getDateInputValue(date);
}

function nextRecurringDate(dateValue, frequency, monthlyDay) {
  if (frequency === "daily") return addDays(dateValue, 1);
  if (frequency === "weekly") return addDays(dateValue, 7);
  const date = new Date(`${dateValue}T00:00:00`);
  date.setDate(1);
  date.setMonth(date.getMonth() + 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(monthlyDay || new Date(`${dateValue}T00:00:00`).getDate(), lastDay));
  return getDateInputValue(date);
}

function processDueRecurring() {
  let expensesChanged = false;
  let recurringChanged = false;
  const generated = [];
  const originalDates = new Map();
  recurring.forEach((item) => {
    originalDates.set(item.id, item.nextDate);
    let safetyCount = 0;
    while (item.nextDate <= today && safetyCount < 10000) {
      const alreadyExists = expenses.some((expense) =>
        expense.recurringId === item.id && expense.recurringDate === item.nextDate
      );
      if (!alreadyExists) {
        generated.push({
          id: createId(),
          title: item.title,
          amount: item.amount,
          category: item.category,
          date: item.nextDate,
          paymentMethod: item.paymentMethod,
          note: "Recurring expense",
          recurringId: item.id,
          recurringDate: item.nextDate
        });
        expensesChanged = true;
      }
      item.nextDate = nextRecurringDate(item.nextDate, item.frequency, item.monthlyDay);
      recurringChanged = true;
      safetyCount += 1;
    }
  });
  if (expensesChanged) {
    expenses.unshift(...generated);
    if (!saveExpenses()) {
      expenses = expenses.filter((expense) => !generated.some((item) => item.id === expense.id));
      recurring.forEach((item) => {
        item.nextDate = originalDates.get(item.id);
      });
      return;
    }
  }
  if (recurringChanged) saveRecurring();
}

function renderRecurring() {
  const list = document.getElementById("recurring-list");
  list.replaceChildren();
  if (!recurring.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No recurring expenses set up yet.";
    list.append(empty);
    return;
  }
  recurring.forEach((item) => {
    const row = document.createElement("div");
    row.className = "recurring-row";
    const description = document.createElement("p");
    description.textContent = `${item.title} · ${formatCurrency(item.amount)} · ${item.frequency} · Next: ${formatDate(item.nextDate)}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.dataset.action = "delete-recurring";
    remove.dataset.id = item.id;
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove recurring expense ${item.title}`);
    row.append(description, remove);
    list.append(row);
  });
}

function renderAll() {
  renderDashboard();
  renderTransactions();
  renderAnalytics();
  renderReport();
  renderGoals();
  renderRecurring();
}

function resetExpenseForm() {
  expenseForm.reset();
  expenseDateInput.value = today;
  editingExpenseId = null;
  document.getElementById("transaction-heading").textContent = "Add New Expense";
  expenseForm.querySelector('button[type="submit"]').textContent = "Add Expense";
  document.getElementById("cancel-expense-edit").hidden = true;
}

function deleteTransaction(row) {
  const id = row.dataset.id;
  const type = row.dataset.type;
  const transaction = type === "income"
    ? incomes.find((item) => item.id === id)
    : expenses.find((item) => item.id === id);
  if (!transaction || !window.confirm(`Delete "${type === "income" ? transaction.source : transaction.title}"? This cannot be undone.`)) return;
  if (type === "income") {
    incomes = incomes.filter((item) => item.id !== id);
    if (!saveIncome()) {
      incomes.push(transaction);
      return;
    }
  } else {
    expenses = expenses.filter((item) => item.id !== id);
    if (!saveExpenses()) {
      expenses.push(transaction);
      return;
    }
  }
  renderAll();
  notify("Transaction deleted.");
}

function editTransaction(row) {
  if (row.dataset.type === "income") {
    const income = incomes.find((item) => item.id === row.dataset.id);
    if (!income) return;
    const source = window.prompt("Income source:", income.source);
    if (source === null) return;
    const amountText = window.prompt("Amount (₹):", String(income.amount));
    if (amountText === null) return;
    const date = window.prompt("Date (YYYY-MM-DD):", income.date);
    if (date === null) return;
    const amount = Number(amountText);
    if (!source.trim() || !Number.isFinite(amount) || amount <= 0 || !isValidDate(date)) {
      notify("Enter a source, positive amount, and valid date.", "error");
      return;
    }
    const previous = { ...income };
    income.source = source.trim();
    income.amount = amount;
    income.date = date;
    if (saveIncome()) {
      renderAll();
      notify("Income updated.");
    } else {
      Object.assign(income, previous);
    }
    return;
  }

  const expense = expenses.find((item) => item.id === row.dataset.id);
  if (!expense) return;
  editingExpenseId = expense.id;
  expenseForm.elements.title.value = expense.title;
  expenseForm.elements.amount.value = expense.amount;
  expenseForm.elements.category.value = expense.category;
  expenseForm.elements.date.value = expense.date;
  expenseForm.elements.paymentMethod.value = expense.paymentMethod;
  expenseForm.elements.note.value = expense.note || "";
  document.getElementById("transaction-heading").textContent = "Edit Expense";
  expenseForm.querySelector('button[type="submit"]').textContent = "Save Changes";
  document.getElementById("cancel-expense-edit").hidden = false;
  document.getElementById("add-expense").scrollIntoView({ behavior: "smooth" });
}

expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!expenseForm.reportValidity()) return;
  const formData = new FormData(expenseForm);
  const amount = Number(formData.get("amount"));
  const title = String(formData.get("title")).trim();
  const date = String(formData.get("date"));
  if (!title || !Number.isFinite(amount) || amount <= 0 || !isValidDate(date)) {
    formMessage.textContent = "Enter a title, a positive amount and a valid date.";
    notify(formMessage.textContent, "error");
    return;
  }

  if (editingExpenseId) {
    const existing = expenses.find((item) => item.id === editingExpenseId);
    if (!existing) {
      notify("This expense could not be found. Please refresh and try again.", "error");
      resetExpenseForm();
      return;
    }
    const previous = { ...existing };
    Object.assign(existing, {
      title,
      amount,
      category: String(formData.get("category")),
      date,
      paymentMethod: String(formData.get("paymentMethod")),
      note: String(formData.get("note")).trim()
    });
    if (!saveExpenses()) {
      Object.assign(existing, previous);
      return;
    }
    formMessage.textContent = "Expense updated.";
    notify("Expense updated.");
  } else {
    expenses.unshift({
      id: createId(),
      title,
      amount,
      category: String(formData.get("category")),
      date,
      paymentMethod: String(formData.get("paymentMethod")),
      note: String(formData.get("note")).trim()
    });
    if (!saveExpenses()) {
      expenses.shift();
      return;
    }
    formMessage.textContent = "Expense added.";
    notify("Expense added.");
  }
  resetExpenseForm();
  renderAll();
});

incomeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!incomeForm.reportValidity()) return;
  const formData = new FormData(incomeForm);
  const source = String(formData.get("source")).trim();
  const amount = Number(formData.get("amount"));
  const date = String(formData.get("date"));
  if (!source || !Number.isFinite(amount) || amount <= 0 || !isValidDate(date)) {
    notify("Enter an income source, a positive amount and a valid date.", "error");
    return;
  }
  const record = { id: createId(), source, amount, date, note: String(formData.get("note")).trim() };
  incomes.unshift(record);
  if (!saveIncome()) {
    incomes.shift();
    return;
  }
  incomeForm.reset();
  incomeDateInput.value = today;
  renderAll();
  notify("Income added.");
});

document.getElementById("budget-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const amount = Number(document.getElementById("budget-amount").value);
  if (!Number.isFinite(amount) || amount <= 0) {
    notify("Enter a budget amount greater than zero.", "error");
    return;
  }
  const previous = budgets[currentMonth];
  budgets[currentMonth] = amount;
  if (!saveBudgets()) {
    if (previous === undefined) delete budgets[currentMonth];
    else budgets[currentMonth] = previous;
    return;
  }
  renderBudget();
  notify("Monthly budget saved.");
});

document.getElementById("recurring-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const amount = Number(data.get("amount"));
  const startDate = String(data.get("startDate"));
  const title = String(data.get("title")).trim();
  if (!title || !Number.isFinite(amount) || amount <= 0 || !isValidDate(startDate)) {
    notify("Enter a title, a positive amount and a valid start date.", "error");
    return;
  }
  const record = {
    id: createId(),
    title,
    amount,
    category: String(data.get("category")),
    paymentMethod: String(data.get("paymentMethod")),
    frequency: String(data.get("frequency")),
    nextDate: startDate,
    monthlyDay: Number(startDate.slice(-2))
  };
  recurring.push(record);
  if (!saveRecurring()) {
    recurring.pop();
    return;
  }
  processDueRecurring();
  form.reset();
  document.getElementById("recurring-start").value = today;
  renderAll();
  notify("Recurring expense added.");
});

document.getElementById("goal-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const name = String(data.get("name")).trim();
  const target = Number(data.get("target"));
  const contributed = Number(data.get("contributed") || 0);
  if (!name || !Number.isFinite(target) || target <= 0 || !Number.isFinite(contributed) || contributed < 0) {
    notify("Enter a goal name, positive target and non-negative contribution.", "error");
    return;
  }
  const record = {
    id: createId(),
    name,
    target,
    contributions: contributed > 0 ? [{ amount: contributed, date: today }] : []
  };
  goals.push(record);
  if (!saveGoals()) {
    goals.pop();
    return;
  }
  form.reset();
  document.getElementById("goal-initial").value = "0";
  renderGoals();
  notify("Savings goal created.");
});

expenseTableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const row = button.closest("tr");
  if (!row) return;
  if (button.dataset.action === "delete") deleteTransaction(row);
  if (button.dataset.action === "edit") editTransaction(row);
});

document.getElementById("cancel-expense-edit").addEventListener("click", resetExpenseForm);
document.getElementById("goal-list").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const goal = goals.find((item) => item.id === button.dataset.id);
  if (!goal) return;
  if (button.dataset.action === "delete-goal") {
    if (!window.confirm(`Delete savings goal "${goal.name}" and its contribution history?`)) return;
    goals = goals.filter((item) => item.id !== goal.id);
    if (saveGoals()) {
      renderGoals();
      notify("Savings goal deleted.");
    } else {
      goals.push(goal);
    }
    return;
  }
  if (button.dataset.action === "contribute") {
    const value = window.prompt(`Contribution amount for "${goal.name}" (₹):`);
    if (value === null) return;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Enter a contribution greater than zero.", "error");
      return;
    }
    goal.contributions.push({ amount, date: today });
    if (saveGoals()) {
      renderGoals();
      notify("Contribution recorded.");
    } else {
      goal.contributions.pop();
    }
  }
});

document.getElementById("recurring-list").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action='delete-recurring']");
  if (!button) return;
  const item = recurring.find((record) => record.id === button.dataset.id);
  if (!item || !window.confirm(`Remove recurring expense "${item.title}"? Existing transactions will remain.`)) return;
  recurring = recurring.filter((record) => record.id !== item.id);
  if (saveRecurring()) {
    renderRecurring();
    notify("Recurring expense removed.");
  } else {
    recurring.push(item);
  }
});

[
  expenseSearch,
  categoryFilter,
  paymentFilter,
  typeFilter,
  document.getElementById("date-from"),
  document.getElementById("date-to"),
  document.getElementById("amount-min"),
  document.getElementById("amount-max"),
  document.getElementById("sort-transactions")
].forEach((control) => {
  control.addEventListener(control.type === "search" ? "input" : "change", renderTransactions);
});

document.getElementById("report-month").addEventListener("change", renderReport);
document.getElementById("export-csv").addEventListener("click", () => {
  const headers = ["Type", "Date", "Name", "Category", "Payment method", "Amount", "Note"];
  const rows = getTransactions().sort((first, second) => second.date.localeCompare(first.date)).map((item) => [
    item.type === "income" ? "Income" : "Expense",
    item.date,
    item.type === "income" ? item.source : item.title,
    item.type === "income" ? "Income" : item.category,
    item.paymentMethod || "",
    item.amount.toFixed(2),
    item.note || ""
  ]);
  const escapeCsv = (value) => `"${String(value).replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `transactions-${today}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  notify("CSV export downloaded.");
});

document.getElementById("print-report").addEventListener("click", () => window.print());

function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const button = document.getElementById("theme-toggle");
  button.textContent = dark ? "Light theme" : "Dark theme";
  button.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} theme`);
}

document.getElementById("theme-toggle").addEventListener("click", () => {
  settings.theme = settings.theme === "dark" ? "light" : "dark";
  applyTheme(settings.theme);
  persist(STORAGE_KEYS.settings, settings);
});

document.getElementById("nav-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const expanded = button.getAttribute("aria-expanded") === "true";
  button.setAttribute("aria-expanded", String(!expanded));
  document.getElementById("main-nav").classList.toggle("is-open", !expanded);
});

document.getElementById("main-nav").addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    document.getElementById("main-nav").classList.remove("is-open");
    document.getElementById("nav-toggle").setAttribute("aria-expanded", "false");
  }
});

expenseDateInput.value = today;
incomeDateInput.value = today;
document.getElementById("recurring-start").value = today;
document.getElementById("report-month").value = currentMonth;
applyTheme(settings.theme === "dark" ? "dark" : "light");
processDueRecurring();
renderAll();
