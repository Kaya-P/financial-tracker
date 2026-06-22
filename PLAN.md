# Financial Tracker - Project Plan

## Overview

A personal finance tracker with a React frontend and Python (FastAPI) backend, backed by a hosted PostgreSQL database. The app imports financial statements from 8 accounts, categorizes transactions via regex rules, and provides filtering, visualization, and analysis tools.

---

## Architecture

- **Frontend:** React + Vite, Ant Design component library, Recharts for charts
- **Backend:** Python FastAPI
- **Database:** PostgreSQL (hosted on Supabase)
- **PDF Parsing:** pdfplumber (for Fidelity statements)

---

## Pages

Navigation via a dropdown menu with 4 pages:

### 1. Dashboard (Home)
- Total spend this month
- Top spending categories (top 5)
- Recent transactions (last 10)
- Quick stats: income this month, net cash flow

### 2. Import
- User selects the account source from a dropdown (see Account Sources below)
- User uploads a file (CSV or PDF depending on source)
- **Preview step:** After parsing, show a table of extracted transactions before committing
- Each transaction is auto-categorized via regex rules; unmatched ones labeled "Unknown"
- **Duplicate detection:** On import, check for existing transactions with the same date, description, amount, and account source; skip duplicates and notify the user how many were skipped
- On confirmation, transactions are committed to the database

### 3. View Transactions
- Full table of all transactions in the database
- **Pagination:** 50 rows per page on desktop, 25 rows per page on mobile. No infinite scroll.
- **Filters (combinable):**
  - Account source (multi-select)
  - Category (multi-select)
  - Date range picker (start date - end date)
  - Amount range (min - max)
  - Search by description text
- **Sorting:** Clickable column headers (date, amount, category, source)
- **Inline category editing:** Each row has a dropdown to change its category; dropdown includes all existing categories
- **Bulk category editing:** Checkbox selection on rows + a "Change Category" action button to re-categorize multiple transactions at once
- **Create new category:** Button that opens a modal to name a new category; new category immediately appears in all dropdowns

### 4. Trends & Analysis
- **Month range selector:** Pick a start month and end month; all charts/tables update when selection changes
- **Charts and tables:**
  1. **Pie chart:** Monthly spending by category across all cards
  2. **Category breakdown table:** Rows = categories, columns = months in selected range, cells = sum of spending; total row at bottom
  3. **Card comparison table:** Rows = account sources, columns = months in selected range, cells = total spend per card per month
  4. **Income vs. Spend trend graph:** Time series line chart across all months in range; two lines (income, spending); hover tooltip shows exact amounts for that month

---

## Account Sources

| # | Account Name | File Format | Parser |
|---|---|---|---|
| 1 | Amex Gold | CSV | Amex parser |
| 2 | Amex Platinum | CSV | Amex parser |
| 3 | Fidelity Credit Card | PDF | Fidelity CC PDF parser |
| 4 | Fidelity Checking Account | PDF | Fidelity Checking PDF parser |
| 5 | Citi Costco | CSV | Citi parser |
| 6 | Chase Sapphire Reserved | CSV | Chase parser |
| 7 | Amazon Visa | CSV | Chase parser |
| 8 | Chase Freedom Unlimited | CSV | Chase parser |

---

## File Format Specifications

### Amex CSV (Gold & Platinum)
- **Columns:** `Date, Description, Card Member, Account #, Amount`
- **Sign convention:** Positive amount = charge (debit). Negative amount = payment/credit.
- **Filter out:** Rows where description contains "AUTOPAY PAYMENT" (credit card bill payments)
- **Keep credits/reimbursements:** Amex statement credits (e.g. "AMEX Dining Credit", "Platinum Digital Entertainment Credit", "AMEX Airline Fee Reimbursement", "Platinum Walmart+ Credit", "AMEX Dunkin' CREDIT") are kept and categorized into their respective spend category so they offset spending. These have negative amounts which naturally reduce the category total. Credit-to-category mapping:
  - "AMEX Dining Credit", "AMEX Dunkin' CREDIT" → Dining & Bars
  - "Platinum Digital Entertainment Credit" → Entertainment
  - "AMEX Airline Fee Reimbursement" → Travel
  - "Platinum Walmart+ Credit" → Shopping
- **Keep:** Merchant refunds (negative amounts like "COLEHAAN.COM") — categorized normally, they offset the original purchase
- **Keep:** Balance adjustment rows ("ADJ REDIST PURCHASE BAL", "DR ADJ REDIST CADV PRIN") — include these as-is

### Chase CSV (Sapphire Reserved, Amazon Visa, Freedom Unlimited)
- **Columns:** `Transaction Date, Post Date, Description, Category, Type, Amount, Memo`
- **Sign convention:** Negative amount = charge (debit). Positive amount = payment.
- **Filter out:** Rows where Type = "Payment" (credit card bill payments)
- **Use Transaction Date** as the canonical date

### Citi Costco CSV
- **Columns:** `Status, Date, Description, Debit, Credit, Member Name`
- **Sign convention:** Debit column = charges, Credit column = payments
- **Filter out:** Rows with a Credit value and description containing "AUTOPAY" (credit card bill payments)
- **Amount:** Use Debit column value as the transaction amount (positive = expense)

### Fidelity Credit Card PDF
- **Format:** Multi-page PDF statement from Elan Financial Services
- **Parse the "Purchases and Other Debits" section:** Extract rows with columns: Post Date, Trans Date, Ref #, Transaction Description, Amount
- **Filter out:** The "Payments and Other Credits" section entirely (credit card bill payments)
- **Sign convention:** All amounts in Purchases section are positive (debits/expenses)
- **Use Trans Date** as the canonical date

