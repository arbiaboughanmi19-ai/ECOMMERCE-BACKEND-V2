const express = require("express");
const router = express.Router();

const {
  confirmOrder,
  getMyOrders,
  getAllOrders,
  assignDelivery,
  updateOrderStatus,
  getMySales,
  getSupplierOrders   // ✅ nouveau contrôleur
} = require("../controllers/order.controller");

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const orderController = require("../controllers/order.controller");

// 👤 Client : confirmer et voir ses commandes
router.post("/confirm", protect, authorizeRoles("client"), confirmOrder);
router.get("/my", protect, authorizeRoles("client"), getMyOrders);

// 🛠️ Admin : voir toutes les commandes et gérer leur statut
router.get("/", protect, authorizeRoles("admin"), getAllOrders);
router.put("/:id/assign", protect, authorizeRoles("admin"), assignDelivery);
router.put("/:id/status", protect, authorizeRoles("admin" , "supplier"), updateOrderStatus);

// 🏪 Fournisseur : voir ses ventes
router.get("/sales", protect, authorizeRoles("supplier"), getMySales);

// 🏪 Fournisseur : voir ses commandes (corrigé)
router.get("/supplier", protect, authorizeRoles("supplier"), getSupplierOrders);

// Mettre à jour l'adresse d'une commande
router.put("/:id/address", protect, orderController.updateOrderAddress);
module.exports = router;