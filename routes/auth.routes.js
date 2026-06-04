const express = require("express");
const router = express.Router();
const { register, login, forgotPassword, resetPassword } = require("../controllers/auth.controller");

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);   // ← Ajout
router.post("/reset-password", resetPassword);     // ← Ajout

module.exports = router;