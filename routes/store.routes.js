const express = require("express");
const router  = express.Router();
const {
  createStore,
  getStores,
  updateStore,
  deleteStore,
  getMyStore,
  createMyStore,
} = require("../controllers/store.controller");
const { protect }        = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

// ✅ Routes /my AVANT /:id pour éviter les conflits
router.get( "/my", protect, authorizeRoles("supplier"), getMyStore);
router.post("/my", protect, authorizeRoles("supplier"), createMyStore);

router.post(   "/",    createStore);
router.get(    "/",    getStores);
router.put(    "/:id", updateStore);
router.delete( "/:id", deleteStore);

module.exports = router;