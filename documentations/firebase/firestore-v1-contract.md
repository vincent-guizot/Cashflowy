# Cashflowy V1 implementation contract

This working contract follows the user specification while preserving TownHall multi-app isolation. Physical prefix is apps/cashflowy; users and systemBudgetTemplates below are logical roots. No production deploy/billing change/seed is authorized by this implementation phase.

## Storage

- apps/cashflowy/users/{uid}: uid, fullName, email (from signed Auth token), photoURL|null, currency=IDR, language=id, createdAt/updatedAt Timestamp. User document also serializes every server mutation by read+updatedAt write.
- wallets: name,type(cash|bank|e_wallet|credit_card),provider|null,initialBalance,currentBalance,currency=IDR,icon,color,isActive,createdAt,updatedAt.
- transactions: type(income|expense|transfer),title,amount(integer rupiah >0),categoryId|null,walletId|null,fromWalletId|null,toWalletId|null,transactionDate Timestamp,notes,attachmentURL|null,createdAt,updatedAt. Transfer uses from/to and walletId=null/categoryId=null. Other types use walletId and matching active category; from/to null.
- categories: name,description(optional string, up to 250 characters),type(income|expense),icon,color,isDefault,isActive,sortOrder,createdAt,updatedAt. The default catalog has 15 expenses and 8 incomes with separate IDs for other-income and other-expense. Existing category IDs are preserved. Transfer category is null.
- budgets: name,categoryId,periodType(daily|weekly|monthly|yearly),periodKey,amount,spentAmount,alertThreshold,isActive,notifications,createdAt,updatedAt. notifications is an optional command preference with a true default, preserved from the existing UI. Period keys YYYY-MM-DD, ISO YYYY-Www, YYYY-MM, YYYY. Periods use Asia/Jakarta. Only one budget for category+periodType+periodKey; existing record keeps identity.
- budgetTemplates: name,description,type,categories [{categoryId,percentage}],isDefault(false for user copies),createdAt,updatedAt.
- savingGoals: name,targetAmount,currentAmount,targetDate|null,icon,color,status(active|completed|cancelled),createdAt,updatedAt. currentAmount=sum goalContributions.
- savingGoals/{goalId}/goalContributions/{id}: amount,contributionDate Timestamp,walletId|null,notes,createdAt (updatedAt allowed for edits). Contributions earmark savings, never change wallet balances; use a normal transfer to move money.
- notifications: title,message,type,isRead,createdAt (additional route metadata only if both services/rules agree). Server creates real budget/goal status notices, client may only mark read through command.
- monthlySummaries/{YYYY-MM}: periodKey,totalIncome,totalExpense,netCashFlow,transactionCount,updatedAt; derived from transactions; transfers change count only.
- settings/general: theme(light|dark|system),language,currency,notificationEnabled,updatedAt.
- budgetSettings/default: defaultPeriod,warningThreshold,overBudgetTolerance,budgetReminderEnabled,overspendingAlertEnabled,monthlySummaryEnabled,updatedAt. Map existing extra preference UI fields deliberately, never silently drop.
- apps/cashflowy/systemBudgetTemplates/{id}: seven system catalogs, admin seeded separately and idempotently.
- users/{uid}/operationReceipts/{requestId}: internal immutable server-owned idempotency/audit receipt with request hash/result/before-after where useful, createdAt. All financial rows and aggregate fields are server-owned.
- users/{uid}/walletReferences/{walletId}: internal server-owned integer transactions/contributions counters and updatedAt. These counters prevent deletion of historically referenced wallets without scanning all goals.

## Callable

One v2 callable cashflowyCommand in asia-southeast2. Request {requestId,action,payload,expectedUid?}; response at least {id}. Require Firebase auth UID and token.privatestackApps.cashflowy === true. Frontend supplies captured expectedUid as a session precondition; backend compares it to the signed UID and strips it before execution. It never chooses the target path or grants authority. Never accept uid/claims/currentBalance/spentAmount/currentAmount/summary totals from client. Validate every field and reject unknown fields. Native timestamps on request are ISO strings; backend writes real Timestamp/serverTimestamp. Every command reads then touches the user doc to serialize mutations and prevent aggregate query races; all reads before all writes.

Actions:
- initialize payload {} or {fullName}: seed missing profile/default categories/settings/budgetSettings idempotently, preserve custom data; no fake balances/wallet.
- saveProfile payload {fullName?,photoURL?,language?,currency?}.
- saveWallet {id?,name,type,provider?,initialBalance,icon?,color,isActive?}; update initial balance by applying difference to current balance, refuse referenced deactivation edits that break history. deleteWallet {id}: delete only if no transactions/contribution references, otherwise reject/deactivate explicitly.
- saveTransaction {id?,...canonical editable fields}. deleteTransaction {id}. Atomic reverse-before/apply-after deltas to wallets, monthly summaries and all matching budget periods. Stable IDs and request receipts prevent double effects.
- saveBudget {id?,name,categoryId,periodType,periodKey,amount,alertThreshold,isActive?}; server initializes spent from matching expense ledger. deleteBudget {id}.
- saveGoal {id?,name,targetAmount,targetDate?,icon,color?,status?,initialContribution?}; initialContribution number allowed only on new goal, creates real history row; existing progress cannot be overwritten. deleteGoal {id}: use cancelled/archive status to preserve contribution history, response can indicate archived.
- saveContribution {goalId,id?,amount,contributionDate,walletId?,notes?}; deleteContribution {goalId,id}. Atomic goal progress/status adjustment; wallet reference validated but no wallet debit.
- saveCategory {id?,name,description?,type,icon,color,isActive?,sortOrder?}; omitting description preserves the stored value and an empty string clears it. deleteCategory {id}: referenced category deactivated or rejected; default protected where needed.
- saveTemplate {id?,name,description,type,categories}; deleteTemplate {id}; copySystemTemplate {templateId,id?}.
- saveSettings {theme?,language?,currency?,notificationEnabled?}.
- saveBudgetSettings {defaultPeriod?,warningThreshold?,overBudgetTolerance?,budgetReminderEnabled?,overspendingAlertEnabled?,monthlySummaryEnabled?} (existing optional UI prefs require explicit supported extension and communication).
- markNotificationRead {id,isRead}; deleteNotification {id}.

## Frontend

Preserve demo and existing useFinance API via canonical-to-legacy adapters. All writes use callable; owner reads SDK. Existing record types transactions/wallets/budgets/goals/profile remain UI aliases. New categories/templates/notifications/summaries services query canonical docs. Merge root profile+settings/general+budgetSettings/default for existing profile UI. Date deserialization must handle Timestamp. walletBalance prefers trusted currentBalance when present, demo can derive locally. Existing transfer UI maps walletId to fromWalletId. Goals UI should use contribution CRUD/history instead of editable saved total. Stable new-record IDs in form must survive retry; requestId same across transport retry.

## Security and validation

All V1 client data writes denied except narrowly schema-validated safe preference/profile/read-state if needed; default all writes go through callable. Financial writes always denied in rules even with own UID/claim. Entitled owner reads only; master templates read-only. Unknown and legacy paths denied. Preserve MouthJournal block unchanged. Unit + emulator tests must exercise backend monetary create/edit/delete/transfers/concurrency/idempotency/aggregate correctness and cross-app/user authorization. No production data writes or deployment.
