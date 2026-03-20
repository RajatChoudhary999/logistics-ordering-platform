const { randomUUID } = require("crypto");
const asyncHandler = require("express-async-handler");
const { Op, fn, col } = require("sequelize");
const { sequelize } = require("../config/dbConnection");
const applyAssociations = require("../config/modelAssociations");
const Product = require("../Models/productModel");
const Order = require("../Models/orderModel");
const OrderItem = require("../Models/orderItemModel");
const User = require("../Models/userModel");

applyAssociations();

const VALID_ORDER_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED"];

function parseDateInput(value, fieldName) {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    const error = new Error(`${fieldName} must be a valid date`);
    error.statusCode = 400;
    throw error;
  }

  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);

  if (isDateOnly && fieldName === "from") {
    parsed.setHours(0, 0, 0, 0);
  }

  if (isDateOnly && fieldName === "to") {
    parsed.setHours(23, 59, 59, 999);
  }

  return parsed;
}

function buildOrderFilters(query) {
  const where = {
    // Users only see their own orders on the protected listing endpoint.
    user_id: query.userId,
  };

  if (query.status) {
    const normalizedStatus = query.status.toUpperCase();

    if (!VALID_ORDER_STATUSES.includes(normalizedStatus)) {
      const error = new Error("Status must be one of PENDING, CONFIRMED, CANCELLED");
      error.statusCode = 400;
      throw error;
    }

    where.status = normalizedStatus;
  }

  if (query.from || query.to) {
    where.created_at = {};

    if (query.from) {
      where.created_at[Op.gte] = parseDateInput(query.from, "from");
    }

    if (query.to) {
      where.created_at[Op.lte] = parseDateInput(query.to, "to");
    }
  }

  return where;
}

const createOrder = asyncHandler(async (req, res) => {
  const { items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400);
    throw new Error("At least one order item is required");
  }

  const normalizedItems = items.map((item) => ({
    sku: item?.sku,
    qty: Number(item?.qty),
  }));

  if (
    normalizedItems.some(
      (item) => !item.sku || !Number.isInteger(item.qty) || item.qty <= 0,
    )
  ) {
    res.status(400);
    throw new Error("Each item must include a valid sku and qty greater than 0");
  }

  const transaction = await sequelize.transaction();

  try {
    const requestedSkus = [...new Set(normalizedItems.map((item) => item.sku))];
    const products = await Product.findAll({
      where: { sku: requestedSkus },
      order: [["id", "ASC"]],
      // Row-level locks prevent concurrent requests from reading the same stock
      // and both succeeding before the quantity is reduced.
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (products.length !== requestedSkus.length) {
      res.status(404);
      throw new Error("One or more products do not exist");
    }

    const productsBySku = new Map(products.map((product) => [product.sku, product]));
    let totalAmount = 0;

    for (const item of normalizedItems) {
      const product = productsBySku.get(item.sku);

      if (product.stock_qty < item.qty) {
        res.status(400);
        throw new Error(`Insufficient stock for SKU ${item.sku}`);
      }

      product.stock_qty -= item.qty;
      totalAmount += Number(product.price) * item.qty;
      await product.save({ transaction });
    }

    // The order header and all order items are written in the same transaction.
    // If any step fails, the entire order rolls back with stock restoration.
    const order = await Order.create(
      {
        user_id: req.user.id,
        order_number: `ORD-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`,
        status: "PENDING",
        total_amount: totalAmount.toFixed(2),
      },
      { transaction },
    );

    await OrderItem.bulkCreate(
      normalizedItems.map((item) => {
        const product = productsBySku.get(item.sku);

        return {
          order_id: order.id,
          product_id: product.id,
          quantity: item.qty,
          unit_price: product.price,
        };
      }),
      { transaction },
    );

    await transaction.commit();

    const createdOrder = await Order.findByPk(order.id, {
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [{ model: Product, as: "product", attributes: ["id", "name", "sku"] }],
        },
      ],
    });

    res.status(201).json(createdOrder);
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    throw error;
  }
});

const getOrders = asyncHandler(async (req, res) => {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 10);

  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
    res.status(400);
    throw new Error("Page and limit must be positive integers");
  }

  let where;

  try {
    where = buildOrderFilters({
      ...req.query,
      userId: req.user.id,
    });
  } catch (error) {
    res.status(error.statusCode || 400);
    throw error;
  }

  const totalOrders = await Order.count({ where });
  const orders = await Order.findAll({
    where,
    include: [
      {
        model: OrderItem,
        as: "items",
        attributes: [],
      },
      {
        model: User,
        as: "user",
        attributes: ["id", "email"],
      },
    ],
    attributes: [
      "id",
      "order_number",
      "status",
      "total_amount",
      "created_at",
      // The requirement asks for total item count per order, so we aggregate item quantities.
      [fn("COALESCE", fn("SUM", col("items.quantity")), 0), "total_item_count"],
    ],
    group: ["orders.id", "user.id"],
    order: [["created_at", "DESC"]],
    limit,
    offset: (page - 1) * limit,
    subQuery: false,
  });

  res.json({
    page,
    limit,
    total: totalOrders,
    data: orders,
  });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const order = await Order.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id,
      },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!order) {
      res.status(404);
      throw new Error("Order not found");
    }

    if (!["PENDING", "CONFIRMED"].includes(order.status)) {
      res.status(400);
      throw new Error("Only pending or confirmed orders can be cancelled");
    }

    const orderItems = await OrderItem.findAll({
      where: { order_id: order.id },
      order: [["product_id", "ASC"]],
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    const productIds = orderItems.map((item) => item.product_id);
    const products = await Product.findAll({
      where: { id: productIds },
      order: [["id", "ASC"]],
      // Lock the same product rows again while restoring stock during cancellation.
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    const productsById = new Map(products.map((product) => [product.id, product]));

    for (const item of orderItems) {
      const product = productsById.get(item.product_id);
      product.stock_qty += item.quantity;
      await product.save({ transaction });
    }

    order.status = "CANCELLED";
    await order.save({ transaction });

    await transaction.commit();

    res.json({
      message: "Order cancelled successfully",
      order_id: order.id,
      status: order.status,
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    throw error;
  }
});

module.exports = {
  createOrder,
  getOrders,
  cancelOrder,
};
