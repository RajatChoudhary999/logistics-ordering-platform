const User = require("../Models/userModel");
const Product = require("../Models/productModel");
const Order = require("../Models/orderModel");
const OrderItem = require("../Models/orderItemModel");

let associationsApplied = false;

function applyAssociations() {
  if (associationsApplied) {
    return;
  }

  // Centralizing associations keeps model files smaller and avoids circular setup issues.
  User.hasMany(Order, { foreignKey: "user_id", as: "orders" });
  Order.belongsTo(User, { foreignKey: "user_id", as: "user" });

  Order.hasMany(OrderItem, { foreignKey: "order_id", as: "items" });
  OrderItem.belongsTo(Order, { foreignKey: "order_id", as: "order" });

  Product.hasMany(OrderItem, { foreignKey: "product_id", as: "order_items" });
  OrderItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

  associationsApplied = true;
}

module.exports = applyAssociations;
