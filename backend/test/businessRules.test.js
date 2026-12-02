import test from "node:test";
import assert from "node:assert/strict";
import { calculateInvoice, canTransitionAppointment, stockDelta } from "../src/utils/businessRules.js";

test("appointment transitions preserve terminal records", () => {
  assert.equal(canTransitionAppointment("pending", "confirmed"), true);
  assert.equal(canTransitionAppointment("confirmed", "completed"), true);
  assert.equal(canTransitionAppointment("confirmed", "checked_in"), true);
  assert.equal(canTransitionAppointment("checked_in", "in_triage"), true);
  assert.equal(canTransitionAppointment("in_triage", "in_consultation"), true);
  assert.equal(canTransitionAppointment("in_consultation", "completed"), true);
  assert.equal(canTransitionAppointment("checked_in", "in_consultation"), true);
  assert.equal(canTransitionAppointment("no_show", "checked_in"), false);
  assert.equal(canTransitionAppointment("completed", "pending"), false);
  assert.equal(canTransitionAppointment("cancelled", "confirmed"), false);
});
test("invoice values use integer minor units", () => {
  assert.deepEqual(calculateInvoice([{ description: "Exam", quantity: 2, unitPrice: 5000 }], 1000), { items: [{ description: "Exam", quantity: 2, unitPrice: 5000, total: 10000 }], subtotal: 10000, discount: 1000, total: 9000 });
  assert.throws(() => calculateInvoice([{ description: "Bad", unitPrice: 10.5 }]));
});
test("stock movement signs are derived from movement type", () => {
  assert.equal(stockDelta("receipt", 5), 5);
  assert.equal(stockDelta("dispense", 5), -5);
  assert.equal(stockDelta("adjustment", -2), -2);
  assert.throws(() => stockDelta("unknown", 1));
});
