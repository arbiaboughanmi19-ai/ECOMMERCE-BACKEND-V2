const express = require("express");
const router = express.Router();

const deliveryController = require("../controllers/delivery.controller");
const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware"); // ✅ correction

// 🟢 Admin → Assigner une commande
router.post("/", protect, authorizeRoles("admin"), deliveryController.createDelivery);

// 🚚 Livreur → Voir ses livraisons
router.get("/my", protect, authorizeRoles("delivery"), deliveryController.getMyDeliveries);

// 🔄 Mettre à jour le statut
router.put("/:id/status", protect, authorizeRoles("admin", "delivery"), deliveryController.updateDeliveryStatus);

// 👑 Admin → Voir toutes les livraisons
router.get("/", protect, authorizeRoles("admin"), deliveryController.getAllDeliveries);

// 📊 Admin → Statistiques
router.get("/stats", protect, authorizeRoles("admin"), deliveryController.getDeliveryStats);

module.exports = router;