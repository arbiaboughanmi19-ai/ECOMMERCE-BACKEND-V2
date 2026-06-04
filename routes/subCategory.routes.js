const express = require("express");
const router = express.Router();

const {
  createSubCategory,
  getSubCategories,
  updateSubCategory,
  deleteSubCategory,
} = require("../controllers/SubCategory.controller");

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");


// Public
router.get("/", getSubCategories);

// Admin only
router.post("/", protect, authorizeRoles("admin"), createSubCategory);
router.put("/:id", protect, authorizeRoles("admin"), updateSubCategory);
router.delete("/:id", protect, authorizeRoles("admin"), deleteSubCategory);

module.exports = router;