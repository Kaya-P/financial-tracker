import re

CATEGORY_RULES = [
    (re.compile(r"payroll|salary|direct dep|dividend received|venmo cashout|elan cardsvc redemption", re.I), "Income"),
    (re.compile(r"citi autopay|amex epayment|chase credit c|cardmember ser|credit card.*pmt", re.I), "Credit Card Payment"),
    (re.compile(r"irs|tax withheld|federal tax", re.I), "Taxes"),
    (re.compile(r"transfer|zelle", re.I), "Transfer"),
    (re.compile(r"whole food|trader joe|safeway|kroger|costco(?!\s*gas)(?!.*membership)|sprouts|wegman|publix|aldi|smiths food|erminas market", re.I), "Groceries"),
    (re.compile(r"lyft|(?:^|\s)uber(?!\s*eat)(?!.*eats)|metro|transit|mta|caltrain|bart|amtrak|lirr", re.I), "Transportation"),
    (re.compile(r"uber eat|doordash|grubhub|seamless|instacart|restaurant|cafe(?!.*golf)|coffee|starbucks|mcdonald|chipotle|subway|pizza|sushi|ramen|burger|taco|dine|dunkin|mealpal|semma|brown bag|devocion|raven pub|mezeh|farmer j|los tacos|mangia|pier 66|charlotte cafe|teazzi|utsav|ravagh|monkey\s*bar|bangkok street|tst\*|matto app|sunday app|heritage club|the long", re.I), "Dining & Bars"),
    (re.compile(r"electric|gas\s*&?\s*electric|water\s+bill|internet|comcast|verizon|at&t|t-mobile|spectrum|con ed|cecony", re.I), "Utilities"),
    (re.compile(r"pharmacy|cvs|walgreen|rite aid|dental|doctor|clinic|hospital|medical|health|derm|apothecary|tribeca apothecary|spring street derm|labcorp|fashion district denta", re.I), "Health"),
    (re.compile(r"amazon|apple\.com|apple\.com/bill|google|target|walmart(?!\+)|best buy|home depot|ikea|nordstrom|macy|gap\b|h&m|zara|cole\s*haan|kardo|365 market|judds general", re.I), "Shopping"),
    (re.compile(r"legends@yankee|stadium|concert|ticket\s*master|live\s*nation", re.I), "Entertainment"),
    (re.compile(r"airline|delta air|united air|southwest|american air|jetblue|spirit air|frontier air|hotel(?!.*golf)|marriott|hilton|airbnb|avis|resort|mgm|zion national|vacation rental|ledges vacation", re.I), "Travel"),
    (re.compile(r"golf|glf|bethpage|neshanicvalley|neshanic|recreation\.gov|sand hollow|copper rock", re.I), "Golf"),
    (re.compile(r"racquet|tennis", re.I), "Other Sports"),
    (re.compile(r"insurance|geico|state farm|allstate|progressive|aetna|cigna|anthem|allianz", re.I), "Insurance"),
    (re.compile(r"\brent\b|lease payment|direct propert", re.I), "Rent"),
    (re.compile(r"costco gas|arco|speedway|shell\b|chevron|exxon", re.I), "Gas"),
    (re.compile(r"anthropic|claude sub|netflix|spotify|hulu|disney|hbo|apple\s+tv|youtube|twitch|audible|kindle|walmart\+\s*member", re.I), "Subscriptions"),
    (re.compile(r"costco.*membership", re.I), "Memberships"),
    (re.compile(r"u-haul|carpet.?clean|cambridge cleaners|fevo", re.I), "Services"),
    (re.compile(r"foreign currency|conversion fee|adj redist", re.I), "Fees"),
    (re.compile(r"atm|withdrawal|deposit", re.I), "Transfer"),
]

AMEX_CREDIT_CATEGORY_MAP = {
    re.compile(r"amex dining credit|amex dunkin", re.I): "Dining & Bars",
    re.compile(r"digital entertainment credit", re.I): "Subscriptions",
    re.compile(r"airline fee reimbursement", re.I): "Travel",
    re.compile(r"walmart\+ credit", re.I): "Shopping",
}

DEFAULT_CATEGORIES = [
    "Income", "Credit Card Payment", "Taxes", "Transfer", "Groceries", "Transportation",
    "Dining & Bars", "Utilities", "Health", "Shopping", "Entertainment",
    "Travel", "Golf", "Other Sports", "Insurance", "Rent", "Gas",
    "Subscriptions", "Memberships", "Services", "Fees", "Unknown",
]


def categorize_transaction(description: str) -> str:
    for pattern, category in AMEX_CREDIT_CATEGORY_MAP.items():
        if pattern.search(description):
            return category

    for pattern, category in CATEGORY_RULES:
        if pattern.search(description):
            return category

    return "Unknown"
