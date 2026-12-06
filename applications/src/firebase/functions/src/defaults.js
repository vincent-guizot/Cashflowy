export const DEFAULT_SETTINGS = { theme: 'system', language: 'id', currency: 'IDR', notificationEnabled: true };
export const DEFAULT_BUDGET_SETTINGS = { defaultPeriod: 'monthly', warningThreshold: 80, overBudgetTolerance: 0, budgetReminderEnabled: true, overspendingAlertEnabled: true, monthlySummaryEnabled: true };

const template = (id, name, type, weights) => ({ id, name, description: `Rencana awal ${name}; sesuaikan dengan kebutuhanmu.`, type, categories: weights.map(([categoryId, percentage]) => ({ categoryId, percentage })), isDefault: true });
export const SYSTEM_TEMPLATES = [
  template('personal', 'Personal Budget', 'personal', [['food', 30], ['bills', 30], ['transport', 20], ['other-expense', 20]]),
  template('family', 'Family Budget', 'family', [['home', 40], ['food', 30], ['education', 20], ['health', 10]]),
  template('business', 'Business Budget', 'business', [['bills', 40], ['transport', 30], ['other-expense', 30]]),
  template('student', 'Student Budget', 'student', [['education', 40], ['food', 35], ['transport', 25]]),
  template('travel', 'Travel Budget', 'travel', [['transport', 45], ['food', 30], ['other-expense', 25]]),
  template('healthy-lifestyle', 'Healthy Lifestyle Budget', 'health', [['health', 50], ['food', 40], ['other-expense', 10]]),
  template('event', 'Event Budget', 'event', [['food', 40], ['shopping', 30], ['other-expense', 30]]),
];
