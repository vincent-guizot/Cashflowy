export const DEFAULT_CATEGORIES = [
  ['food', 'Makanan & Minuman', 'expense', 'utensils', '#ffab3d'],
  ['transport', 'Transportasi', 'expense', 'car', '#40ace3'],
  ['shopping', 'Belanja', 'expense', 'shopping-bag', '#a674df'],
  ['bills', 'Tagihan & Utilitas', 'expense', 'zap', '#e4ad28'],
  ['home', 'Kebutuhan Rumah', 'expense', 'home', '#68b983'],
  ['health', 'Kesehatan', 'expense', 'heart-pulse', '#ee7393'],
  ['education', 'Pendidikan', 'expense', 'graduation-cap', '#7295de'],
  ['salary', 'Gaji', 'income', 'briefcase', '#68b983'],
  ['freelance', 'Freelance', 'income', 'briefcase', '#a674df'],
  ['investment', 'Investasi', 'income', 'trending-up', '#40ace3'],
  ['gift', 'Hadiah', 'income', 'gift', '#ffab3d'],
  ['other-income', 'Pemasukan Lainnya', 'income', 'ellipsis', '#8793aa'],
  ['other-expense', 'Pengeluaran Lainnya', 'expense', 'ellipsis', '#8793aa'],
].map(([id, name, type, icon, color], sortOrder) => ({ id, name, type, icon, color, sortOrder, isDefault: true, isActive: true }));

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