### Fidelity Checking Account PDF
- **Format:** Multi-page PDF investment report from Fidelity
- **Parse two sections:**
  - **Deposits section:** Date, Reference, Description, Amount (positive)
  - **Withdrawals section:** Date, Reference, Description, Amount (negative)
- **Deposit handling:** Categorize deposits as "Income" (payroll, Venmo cashout, etc.)
- **Withdrawal handling:**
  - Filter out credit card bill payments: descriptions matching patterns like "CITI AUTOPAY", "AMEX EPAYMENT", "CHASE CREDIT C", "CARDMEMBER SER" — these are already captured as individual charges on the respective credit card statements
  - **Keep non-credit-card withdrawals** (e.g. rent: "Direct Propert WEB PMTS", utilities: "CON ED OF NY CECONY") — categorize these with the standard regex rules as expenses
  - This avoids double-counting while still capturing direct-from-checking expenses

---

## Sign Normalization

All transactions stored in the database use a single convention:
- **Positive amount = money out (expense/debit)**
- **Negative amount = money in (income/credit)**

Normalization during import:
| Source | Raw positive means | Conversion |
|---|---|---|
| Amex CSV | Charge | Store as-is (positive) |
| Chase CSV | Payment | Negate: raw charges are negative, flip to positive for storage |
| Citi CSV | Debit column = charge | Store Debit as positive |
| Fidelity CC PDF | Charge | Store as-is (positive) |
| Fidelity Checking Deposits | Deposit (income) | Store as negative (money in) |
| Fidelity Checking Withdrawals (non-CC) | Already negative | Store as positive (money out) |

---

## Transaction Categories

Categories applied via regex pattern matching during import. Unmatched transactions get "Unknown". Users can override per-transaction (overrides are stored in DB; regex rules remain static).

| Category | Example Patterns |
|---|---|
| Income | payroll, salary, direct dep, interest payment, dividend, venmo cashout |
| Taxes | irs, tax withheld, federal tax |
| Transfer | transfer, zelle, venmo (non-cashout) |
| Groceries | whole food, trader joe, safeway, kroger, costco (non-gas), sprouts, wegman, publix, aldi, smiths food, erminas market |
| Transportation | lyft, uber (not uber eat), metro, transit, mta, caltrain, bart, amtrak, lirr |
| Dining & Bars | uber eat, doordash, grubhub, seamless, instacart, restaurant, cafe, coffee, starbucks, mcdonald, chipotle, subway, pizza, sushi, ramen, burger, taco, dunkin, mealpal |
| Utilities | electric, gas & electric, water bill, internet, comcast, verizon, at&t, t-mobile, spectrum, con ed |
| Health | pharmacy, cvs, walgreen, rite aid, dental, doctor, clinic, hospital, medical, health, derm, apothecary |
| Shopping | amazon, apple.com, google, target, walmart, best buy, home depot, ikea, nordstrom, macy, gap, h&m, zara, cole haan, kardo |
| Entertainment | netflix, spotify, hulu, disney, hbo, apple tv, youtube, twitch, audible, kindle |
| Travel | airline, delta, united, southwest, american air, jetblue, spirit, frontier, hotel, marriott, hilton, airbnb, avis, resort |
| Golf | golf, glf, bethpage, neshanicvalley, recreation.gov, sand hollow |
| Other Sports | racquet, tennis |
| Insurance | insurance, geico, state farm, allstate, progressive, aetna, cigna, anthem |
| Rent | rent, lease payment, direct propert |
| Gas | costco gas, arco, speedway, shell, chevron, exxon |
| Subscriptions | anthropic, claude sub |
| Fees | foreign currency, conversion fee |
| Unknown | (default for unmatched transactions) |

---

## Database Schema

### `transactions` table

| Column | Type | Description |
|---|---|---|
| id | SERIAL PRIMARY KEY | Auto-increment ID |
| date | DATE | Transaction date |
| description | TEXT | Raw transaction description |
| amount | DECIMAL(12,2) | Normalized amount (positive = expense, negative = income) |
| category | VARCHAR(100) | Auto-assigned or user-overridden category |
| category_override | BOOLEAN DEFAULT FALSE | True if user manually changed the category |
| account_source | VARCHAR(100) | One of the 8 account source names |
| import_filename | VARCHAR(500) | Original uploaded filename |
| imported_at | TIMESTAMP DEFAULT NOW() | When the transaction was imported |

### `categories` table

| Column | Type | Description |
|---|---|---|
| id | SERIAL PRIMARY KEY | Auto-increment ID |
| name | VARCHAR(100) UNIQUE | Category name |
| is_default | BOOLEAN DEFAULT FALSE | True for built-in categories, false for user-created |

---

## Duplicate Detection

Before inserting, check for existing rows matching ALL of:
- Same `date`
- Same `description` (exact match)
- Same `amount`
- Same `account_source`

If a match exists, skip that row. After import, display: "Imported X new transactions. Skipped Y duplicates."

---

## UI Decisions

- **Theme:** Dark mode only
- **Navigation:** Top navbar with dropdown menu for pages (Dashboard, Import, View Transactions, Trends & Analysis)
- **Mobile support:** Fully responsive — works on phone screens
- **Pagination:** 50 rows/page desktop, 25 rows/page mobile, no infinite scroll

---

## Technical Decisions to Confirm

1. **PostgreSQL hosting:** Supabase (free tier, easy setup, built-in REST API as bonus) vs Railway vs Neon
2. **Python backend framework:** FastAPI (async, auto-docs, modern) — recommended
3. **React UI library:** Ant Design (excellent table component with built-in filtering/sorting, form components, date pickers)
4. **Charting library:** Recharts (React-native, supports hover tooltips, responsive)
5. **PDF parsing library:** pdfplumber (Python, handles the Fidelity PDF table extraction well)
6. **Deployment:** Local development first, deploy later?
