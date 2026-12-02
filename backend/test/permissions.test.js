import test from "node:test";
import assert from "node:assert/strict";
import { hasPermission } from "../src/config/permissions.js";

test("admin has every permission", () => assert.equal(hasPermission({ role: "admin" }, "anything"), true));
test("platform admin is separated from clinical access", () => {assert.equal(hasPermission({ role: "platform_admin" }, "platform.manage"), true);assert.equal(hasPermission({ role: "platform_admin" }, "patient.clinical.read"), false)});
test("receptionist can manage demographics and appointments", () => {
  assert.equal(hasPermission({ role: "receptionist" }, "patient.demographics.write"), true);
  assert.equal(hasPermission({ role: "receptionist" }, "appointment.write"), true);
});
test("receptionist cannot read clinical encounters", () => assert.equal(hasPermission({ role: "receptionist" }, "encounter.read"), false));
test("doctor can write and read encounters", () => {
  assert.equal(hasPermission({ role: "doctor" }, "encounter.read"), true);
  assert.equal(hasPermission({ role: "doctor" }, "encounter.write"), true);
});
test("financial and dispensing roles cannot read clinical encounters", () => {
  for (const role of ["cashier", "pharmacist", "optician", "manager", "auditor"]) assert.equal(hasPermission({ role }, "encounter.read"), false);
});
test("nurses can triage but cannot write doctor encounters", () => {
  assert.equal(hasPermission({ role: "nurse" }, "encounter.triage"), true);
  assert.equal(hasPermission({ role: "nurse" }, "encounter.write"), false);
});
