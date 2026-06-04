const express = require("express");
const router  = express.Router();
 
const {
  getAllUsers,
  getUserById,
  getCurrentUser,
  updateUser,
  deleteUser,
  approveUser,
  rejectUser,
  blockUser,
  unblockUser,        // ✅ nouveau
  getStats,
  getProductsBySupplier,
  getDeliveriesByAgent,
  updatePassword,
  getPaymentCard,
  addPaymentCard,
  simulatePayment
} = require("../controllers/user.controller");
 
const { protect }        = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
 
//
// 👑 ADMIN
//
router.get("/",            protect, authorizeRoles("admin"), getAllUsers);
router.get("/stats",       protect, authorizeRoles("admin"), getStats);
router.delete("/:id",      protect, authorizeRoles("admin"), deleteUser);
 
router.put("/:id/approve", protect, authorizeRoles("admin"), approveUser);
router.put("/:id/reject",  protect, authorizeRoles("admin"), rejectUser);
router.put("/:id/block",   protect, authorizeRoles("admin"), blockUser);
router.put("/:id/unblock", protect, authorizeRoles("admin"), unblockUser);  // ✅ nouveau
 
//
// 🛒 SUPPLIER
//
router.get("/my-products",   protect, authorizeRoles("supplier"), getProductsBySupplier);
 
//
// 🚚 DELIVERY
//
router.get("/my-deliveries", protect, authorizeRoles("delivery"), getDeliveriesByAgent);
 
//
// 💳 CLIENT (PAIEMENT) — routes /me/* AVANT /:id pour éviter les conflits
//
router.get( "/me/payment-card", protect, authorizeRoles("client"), getPaymentCard);
router.put( "/me/payment-card", protect, authorizeRoles("client"), addPaymentCard);
router.post("/me/payment",      protect, authorizeRoles("client"), simulatePayment);
 
//
// 👤 USER (PROFIL)
//
router.get("/me",          protect, getCurrentUser);
router.get("/:id",         protect, getUserById);
router.put("/:id",         protect, updateUser);
router.put("/:id/password",protect, updatePassword);
 
module.exports = router;