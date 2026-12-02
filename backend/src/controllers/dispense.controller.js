import Dispense from "../models/dispense.model.js";
import Prescription from "../models/prescription.model.js";
import InventoryItem, { StockMovement } from "../models/inventory.model.js";
import { getBranchFilter, getPagination, isValidObjectId } from "../utils/requestHelpers.js";
import { writeAudit } from "../utils/audit.js";

const createDispense = async (req, res) => {
  const reserved = [];
  let dispense;
  try {
    if (!isValidObjectId(req.body.prescription) || !Array.isArray(req.body.items) || !req.body.items.length) return res.status(400).json({ message: "Prescription and items are required" });
    const prescription = await Prescription.findOne({ _id: req.body.prescription, status: { $in: ["issued", "active"] }, ...getBranchFilter(req) });
    if (!prescription) return res.status(404).json({ message: "Issued prescription not found" });
    for (const requested of req.body.items) {
      if (!isValidObjectId(requested.inventoryItem) || !Number.isInteger(Number(requested.quantity)) || Number(requested.quantity) < 1) throw new Error("Each dispensed item requires a valid item and positive integer quantity");
      const quantity = Number(requested.quantity);
      const item = await InventoryItem.findOneAndUpdate({ _id: requested.inventoryItem, category: "medication", ...getBranchFilter(req), quantity: { $gte: quantity } }, { $inc: { quantity: -quantity } }, { new: true });
      if (!item) throw new Error("Insufficient medication stock or item not found");
      reserved.push({ item, quantity, instructions: requested.instructions });
    }
    dispense = await Dispense.create({ organization: req.user.organization, branch: prescription.branch || req.user.branch, patient: prescription.patient, prescription: prescription._id, items: reserved.map(({ item, quantity, instructions }) => ({ inventoryItem: item._id, quantity, instructions })), dispensedBy: req.user._id });
    for (const { item, quantity } of reserved) await StockMovement.create({ organization: req.user.organization, item: item._id, type: "dispense", quantity: -quantity, balanceAfter: item.quantity, reason: "Prescription dispensing", reference: dispense._id.toString(), performedBy: req.user._id });
    await writeAudit(req, "prescription.dispensed", "Dispense", dispense._id, { prescription: prescription._id });
    return res.status(201).json({ dispense });
  } catch (error) {
    for (const { item, quantity } of reserved) await InventoryItem.updateOne({ _id: item._id, ...getBranchFilter(req) }, { $inc: { quantity } });
    if (dispense) {
      await StockMovement.deleteMany({ organization: req.user.organization, reference: dispense._id.toString() });
      await Dispense.deleteOne({ _id: dispense._id, organization: req.user.organization });
    }
    return res.status(400).json({ message: error.message });
  }
};

const listDispenses = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = getBranchFilter(req);
  const [dispenses, total] = await Promise.all([
    Dispense.find(filter).populate("patient", "medicalRecordNumber firstName lastName").populate("items.inventoryItem", "sku name").populate("dispensedBy", "firstName lastName").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Dispense.countDocuments(filter),
  ]);
  return res.json({ dispenses, total, page, limit });
};

export { createDispense, listDispenses };
