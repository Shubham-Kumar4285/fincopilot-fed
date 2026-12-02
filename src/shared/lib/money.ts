/**
 * Money is a decimal string end to end ("1180.50"), exactly as the API sends it. These helpers only
 * re-arrange digits; nothing here goes through floating point (non-negotiable 7).
 */

const DECIMAL = /^(-?)(\d+)(?:\.(\d{1,2}))?$/;

const SYMBOLS: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };

/** "1234567" → "12,34,567" (Indian lakh/crore grouping). */
function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${rest},${last3}`;
}

/** "1234567" → "1,234,567". */
function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * "197954.5" → "₹1,97,954.50". Empty values render as an em dash; anything that isn't a plain
 * decimal is returned unchanged rather than guessed at.
 */
export function formatMoney(value: string | null | undefined, currency = "INR"): string {
  if (value === null || value === undefined || value === "") return "—";
  const match = DECIMAL.exec(value);
  if (!match) return value;
  const [, sign = "", whole = "0", fraction = ""] = match;
  const digits = whole.replace(/^0+(?=\d)/, "");
  const grouped = currency === "INR" ? groupIndian(digits) : groupThousands(digits);
  const symbol = SYMBOLS[currency] ?? `${currency} `;
  return `${sign}${symbol}${grouped}.${fraction.padEnd(2, "0")}`;
}

/** What users may type into an amount field: digits, optional ₹ / commas / spaces, up to 2 decimals. */
export const MONEY_INPUT = /^\s*₹?\s*[\d,]*\d(\.\d{1,2})?\s*$/;

/**
 * Valid amount-field text that also fits the API's Numeric(14, 2) columns (≤ 12 whole digits):
 * "₹1,180.50" → true, "1.234" → false, "1234567890123" → false.
 */
export function isMoneyInput(value: string): boolean {
  if (!MONEY_INPUT.test(value)) return false;
  const whole = value.replace(/[₹,\s]/g, "").split(".")[0] ?? "";
  return whole.length <= 12;
}

/**
 * Amount-field text → the API's decimal string: "₹ 1,180.5" → "1180.50", "" → null.
 * Call only after MONEY_INPUT matched (the form schema does that).
 */
export function toDecimalString(input: string): string | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (cleaned === "") return null;
  const [whole = "0", fraction = ""] = cleaned.split(".");
  return `${whole.replace(/^0+(?=\d)/, "")}.${fraction.padEnd(2, "0")}`;
}

/** API decimal string → the value shown in an amount input: "1180.50" → "1180.50", null → "". */
export function toMoneyInput(value: string | null | undefined): string {
  return value ?? "";
}
