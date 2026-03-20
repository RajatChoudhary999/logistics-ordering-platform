const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const { connectDB } = require("./config/dbConnection");
const syncModels = require("./config/syncModels");
const authRoutes = require("./routes/authRoutes");
const orderRoutes = require("./routes/orderRoutes");
const { notFound, errorHandler } = require("./middlewares/errorMiddleware");

const app = express();

app.use(express.json());
app.use(
  cors({
    // Keep origin configurable so the backend can be tested locally from Postman or a frontend app.
    origin: process.env.CLIENT_ORIGIN || "*",
    credentials: true,
  }),
);

app.get("/", (req, res) => {
  res.json({ message: "Logistics ordering platform backend is running" });
});

app.use("/auth", authRoutes);
app.use("/orders", orderRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();

  if (process.env.DB_SYNC === "true") {
    // Useful for local development demos. The assignment still includes SQL migrations
    // because schema changes should be reproducible without relying on runtime sync.
    await syncModels();
  }

  app.listen(PORT, () => {
    console.log(`Server started on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});
