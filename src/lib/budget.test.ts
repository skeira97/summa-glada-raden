import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { matchesPaymentFilter, paymentSummary, amountOf } from "./budget";

describe("monthly payment status", () => {
  const rent = { amount: 6500, category: "boende", is_paid: false };
  const netflix = { amount: 159, category: "prenumerationer", is_paid: true };
  test("only confirmed expenses count as paid", () => {
    assert.deepEqual(paymentSummary([rent, netflix]), { paid: 159, unpaid: 6500, count: 2, paidCount: 1 });
  });
  test("incoming money and blank drafts are excluded from bills", () => {
    assert.deepEqual(paymentSummary([rent, { amount: -1200, category: "ovrigt", is_paid: true }, { amount: 1200, category: "inkomst", is_paid: false }, { amount: 0, category: "ovrigt", is_paid: false }]), { paid: 0, unpaid: 6500, count: 1, paidCount: 0 });
  });
  test("confirmation can be undone without changing budget amounts", () => {
    const paid = { ...rent, is_paid: true };
    assert.equal(paymentSummary([paid]).unpaid, 0);
    assert.equal(paymentSummary([{ ...paid, is_paid: false }]).unpaid, 6500);
    assert.equal(amountOf(paid), 6500);
  });
  test("filters select paid or unpaid bills while all keeps income", () => {
    assert.deepEqual([rent, netflix].filter((row) => matchesPaymentFilter(row, "paid")), [netflix]);
    assert.deepEqual([rent, netflix].filter((row) => matchesPaymentFilter(row, "unpaid")), [rent]);
    assert.equal(matchesPaymentFilter({ amount: -1200, category: "ovrigt", is_paid: false }, "unpaid"), false);
    assert.equal(matchesPaymentFilter({ amount: -1200, category: "ovrigt", is_paid: false }, "all"), true);
  });
});