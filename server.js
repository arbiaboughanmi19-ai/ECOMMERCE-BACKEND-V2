const express = require("express");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const deliveryRoutes = require("./routes/delivery.routes");
const cors = require ("cors") ;

dotenv.config();
connectDB();

const app = express();
app.use (cors()) ;
app.use(express.json());

// ✅ rendre le dossier uploads accessible
app.use("/uploads", express.static("uploads"));

// Pour form-data (texte + fichiers)
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/categories", require("./routes/category.routes"));
app.use("/api/products", require("./routes/product.routes"));
app.use("/api/orders", require("./routes/order.routes"));
app.use("/api/stores", require("./routes/store.routes"));
app.use("/api/users", require("./routes/user.routes"));
app.use("/api/subcategories", require("./routes/subCategory.routes"));
app.use("/api/cart", require("./routes/cart.routes"));
app.use("/api/deliveries", deliveryRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});