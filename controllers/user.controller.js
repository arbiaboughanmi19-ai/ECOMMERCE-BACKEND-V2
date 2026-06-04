const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Delivery = require("../models/Delivery");
const bcrypt = require("bcryptjs");
const sendEmail = require("../utils/sendEmail");

//
// 👤 USER → Récupérer son propre profil (connecté)
//
exports.getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }
    res.json(user);
  } catch (error) {
    console.error("GET CURRENT USER ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

//
// 👑 ADMIN → Get all users
//
exports.getAllUsers = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Access denied" });
    }
    const users = await User.find().select("-password");
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 👤 USER → Get profile by ID
//
exports.getUserById = async (req, res) => {
  try {
    if (
      req.user._id.toString() !== req.params.id &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({ message: "Access denied" });
    }
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 👤 USER → Update profile
//
exports.updateUser = async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: "Access denied" });
    }
    const { name, email, phone, address, city, region } = req.body;
    const updates = {};
    if (name)    updates.name    = name;
    if (email)   updates.email   = email;
    if (phone)   updates.phone   = phone;
    if (address) updates.address = address;
    if (city)    updates.city    = city;
    if (region)  updates.region  = region;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    ).select("-password");

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// ✅ USER → Update password
//
exports.updatePassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { oldPassword, newPassword } = req.body;

    if (req.user._id.toString() !== id) {
      return res.status(403).json({ message: "Non autorisé" });
    }
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ message: "Le mot de passe doit contenir au moins 4 caractères" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "Utilisateur non trouvé" });

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) return res.status(400).json({ message: "Ancien mot de passe incorrect" });

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Mot de passe mis à jour avec succès" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 👑 ADMIN → Delete user
//
exports.deleteUser = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin only" });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: "User deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 👑 ADMIN → Approve user
//
exports.approveUser = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin only" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status: "approved" },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    // ✅ Email d'approbation
    await sendEmail({
      email:   user.email,
      subject: "✅ Votre compte a été approuvé",
      message: `Bonjour ${user.name},\n\nVotre compte a été approuvé par l'administrateur. Vous pouvez maintenant vous connecter à la plateforme.\n\nBienvenue parmi nous !`,
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 👑 ADMIN → Reject user
//
exports.rejectUser = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin only" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status: "rejected" },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    // ✅ Email de rejet
    await sendEmail({
      email:   user.email,
      subject: "❌ Votre compte a été rejeté",
      message: `Bonjour ${user.name},\n\nNous sommes désolés, votre demande de compte a été rejetée par l'administrateur.\n\nPour plus d'informations, contactez le support.`,
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 👑 ADMIN → Block user
//
exports.blockUser = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin only" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked: true },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    // ✅ Email de blocage
    await sendEmail({
      email:   user.email,
      subject: "🚫 Votre compte a été bloqué",
      message: `Bonjour ${user.name},\n\nVotre compte a été bloqué par l'administrateur.\n\nPour plus d'informations, contactez le support.`,
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// ✅ ADMIN → Unblock user
//
exports.unblockUser = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admin only" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked: false },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    // ✅ Email de déblocage
    await sendEmail({
      email:   user.email,
      subject: "✅ Votre compte a été débloqué",
      message: `Bonjour ${user.name},\n\nVotre compte a été débloqué par l'administrateur. Vous pouvez à nouveau vous connecter à la plateforme.\n\nCordialement.`,
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 📊 ADMIN → Dashboard Stats
//
exports.getStats = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Access denied" });
    }
    const users    = await User.countDocuments();
    const products = await Product.countDocuments();
    const orders   = await Order.countDocuments();

    const revenue = await Order.aggregate([
      { $match: { status: "delivered" } },
      { $group: { _id: null, total: { $sum: "$totalPrice" } } }
    ]);

    res.json({
      users,
      products,
      orders,
      revenue: revenue[0]?.total || 0,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 🏪 SUPPLIER → Get his products
//
exports.getProductsBySupplier = async (req, res) => {
  try {
    const products = await Product.find({ supplier: req.user._id });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 🚚 DELIVERY → Get his deliveries
//
exports.getDeliveriesByAgent = async (req, res) => {
  try {
    const deliveries = await Delivery.find({ deliveryAgent: req.user._id }).populate("order");
    res.json(deliveries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//
// 💳 CLIENT → Récupérer sa carte bancaire
//
exports.getPaymentCard = async (req, res) => {
  try {
    if (req.user.role !== "client") {
      return res.status(403).json({ message: "Clients only" });
    }

    const user = await User.findById(req.user._id).select("paymentCard");

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    res.json(user.paymentCard || {
      cardNumber:  "",
      cvv:         "",
      expiryMonth: "",
      expiryYear:  "",
      balance:     0,
      codeClient:  ""
    });
  } catch (error) {
    console.error("GET PAYMENT CARD ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

//
// 💳 CLIENT → Ajouter/Mettre à jour sa carte et solde
//
exports.addPaymentCard = async (req, res) => {
  try {
    if (req.user.role !== "client") {
      return res.status(403).json({ message: "Clients only" });
    }

    const { cardNumber, cvv, expiryMonth, expiryYear, balance, codeClient } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        paymentCard: {
          cardNumber,
          cvv,
          expiryMonth,
          expiryYear,
          balance:    balance    || 0,
          codeClient: codeClient || ""
        }
      },
      { new: true, runValidators: true }
    ).select("-password");

    res.json(user);
  } catch (error) {
    console.error("ADD PAYMENT CARD ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

//
// 💳 CLIENT →  un paiement
//
exports.simulatePayment = async (req, res) => {
  try {
    const { cardNumber, cvv, expiryMonth, expiryYear, amount, codeClient } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: "Montant invalide" });
    }

    const client = await User.findById(req.user._id);

    if (!client) {
      return res.status(404).json({ message: "Utilisateur non trouvé" });
    }

    if (!client.paymentCard || !client.paymentCard.cardNumber) {
      return res.status(400).json({ message: "Aucune carte enregistrée" });
    }

    // Vérifier les informations de la carte
    if (
      client.paymentCard.cardNumber  !== cardNumber  ||
      client.paymentCard.cvv         !== cvv         ||
      client.paymentCard.expiryMonth !== expiryMonth ||
      client.paymentCard.expiryYear  !== expiryYear
    ) {
      return res.status(400).json({ message: "Informations de carte incorrectes" });
    }

    // Vérifier le code client si fourni
    if (codeClient && client.paymentCard.codeClient !== codeClient) {
      return res.status(400).json({ message: "Code client incorrect" });
    }

    // Vérifier la date d'expiration
    const now          = new Date();
    const currentYear  = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (
      expiryYear < currentYear ||
      (expiryYear === currentYear && expiryMonth < currentMonth)
    ) {
      return res.status(400).json({ message: "Carte expirée" });
    }

    // Vérifier le solde
    if (client.paymentCard.balance < amount) {
      return res.status(400).json({ message: "Solde insuffisant" });
    }

    // Débiter le solde
    client.paymentCard.balance -= amount;
    await client.save();

    res.json({
      message:    `Paiement de ${amount} DT effectué avec succès`,
      newBalance: client.paymentCard.balance
    });
  } catch (error) {
    console.error("SIMULATE PAYMENT ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};