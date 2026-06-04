const Store = require("../models/Store");

// ✅ Create Store (admin)
exports.createStore = async (req, res) => {
  try {
    const store = await Store.create(req.body);
    res.status(201).json(store);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Get All Stores
exports.getStores = async (req, res) => {
  try {
    const stores = await Store.find().populate("owner");
    res.json(stores);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Update Store
exports.updateStore = async (req, res) => {
  try {
    const store = await Store.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(store);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Delete Store
exports.deleteStore = async (req, res) => {
  try {
    await Store.findByIdAndDelete(req.params.id);
    res.json({ message: "Store supprimé avec succès" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Get My Store (supplier connecté)
exports.getMyStore = async (req, res) => {
  try {
    const store = await Store.findOne({ owner: req.user._id });
    if (!store) return res.status(404).json({ message: "Aucun store trouvé pour ce fournisseur" });
    res.json(store);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ✅ Create My Store (supplier connecté — entre juste le nom)
exports.createMyStore = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name?.trim())
      return res.status(400).json({ message: "Le nom du store est requis" });

    // Un supplier ne peut avoir qu'un seul store
    const existing = await Store.findOne({ owner: req.user._id });
    if (existing)
      return res.status(400).json({ message: "Vous avez déjà un store" });

    const store = await Store.create({
      name:       name.trim(),
      owner:      req.user._id,
      isVerified: false,
    });

    res.status(201).json(store);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};