const SubCategory = require("../models/SubCategory");
const Category = require("../models/Category");


// Create SubCategory (Admin)
exports.createSubCategory = async (req, res) => {
  try {
    const { name, category } = req.body;

    // نتأكد category موجودة
    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      return res.status(404).json({ message: "Category not found" });
    }

    const subCategory = await SubCategory.create({
      name,
      category,
    });

    res.status(201).json(subCategory);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// Get All SubCategories
exports.getSubCategories = async (req, res) => {
  try {
    const subCategories = await SubCategory.find()
      .populate("category", "name")
      .sort({ createdAt: -1 });

    res.json(subCategories);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// Update SubCategory (Admin)
exports.updateSubCategory = async (req, res) => {
  try {
    const subCategory = await SubCategory.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    if (!subCategory) {
      return res.status(404).json({ message: "SubCategory not found" });
    }

    res.json(subCategory);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// Delete SubCategory (Admin)
exports.deleteSubCategory = async (req, res) => {
  try {
    const subCategory = await SubCategory.findByIdAndDelete(req.params.id);

    if (!subCategory) {
      return res.status(404).json({ message: "SubCategory not found" });
    }

    res.json({ message: "SubCategory deleted successfully" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};