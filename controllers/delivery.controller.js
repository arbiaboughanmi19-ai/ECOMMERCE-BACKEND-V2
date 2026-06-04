const Delivery = require("../models/Delivery");
const Order = require("../models/Order");
const User = require("../models/User");

// 🟢 Créer une livraison (Admin)
exports.createDelivery = async (req, res) => {
  try {
    const { orderId, deliveryAgentId } = req.body;

    // Vérification des champs
    if (!orderId || !deliveryAgentId) {
      return res.status(400).json({ message: "OrderId and DeliveryAgentId are required" });
    }

    // Vérification que la commande existe
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Vérification que l’agent existe et a bien le rôle "delivery"
    const agent = await User.findById(deliveryAgentId);
    if (!agent || agent.role !== "delivery") {
      return res.status(400).json({ message: "Invalid delivery agent" });
    }

    // Création de la livraison
    const delivery = await Delivery.create({
      order: orderId,
      deliveryAgent: deliveryAgentId,
      status: "assigned", // ✅ statut initial
    });

    res.status(201).json(delivery);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 🔄 Mettre à jour le statut (Admin ou Livreur)
exports.updateDeliveryStatus = async (req, res) => {
  try {
    // ✅ Validation du statut
    const allowedStatus = ["pending", "assigned", "shipped", "delivered"];
    if (!allowedStatus.includes(req.body.status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const delivery = await Delivery.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    );

    if (!delivery) {
      return res.status(404).json({ message: "Delivery not found" });
    }

    res.json(delivery);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 👑 Voir toutes les livraisons (Admin)
exports.getAllDeliveries = async (req, res) => {
  try {
    const deliveries = await Delivery.find()
      .populate("order")
      .populate("deliveryAgent", "name email");
    res.json(deliveries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 🚚 Voir mes livraisons (Livreur)
exports.getMyDeliveries = async (req, res) => {
  try {
    const deliveries = await Delivery.find({ deliveryAgent: req.user._id })
      .populate({
        path: "order",
        populate: [
          { 
            path: "user",           // ✅ Populate les infos du client
            select: "name email phone"  // ✅ Champs à récupérer
          },
          {
            path: "items.product",  // ✅ Populate les produits
            select: "name price image"
          }
        ]
      })
      .populate("deliveryAgent", "name email");
    
    res.json(deliveries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 📊 Statistiques (Admin)
exports.getDeliveryStats = async (req, res) => {
  try {
    const stats = await Delivery.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};