import { describe, expect, it } from "vitest";

import { formatMoney, isMoneyInput, MONEY_INPUT, toDecimalString, toMoneyInput } from "./money";

describe("formatMoney", () => {
  it.each([
    ["0.5", "₹0.50"],
    ["999", "₹999.00"],
    ["1180.50", "₹1,180.50"],
    ["197954.00", "₹1,97,954.00"],
    ["12345678.9", "₹1,23,45,678.90"],
    ["-100.00", "-₹100.00"],
    ["007.10", "₹7.10"],
  ])("formats %s as %s with Indian grouping", (value, expected) => {
    expect(formatMoney(value)).toBe(expected);
  });

  it("uses thousands grouping and the right symbol for other currencies", () => {
    expect(formatMoney("1234567.80", "USD")).toBe("$1,234,567.80");
    expect(formatMoney("1234.00", "AED")).toBe("AED 1,234.00");
  });

  it("shows a dash for empty values and leaves non-decimals untouched", () => {
    expect(formatMoney(null)).toBe("—");
    expect(formatMoney("")).toBe("—");
    expect(formatMoney("1e5")).toBe("1e5");
  });
});

describe("amount inputs", () => {
  it.each(["1180", "1,180.5", "₹ 1,97,954.00", " 12.34 "])("accepts %s", (input) => {
    expect(MONEY_INPUT.test(input)).toBe(true);
  });

  it.each(["", "abc", "1.234", "-5", "1..2", "₹"])("rejects %s", (input) => {
    expect(MONEY_INPUT.test(input)).toBe(false);
  });

  it("turns typed amounts into exact decimal strings", () => {
    expect(toDecimalString("₹ 1,180.5")).toBe("1180.50");
    expect(toDecimalString("0042")).toBe("42.00");
    expect(toDecimalString("  ")).toBeNull();
  });

  it("shows API values as they are", () => {
    expect(toMoneyInput("1180.50")).toBe("1180.50");
    expect(toMoneyInput(null)).toBe("");
  });
});

describe("isMoneyInput", () => {
  it("accepts typed amounts that fit Numeric(14, 2)", () => {
    expect(isMoneyInput("₹1,180.50")).toBe(true);
    expect(isMoneyInput("999999999999.99")).toBe(true);
  });

  it("rejects malformed, sub-paisa and too-large amounts", () => {
    expect(isMoneyInput("1.234")).toBe(false);
    expect(isMoneyInput("-5")).toBe(false);
    expect(isMoneyInput("abc")).toBe(false);
    expect(isMoneyInput("1000000000000")).toBe(false);
  });
});

describe("formatMoney with negative amounts (ledger reversals)", () => {
  it("puts the sign before the symbol", () => {
    expect(formatMoney("-1250.50")).toBe("-₹1,250.50");
    expect(formatMoney("-4719.9", "USD")).toBe("-$4,719.90");
  });
});
