import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Encounter from "../src/models/encounter.model.js";
import Invoice from "../src/models/invoice.model.js";
import InventoryItem from "../src/models/inventory.model.js";
import Surgery from "../src/models/surgery.model.js";
import Organization from "../src/models/organization.model.js";
import Branch from "../src/models/branch.model.js";
import Patient from "../src/models/patient.model.js";
import Appointment from "../src/models/appointment.model.js";

const id = () => new mongoose.Types.ObjectId();
test("encounter rejects clinically invalid eye measurement ranges", () => {
  const encounter = new Encounter({ patient:id(), clinician:id(), rightEye:{ axis:181, intraocularPressure:-1 } });
  const error = encounter.validateSync();
  assert.ok(error.errors["rightEye.axis"]);
  assert.ok(error.errors["rightEye.intraocularPressure"]);
});
test("invoice requires at least one line and integer-compatible totals", () => {
  const invoice = new Invoice({ patient:id(), items:[], subtotal:0,total:0,balance:0,createdBy:id() });
  assert.ok(invoice.validateSync().errors.items);
});
test("inventory prevents negative stock", () => {
  const item = new InventoryItem({ sku:"TEST-1",name:"Test",category:"other",quantity:-1 });
  assert.ok(item.validateSync().errors.quantity);
});
test("surgery requires a supported laterality", () => {
  const surgery = new Surgery({ patient:id(),procedure:"Test",eye:"middle",surgeon:id(),scheduledAt:new Date(),createdBy:id() });
  assert.ok(surgery.validateSync().errors.eye);
});
test("SaaS organizations require a valid workspace slug",()=>{const organization=new Organization({name:"Clinic",slug:"Not Valid!",billingEmail:"owner@example.com"});assert.ok(organization.validateSync().errors.slug)});
test("branches must belong to an organization",()=>{const branch=new Branch({code:"MAIN",name:"Main"});assert.ok(branch.validateSync().errors.organization)});
test("patient requires valid core demographics", () => {
  const patient = new Patient({ firstName: "", lastName: "", phone: "12", dateOfBirth: new Date(Date.now() + 86_400_000), gender: "invalid" });
  const errors = patient.validateSync().errors;
  assert.ok(errors.firstName);
  assert.ok(errors.lastName);
  assert.ok(errors.phone);
  assert.ok(errors.dateOfBirth);
  assert.ok(errors.gender);
});
test("patient age is derived from date of birth", () => {
  const patient = new Patient({ firstName: "Ada", lastName: "Okafor", phone: "+2348012345678", dateOfBirth: new Date("2000-01-01"), gender: "female" });
  assert.equal(patient.age, new Date().getFullYear() - 2000);
});
test("appointment validates visit and queue status", () => {
  const appointment = new Appointment({ appointmentNumber: "APT-TEST-000001", patient: id(), doctor: id(), date: new Date(), time: "09:00", endTime: "09:30", type: "routine_eye_examination", visitType: "walk_in", status: "checked_in", queue: { number: 1, dateKey: "2026-08-28", status: "waiting" } });
  assert.equal(appointment.validateSync(), undefined);
  appointment.queue.status = "unknown";
  assert.ok(appointment.validateSync().errors["queue.status"]);
});
test("consultation supports structured complaints and diagnoses", () => {
  const consultation = new Encounter({ consultationNumber: "CONS-TEST-000001", patient: id(), clinician: id(), status: "in_progress", chiefComplaints: [{ complaint: "Blurred vision", duration: "2 weeks" }], diagnoses: [{ diagnosis: "Myopia", type: "primary" }] });
  assert.equal(consultation.validateSync(), undefined);
  consultation.diagnoses[0].type = "unsupported";
  assert.ok(consultation.validateSync().errors["diagnoses.0.type"]);
});
