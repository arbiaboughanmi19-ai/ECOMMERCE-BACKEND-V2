const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const router = express.Router();
const upload = require("../middleware/upload");

const {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getMyProducts,
} = require("../controllers/product.controller");

// ✅ Créer un produit (supplier ou admin) avec upload d'image
router.post("/", protect, authorizeRoles("supplier", "admin"), upload.array("images", 6), createProduct);

// ✅ Récupérer tous les produits (public)
router.get("/", getProducts);

// ✅ Récupérer mes produits (supplier connecté)
router.get("/my", protect, authorizeRoles("supplier"), getMyProducts);


// ✅ Récupérer un produit par ID (public)
router.get("/:id", getProductById);

// ✅ Mettre à jour un produit (supplier ou admin)
router.put("/:id", protect, authorizeRoles("supplier" ,"admin"), upload.array("images", 6), updateProduct);

// ✅ Supprimer un produit (supplier ou admin)
router.delete("/:id", protect, authorizeRoles("supplier" ,"admin"), deleteProduct);

module.exports = router;