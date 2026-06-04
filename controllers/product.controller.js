const Product = require("../models/Product");
const Category = require("../models/Category");
const SubCategory = require("../models/SubCategory");

// ✅ Create Product
exports.createProduct = async (req, res) => {
  try {
    const {
      name, description, price, stock,
      store, category, subcategory, tva
    } = req.body;

    if (!name || !price) {
      return res.status(400).json({ message: "Le nom et le prix sont requis" });
    }

    let imageUrl   = null;
    let imagesUrls = [];

    if (req.files && req.files.length > 0) {
      imagesUrls = req.files.map(f => f.path);
      imageUrl   = req.files[0].path;
    } else if (req.body.image) {
      imageUrl   = req.body.image;
      imagesUrls = req.body.images && Array.isArray(req.body.images)
        ? req.body.images
        : [imageUrl];
    }

    const product = new Product({
      name,
      description:  description || "",
      price,
      tva:          tva !== undefined ? Number(tva) : 7, 
      stock:        stock || 0,
      store:        store || null,
      category:     category || null,
      subcategory:  subcategory || null,
      supplier:     req.user.role === "admin" ? null : req.user.id,
      image:        imageUrl,
      images:       imagesUrls,
    });

    await product.save();

    const populatedProduct = await Product.findById(product._id)
      .populate("store")
      .populate("category")
      .populate("subcategory")
      .populate("supplier", "name email");

    res.status(201).json(populatedProduct);
  } catch (error) {
    console.error("CREATE PRODUCT ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ✅ Get All Products
exports.getProducts = async (req, res) => {
  try {
    const { search, category } = req.query;
    let query = {};

    if (category) query.category = category;

    if (search) {
      const regex = new RegExp(search, "i");
      const categories    = await Category.find({ name: regex }).select("_id");
      const subcategories = await SubCategory.find({ name: regex }).select("_id");

      const searchQuery = {
        $or: [
          { name: regex },
          { description: regex },
          { category:    { $in: categories.map(c => c._id) } },
          { subcategory: { $in: subcategories.map(s => s._id) } },
        ],
      };

      query = Object.keys(query).length > 0
        ? { $and: [query, searchQuery] }
        : searchQuery;
    }

    const products = await Product.find(query)
      .populate("store")
      .populate("category")
      .populate("subcategory")
      .populate("supplier", "name email");

    res.json(products);
  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ✅ Get One Product
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate("store")
      .populate("category")
      .populate("subcategory")
      .populate("supplier", "name email");

    if (!product) return res.status(404).json({ message: "Produit introuvable" });
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Update Product
exports.updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Produit introuvable" });

    const isAdmin = req.user.role === "admin";
    const isOwner = product.supplier &&
                    product.supplier.toString() === req.user.id.toString();

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: "Vous n'êtes pas autorisé à modifier ce produit" });
    }

    const updates = { ...req.body };

    // Convertir tva en number si présent
    if (updates.tva !== undefined) updates.tva = Number(updates.tva);

    if (req.files && req.files.length > 0) {
      const newImagesUrls = req.files.map(f => f.path);
      updates.images = newImagesUrls;
      updates.image  = newImagesUrls[0];
    }

    // Nettoyer les champs vides
    Object.keys(updates).forEach(key => {
      if (updates[key] === undefined || updates[key] === "") delete updates[key];
    });
    delete updates.supplier;

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    )
      .populate("store")
      .populate("category")
      .populate("subcategory")
      .populate("supplier", "name email");

    res.json(updatedProduct);
  } catch (error) {
    console.error("UPDATE PRODUCT ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ✅ Delete Product
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: "Produit introuvable" });

    const isAdmin = req.user.role === "admin";
    const isOwner = product.supplier &&
                    product.supplier.toString() === req.user.id.toString();

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: "Vous n'êtes pas autorisé à supprimer ce produit" });
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ message: "Produit supprimé avec succès" });
  } catch (error) {
    console.error("DELETE PRODUCT ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ✅ Get My Products (supplier)
exports.getMyProducts = async (req, res) => {
  try {
    if (req.user.role === "admin") {
      return res.status(403).json({ message: "Les admins n'ont pas de produits personnels" });
    }

    const products = await Product.find({ supplier: req.user.id })
      .populate("store")
      .populate("category")
      .populate("subcategory");

    res.json(products);
  } catch (error) {
    console.error("GET MY PRODUCTS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// ✅ Get Admin Products
exports.getAdminProducts = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Accès réservé aux admins" });
    }

    const products = await Product.find({ supplier: null })
      .populate("store")
      .populate("category")
      .populate("subcategory");

    res.json(products);
  } catch (error) {
    console.error("GET ADMIN PRODUCTS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};