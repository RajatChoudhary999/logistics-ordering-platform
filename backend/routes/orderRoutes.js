const express = require("express");
const { createOrder, getOrders, cancelOrder } = require("../controllers/orderController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/", protect, createOrder);
router.get("/", protect, getOrders);
router.post("/:id/cancel", protect, cancelOrder);

module.exports = router;
