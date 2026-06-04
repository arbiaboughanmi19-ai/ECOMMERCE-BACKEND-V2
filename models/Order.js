const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    totalPrice: {
      type: Number,
      required: true,
    },

    discount: {
      type: Number,
      default: 0,
    },

    promoCode: {
      type: String,
      default: null,
    },

    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        supplier: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: false,  // ✅ null pour les produits créés par l'admin
          default: null,
        },
        quantity: { type: Number, required: true },
        price:    { type: Number, required: true },
      },
    ],

    shippingAddress: {
      type: String,
      required: true,
      default: "",
    },

    phone: {
      type: String,
      required: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "paid", "assigned", "shipped", "delivered", "cancelled"],
      default: "pending",
    },

    deliveryAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);