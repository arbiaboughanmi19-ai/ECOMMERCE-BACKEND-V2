const Cart = require("../models/Cart");
const Product = require("../models/Product");


// Helper: Recalculate Total (Optimized)
const calculateTotal = async (cart) => {

  const products = await Product.find({
    _id: { $in: cart.items.map(i => i.product) }
  });

  // نحولوهم Map باش البحث يكون سريع
  const productMap = new Map();
  products.forEach(p => {
    productMap.set(p._id.toString(), p.price);
  });

  cart.totalPrice = 0;

  cart.items.forEach(item => {
    const price = productMap.get(item.product.toString());
    if (price) {
      cart.totalPrice += price * item.quantity;
    }
  });
};


//  Add To Cart
exports.addToCart = async (req, res) => {
  try {

    const { productId, quantity } = req.body;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({ message: "Invalid quantity" });
    }

    let cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      cart = await Cart.create({
        user: req.user._id,
        items: []
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const itemIndex = cart.items.findIndex(
      item => item.product.toString() === productId
    );

    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += quantity;
    } else {
      cart.items.push({ product: productId, quantity });
    }

    await calculateTotal(cart);
    await cart.save();

    res.json(cart);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


//  Get Cart
exports.getCart = async (req, res) => {
  try {

    const cart = await Cart.findOne({ user: req.user._id })
      .populate("items.product");

    if (!cart) {
      return res.json({ items: [], totalPrice: 0 });
    }

    res.json(cart);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


//  Update Quantity
exports.updateQuantity = async (req, res) => {
  try {

    const { quantity } = req.body;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({ message: "Invalid quantity" });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    const item = cart.items.find(
      item => item.product.toString() === req.params.productId
    );

    if (!item) {
      return res.status(404).json({ message: "Item not found in cart" });
    }

    item.quantity = quantity;

    await calculateTotal(cart);
    await cart.save();

    res.json(cart);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


//  Remove From Cart
exports.removeFromCart = async (req, res) => {
  try {

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    cart.items = cart.items.filter(
      item => item.product.toString() !== req.params.productId
    );

    await calculateTotal(cart);
    await cart.save();

    res.json(cart);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};