require("dotenv").config();

const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    dialect: process.env.DB_DIALECT || "postgres",
    logging: process.env.DB_LOGGING === "true" ? console.log : false,
    define: {
      freezeTableName: true,
    },
  },
);

async function connectDB() {
  // Fail fast during startup if the database configuration is wrong.
  await sequelize.authenticate();
  console.log("Database connection established.");
}

module.exports = { sequelize, connectDB };
