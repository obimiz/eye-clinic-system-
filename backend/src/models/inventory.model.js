import mongoose from "mongoose";

const inventorySchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  sku: { type: String, required: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true, index: true },
  category: { type: String, enum: ["medication", "frame", "lens", "consumable", "accessory", "other"], required: true, index: true },
  description: String,
  unit: { type: String, default: "piece" },
  trackBatch: { type: Boolean, default: false },
  trackExpiry: { type: Boolean, default: false },
  sourceType: String,
  sourceId: mongoose.Schema.Types.ObjectId,
  reserved: { type: Number, min: 0, default: 0 },
  quantity: { type: Number, min: 0, default: 0 },
  reorderLevel: { type: Number, min: 0, default: 0 },
  unitCost: { type: Number, min: 0, default: 0 },
  sellingPrice: { type: Number, min: 0, default: 0 },
  batchNumber: String,
  expiryDate: Date,
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
inventorySchema.index({ organization: 1, branch: 1, sku: 1 }, { unique: true });

const movementSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
  item: { type: mongoose.Schema.Types.ObjectId, ref: "InventoryItem", required: true, index: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
  type: { type: String, enum: ["opening_stock", "stock_in", "stock_out", "receipt", "dispense", "adjustment", "adjustment_in", "adjustment_out", "return", "consumed", "expired", "damaged", "order_reserved", "order_released"], required: true },
  quantity: { type: Number, required: true },
  balanceAfter: { type: Number, min: 0, required: true },
  reason: String,
  reference: String,
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  referenceType: String,
  referenceId: String,
  idempotencyKey: { type: String, index: true },
}, { timestamps: true });

export const StockMovement = mongoose.model("StockMovement", movementSchema);
export default mongoose.model("InventoryItem", inventorySchema);
