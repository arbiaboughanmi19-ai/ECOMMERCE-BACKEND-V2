const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },

    role: {
      type: String,
      enum: ["admin", "supplier", "client", "delivery"],
      default: "client",
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },

    isBlocked: { type: Boolean, default: false },

    region: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },

    // ✅ Champs de paiement
    paymentCard: {
      cardNumber: { type: String, required: false, unique: true, sparse: true },
      cvv: { type: String, required: false },
      expiryMonth: { type: Number, required: false },
      expiryYear: { type: Number, required: false },
      balance: { type: Number, default: 0 },
      codeClient: { type: String, default: "", trim: true }
    },

    // 🔐 Champs pour la réinitialisation du mot de passe
    resetPasswordToken: { type: String, default: undefined },
    resetPasswordExpire: { type: Date, default: undefined }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);