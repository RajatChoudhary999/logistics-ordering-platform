const User = require("../Models/userModel");
const Product = require("../Models/productModel");
const Order = require("../Models/orderModel");
const OrderItem = require("../Models/orderItemModel");
const applyAssociations = require("./modelAssociations");

applyAssociations();

async function syncModels() {
  // Sync in dependency order so foreign keys can be created safely.
  await User.sync();
  await Product.sync();
  await Order.sync();
  await OrderItem.sync();
}

module.exports = syncModels;
