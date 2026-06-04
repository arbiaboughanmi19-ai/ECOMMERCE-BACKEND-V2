const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      unique: true,
      sparse: true,
    },
    name: {
      type: String,
      required: true,
    },
    description: String,
    price: {
      type: Number,
      required: true,
    },
    tva: {
      type: Number,
      enum: [0, 7, 13, 20],
      default: 7,
    },
    stock: {
      type: Number,
      default: 0,
    },
    store: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Store",
      required: false,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
    },
    subcategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubCategory",
    },
    image: {
      type: String,
      default: null,
    },
    images: {
      type: [String],
      default: [],
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      default: null,
    },
  },
  { timestamps: true }
);

// ✅ Hook corrigé : pas de next()
productSchema.pre("save", async function() {
  if (!this.reference) {
    const count = await mongoose.model("Product").countDocuments();
    this.reference = `PRD-${String(count + 1).padStart(5, "0")}`;
  }
});

module.exports = mongoose.model("Product", productSchema);