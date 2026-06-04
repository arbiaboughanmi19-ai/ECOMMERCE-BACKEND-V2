const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Promotion = require("../models/Promotion");
const User = require("../models/User");
const sendEmail = require("../utils/sendEmail");

// ─── Confirm Cart → Create Order ────────────────────────────────────────────
exports.confirmOrder = async (req, res) => {
  try {
    const { promoCode, address, phone } = req.body;

    if (!address || !address.trim())
      return res.status(400).json({ message: "L'adresse de livraison est requise" });
    if (!phone || !phone.trim())
      return res.status(400).json({ message: "Le numéro de téléphone est requis" });
    if (!/^[0-9]{8}$/.test(phone.trim()))
      return res.status(400).json({ message: "Veuillez entrer un numéro de téléphone valide (8 chiffres)" });

    let cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
    if (!cart) return res.status(400).json({ message: "Panier non trouvé" });

    // ÉTAPE 1 : Nettoyer les items null
    const originalLength = cart.items.length;
    cart.items = cart.items.filter(item => item && item.product !== null);
    if (cart.items.length !== originalLength) {
      console.log(`🧹 Nettoyage: ${originalLength - cart.items.length} références nulles supprimées`);
      await cart.save();
    }
    if (cart.items.length === 0)
      return res.status(400).json({ message: "Votre panier est vide" });

    // ÉTAPE 2 : Re-populer avec les suppliers
    await cart.populate({
      path: "items.product",
      populate: { path: "supplier", select: "_id name email" },
    });

    // ÉTAPE 3 : Vérifier chaque produit
    let total = 0;
    const orderItems   = [];
    const invalidItems = [];

    for (const item of cart.items) {
      if (!item.product) {
        invalidItems.push({ id: "inconnu", name: "Produit inexistant", reason: "Référence produit invalide" });
        continue;
      }
      if (!item.product.name || typeof item.product.name !== "string" || item.product.name.trim() === "") {
        invalidItems.push({ id: item.product._id, name: "Produit sans nom", reason: "Nom de produit invalide" });
        continue;
      }
      if (typeof item.product.price !== "number" || isNaN(item.product.price) || item.product.price <= 0) {
        invalidItems.push({ id: item.product._id, name: item.product.name, reason: `Prix invalide: ${item.product.price}` });
        continue;
      }
      if (item.product.stock < item.quantity) {
        invalidItems.push({
          id: item.product._id,
          name: item.product.name,
          reason: `Stock insuffisant (disponible: ${item.product.stock}, demandé: ${item.quantity})`,
        });
        continue;
      }
      total += item.product.price * item.quantity;
      orderItems.push({
        product:  item.product._id,
        supplier: item.product.supplier?._id || null,
        quantity: item.quantity,
        price:    item.product.price,
      });
    }

    // ÉTAPE 4 : Supprimer les items invalides du panier
    if (invalidItems.length > 0) {
      for (const invalid of invalidItems) {
        if (invalid.id && invalid.id !== "inconnu") {
          await Cart.updateOne(
            { user: req.user._id },
            { $pull: { items: { product: invalid.id } } }
          );
        }
      }
      if (orderItems.length === 0) {
        return res.status(400).json({
          message: "Votre panier ne contient que des produits invalides. Ils ont été supprimés. Veuillez rafraîchir la page et réessayer.",
          invalidItems,
        });
      }
    }

    if (orderItems.length === 0)
      return res.status(400).json({ message: "Aucun produit valide dans votre panier" });

    // ÉTAPE 5 : Appliquer la promotion
    let discount = 0;
    if (promoCode) {
      const promo = await Promotion.findOne({
        code:      promoCode.toUpperCase(),
        active:    true,
        expiresAt: { $gt: new Date() },
      });
      if (promo) {
        discount = (total * promo.discountPercent) / 100;
        total   -= discount;
      }
    }

    // ÉTAPE 6 : Créer la commande
    const order = await Order.create({
      user:            req.user._id,
      items:           orderItems,
      totalPrice:      total,
      discount,
      promoCode:       promoCode || null,
      shippingAddress: address.trim(),
      phone:           phone.trim(),
      status:          "pending",
    });

    // ÉTAPE 7 : Mettre à jour les stocks
    for (const item of cart.items) {
      if (item.product && item.product.stock >= item.quantity) {
        await Product.updateOne(
          { _id: item.product._id },
          { $inc: { stock: -item.quantity } }
        );
      }
    }

    // ÉTAPE 8 : Vider le panier
    cart.items      = [];
    cart.totalPrice = 0;
    await cart.save();

    // ÉTAPE 9 : Retourner la commande populée
    const populatedOrder = await Order.findById(order._id)
      .populate("items.product",  "name price image reference tva")
      .populate("items.supplier", "name email")
      .populate("user",           "name email");

    // ✅ ÉTAPE 10 : Envoyer le reçu par email
    try {
      const user    = populatedOrder.user;
      const orderId = populatedOrder._id.toString().slice(-8).toUpperCase();

      const now     = new Date();
      const dateStr = now.toLocaleDateString("fr-FR", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
      });
      const timeStr = now.toLocaleTimeString("fr-FR", {
        hour: "2-digit", minute: "2-digit"
      });

      const itemsRows = populatedOrder.items.map(item => {
        const tva       = item.product?.tva || 0;
        const priceTTC  = (item.price * (1 + tva / 100)).toFixed(2);
        const sousTotal = (parseFloat(priceTTC) * item.quantity).toFixed(2);
        return `
          <tr>
            <td style="padding:12px 10px;border-bottom:1px solid #f3f4f6;color:#374151">
              <strong>${item.product?.name || "Produit"}</strong>
              ${item.product?.reference
                ? `<br><span style="font-size:11px;color:#9ca3af;font-family:monospace">${item.product.reference}</span>`
                : ""}
            </td>
            <td style="padding:12px 10px;border-bottom:1px solid #f3f4f6;text-align:center;color:#374151">
              ${item.quantity}
            </td>
            <td style="padding:12px 10px;border-bottom:1px solid #f3f4f6;text-align:center;color:#6b7280">
              ${tva}%
            </td>
            <td style="padding:12px 10px;border-bottom:1px solid #f3f4f6;text-align:right;color:#374151">
              ${item.price} DT
            </td>
            <td style="padding:12px 10px;border-bottom:1px solid #f3f4f6;text-align:right;color:#374151">
              ${priceTTC} DT
            </td>
            <td style="padding:12px 10px;border-bottom:1px solid #f3f4f6;text-align:right;font-weight:bold;color:#1e3c72">
              ${sousTotal} DT
            </td>
          </tr>
        `;
      }).join("");

      await sendEmail({
        email:   user.email,
        subject: `🧾 Reçu de paiement , Ce reçu confirme que le paiement de votre commande
a été effectué avec succès. Émis automatiquement par Marketplace Tunisian Post
Merci de votre confiance.— Commande #${orderId}`,
        message: `Votre reçu de paiement pour la commande #${orderId} — Total : ${populatedOrder.totalPrice.toFixed(2)} DT`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">

            <!-- Header -->
            <div style="background:linear-gradient(135deg,#1e3c72,#2a5298);padding:36px 28px;text-align:center">
              <h1 style="color:white;margin:0 0 8px;font-size:26px;letter-spacing:-0.5px">
                🧾 Reçu de paiement
              </h1>
              <p style="color:rgba(255,255,255,0.85);margin:0;font-size:15px">
                Marketplace Tunisian Post
              </p>
            </div>

            <!-- Message de confirmation -->
            <div style="padding:20px 28px;background:#ecfdf5;border-bottom:1px solid #d1fae5;text-align:center">
              <p style="margin:0;color:#059669;font-size:15px;font-weight:bold">
                ✅ Ce reçu confirme que le paiement de votre commande a été effectué avec succès.
              </p>
            </div>

            <!-- Infos client et commande -->
            <div style="padding:24px 28px;background:#f9fafb;border-bottom:1px solid #e5e7eb">
              <table style="width:100%;border-collapse:collapse">
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px;width:45%">Nom et prénom</td>
                  <td style="padding:6px 0;font-weight:bold;text-align:right;color:#1e3c72;font-size:14px">
                    ${user.name}
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px">Email</td>
                  <td style="padding:6px 0;font-weight:bold;text-align:right;color:#374151">
                    ${user.email}
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px">N° Commande</td>
                  <td style="padding:6px 0;font-weight:bold;text-align:right;font-family:monospace;color:#1e3c72;font-size:15px">
                    #${orderId}
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px">Date de paiement</td>
                  <td style="padding:6px 0;font-weight:bold;text-align:right;color:#374151">
                    ${dateStr} à ${timeStr}
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px">Adresse de livraison</td>
                  <td style="padding:6px 0;font-weight:bold;text-align:right;color:#374151">
                    ${populatedOrder.shippingAddress}
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px">Téléphone</td>
                  <td style="padding:6px 0;font-weight:bold;text-align:right;color:#374151">
                    ${populatedOrder.phone}
                  </td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#6b7280;font-size:13px">Statut</td>
                  <td style="padding:6px 0;text-align:right">
                    <span style="background:#ecfdf5;color:#059669;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:bold">
                      ✅ Payée — En attente de traitement
                    </span>
                  </td>
                </tr>
              </table>
            </div>

            <!-- Articles -->
            <div style="padding:24px 28px">
              <h3 style="margin:0 0 16px;color:#1e3c72;font-size:16px">Détail des articles</h3>
              <table style="width:100%;border-collapse:collapse;font-size:13px">
                <thead>
                  <tr style="background:#f3f4f6">
                    <th style="padding:10px;text-align:left;color:#6b7280;font-size:11px;text-transform:uppercase;letter-spacing:0.05em">Article</th>
                    <th style="padding:10px;text-align:center;color:#6b7280;font-size:11px;text-transform:uppercase">Qté</th>
                    <th style="padding:10px;text-align:center;color:#6b7280;font-size:11px;text-transform:uppercase">TVA</th>
                    <th style="padding:10px;text-align:right;color:#6b7280;font-size:11px;text-transform:uppercase">Prix HT</th>
                    <th style="padding:10px;text-align:right;color:#6b7280;font-size:11px;text-transform:uppercase">Prix TTC</th>
                    <th style="padding:10px;text-align:right;color:#6b7280;font-size:11px;text-transform:uppercase">Sous-total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsRows}
                </tbody>
              </table>
            </div>

            <!-- Total -->
            <div style="padding:20px 28px;background:#f9fafb;border-top:1px solid #e5e7eb">
              ${populatedOrder.discount > 0 ? `
                <div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:14px">
                  <span style="color:#6b7280">Remise (${populatedOrder.promoCode})</span>
                  <span style="color:#059669;font-weight:bold">− ${populatedOrder.discount.toFixed(2)} DT</span>
                </div>
              ` : ""}
              <div style="display:flex;justify-content:space-between;align-items:center;padding-top:14px;border-top:2px solid #1e3c72">
                <span style="font-size:18px;font-weight:bold;color:#1e3c72">Total payé (TTC)</span>
                <span style="font-size:26px;font-weight:bold;color:#1e3c72">
                  ${populatedOrder.totalPrice.toFixed(2)} DT
                </span>
              </div>
            </div>

            <!-- Livraison -->
            <div style="padding:16px 28px;background:#eff6ff;border-top:1px solid #dbeafe;text-align:center">
              <p style="margin:0;color:#2563eb;font-size:13px">
                🚚 <strong>Livraison estimée :</strong> 2 à 3 jours ouvrables après confirmation.
              </p>
            </div>

            <!-- Footer -->
            <div style="padding:24px 28px;text-align:center;border-top:1px solid #e5e7eb;background:#fff">
              <p style="font-size:13px;color:#374151;margin:0 0 8px;font-weight:500">
                Émis automatiquement par <strong>Marketplace Tunisian Post</strong>
              </p>
              <p style="font-size:13px;color:#374151;margin:0 0 12px">
                Merci de votre confiance.
              </p>
              <p style="font-size:11px;color:#9ca3af;margin:0">
                Cet email a été envoyé automatiquement — merci de ne pas y répondre.
              </p>
            </div>
          </div>
        `,
      });

      console.log("✅ Reçu de paiement envoyé à :", user.email);
    } catch (emailError) {
      console.error("⚠️ Erreur envoi reçu (commande créée quand même):", emailError.message);
    }

    res.status(201).json({
      success: true,
      message: "Commande confirmée avec succès",
      order:   populatedOrder,
    });
  } catch (error) {
    console.error("CONFIRM ORDER ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Client → My Orders ─────────────────────────────────────────────────────
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate("items.product",  "name price image barcode reference tva")
      .populate("items.supplier", "name email")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error("GET MY ORDERS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Admin → All Orders ─────────────────────────────────────────────────────
exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user",           "name email phone")
      .populate("items.product",  "name price image barcode reference tva")
      .populate("items.supplier", "name email")
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error("GET ALL ORDERS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Get Order By ID ────────────────────────────────────────────────────────
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("user",           "name email phone")
      .populate("items.product",  "name price image barcode reference tva")
      .populate("items.supplier", "name email")
      .populate("deliveryAgent",  "name email phone");

    if (!order) return res.status(404).json({ message: "Commande non trouvée" });
    res.json(order);
  } catch (error) {
    console.error("GET ORDER BY ID ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Assign Delivery (Admin) ────────────────────────────────────────────────
exports.assignDelivery = async (req, res) => {
  try {
    const { deliveryId } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { deliveryAgent: deliveryId, status: "assigned" },
      { new: true }
    );
    if (!order) return res.status(404).json({ message: "Commande non trouvée" });
    res.json(order);
  } catch (error) {
    console.error("ASSIGN DELIVERY ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Update Order Status (Admin & Supplier) ─────────────────────────────────
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const { id }     = req.params;
    const userRole   = req.user.role;
    const userId     = req.user._id;

    const validStatuses = ["pending", "paid", "assigned", "shipped", "delivered", "cancelled"];
    if (!validStatuses.includes(status))
      return res.status(400).json({ message: "Statut invalide" });

    const order = await Order.findById(id).populate("items.product", "supplier name");
    if (!order) return res.status(404).json({ message: "Commande non trouvée" });

    if (userRole === "supplier") {
      const hasSupplierProducts = order.items.some(
        item => item.supplier && item.supplier.toString() === userId.toString()
      );
      if (!hasSupplierProducts)
        return res.status(403).json({ message: "Vous ne pouvez pas modifier cette commande" });
      if (status !== "shipped")
        return res.status(403).json({ message: "Vous ne pouvez que marquer comme expédiée" });
      if (order.status !== "pending")
        return res.status(400).json({ message: "Cette commande ne peut plus être expédiée" });
    }

    const updatedOrder = await Order.findByIdAndUpdate(id, { status }, { new: true });
    res.json({ success: true, message: "Statut mis à jour avec succès", order: updatedOrder });
  } catch (error) {
    console.error("UPDATE ORDER STATUS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Supplier → My Sales (delivered only) ───────────────────────────────────
exports.getMySales = async (req, res) => {
  try {
    const supplierId = req.user._id;
    const orders = await Order.find({ status: "delivered", "items.supplier": supplierId })
      .populate("items.product", "name price image barcode reference tva")
      .populate("user",          "name email phone")
      .sort({ createdAt: -1 });

    const cleanedOrders = orders.map(order => {
      const filteredItems = order.items.filter(
        item => item.supplier && item.supplier.toString() === supplierId.toString()
      );
      const supplierTotal = filteredItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      return { ...order.toObject(), items: filteredItems, supplierTotal };
    });

    res.json(cleanedOrders);
  } catch (error) {
    console.error("GET MY SALES ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Supplier → My Orders ────────────────────────────────────────────────────
exports.getSupplierOrders = async (req, res) => {
  try {
    const supplierId = req.user._id;
    const orders = await Order.find({ "items.supplier": supplierId })
      .populate("items.product", "name price image barcode reference tva")
      .populate("user",          "name email phone")
      .sort({ createdAt: -1 });

    const cleanedOrders = orders.map(order => {
      const filteredItems = order.items.filter(
        item => item.supplier && item.supplier.toString() === supplierId.toString()
      );
      const supplierTotal = filteredItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      return { ...order.toObject(), items: filteredItems, supplierTotal };
    });

    res.json(cleanedOrders);
  } catch (error) {
    console.error("SUPPLIER ORDERS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Update Order Address ────────────────────────────────────────────────────
exports.updateOrderAddress = async (req, res) => {
  try {
    const { id }      = req.params;
    const { address } = req.body;
    const order       = await Order.findById(id);
    if (!order) return res.status(404).json({ message: "Commande non trouvée" });
    if (order.user.toString() !== req.user._id.toString() && req.user.role !== "admin")
      return res.status(403).json({ message: "Non autorisé" });
    order.shippingAddress = address;
    await order.save();
    res.json({ message: "Adresse mise à jour avec succès", order });
  } catch (error) {
    console.error("UPDATE ADDRESS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Update Order Phone ──────────────────────────────────────────────────────
exports.updateOrderPhone = async (req, res) => {
  try {
    const { id }    = req.params;
    const { phone } = req.body;
    const order     = await Order.findById(id);
    if (!order) return res.status(404).json({ message: "Commande non trouvée" });
    if (order.user.toString() !== req.user._id.toString() && req.user.role !== "admin")
      return res.status(403).json({ message: "Non autorisé" });
    order.phone = phone;
    await order.save();
    res.json({ message: "Téléphone mis à jour avec succès", order });
  } catch (error) {
    console.error("UPDATE PHONE ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Cancel Order (Client) ───────────────────────────────────────────────────
exports.cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order  = await Order.findById(id);
    if (!order) return res.status(404).json({ message: "Commande non trouvée" });
    if (order.user.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "Vous ne pouvez pas annuler cette commande" });
    if (order.status !== "pending")
      return res.status(400).json({ message: "Seules les commandes en attente peuvent être annulées" });
    order.status = "cancelled";
    await order.save();
    res.json({ success: true, message: "Commande annulée avec succès", order });
  } catch (error) {
    console.error("CANCEL ORDER ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};