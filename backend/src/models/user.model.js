import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "Last name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: ["platform_admin", "admin", "doctor", "ophthalmologist", "optometrist", "receptionist", "nurse", "cashier", "pharmacist", "optician", "technician", "manager", "auditor"],
      default: "receptionist",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    specialization: {
      type: String,
      trim: true,
    },
    licenceNumber: {
      type: String,
      trim: true,
    },
    department: {
      type: String,
      trim: true,
    },
    organization: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
    branch: { type: mongoose.Schema.Types.ObjectId, ref: "Branch", index: true },
    staff: { type: mongoose.Schema.Types.ObjectId, ref: "Staff", unique: true, sparse: true },
    roleRef: { type: mongoose.Schema.Types.ObjectId, ref: "Role", index: true },
    accountStatus: { type: String, enum: ["INVITED", "ACTIVE", "DISABLED", "LOCKED"], default: "ACTIVE", index: true },
    mustChangePassword: { type: Boolean, default: false },
    disabledAt: Date,
    disabledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    disabledReason: String,
    lastLogin: {
      type: Date,
    },

    // ← new fields added INSIDE the schema ✅
    refreshToken: {
      type: String,
      select: false,
    },
    passwordResetToken: { type: String, select: false },
    passwordResetExpire: { type: Date, select: false },
    emailVerified: { type: Boolean },
    emailVerifiedAt: { type: Date },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpire: { type: Date, select: false },
  },
  {
    timestamps: true,
  }
);

// Pre-save: Hash Password
userSchema.pre("save", async function () {
  if (this.isNew && this.staff) this.mustChangePassword = true;
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Method: Compare Password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;
