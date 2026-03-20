# Logistics Ordering Platform

This repository contains my backend submission for the logistics ordering assessment. I used Node.js, Express, PostgreSQL, and Sequelize to build a small order management service with JWT-based authentication and transaction-safe stock handling.

The main focus of the implementation is order consistency:

- a user can register and log in
- authenticated users can place orders
- stock is reduced only inside a database transaction
- stock is restored when an order is cancelled
- order listing supports filtering and pagination

## Tech Stack

- Node.js
- Express.js
- PostgreSQL
- Sequelize
- JWT
- bcryptjs

## Project Structure

```text
logistics-ordering-platform/
|-- backend/
|   |-- config/
|   |-- controllers/
|   |-- database/
|   |   |-- migrations/
|   |   |-- schema.sql
|   |   `-- seed.sql
|   |-- middlewares/
|   |-- Models/
|   |-- routes/
|   |-- .env.example
|   `-- server.js
|-- postman/
|   `-- logistics-ordering-platform.postman_collection.json
`-- README.md
```

## Features

- `POST /auth/register` to create a user account
- `POST /auth/login` to generate a JWT token
- `POST /orders` to create an order for the logged-in user
- `GET /orders` to fetch orders with `status`, `from`, `to`, `page`, and `limit`
- `POST /orders/:id/cancel` to cancel an order and restore stock

All order routes are protected and require `Authorization: Bearer <token>`.

## Database Design

The project uses four core tables:

- `users`
- `products`
- `orders`
- `order_items`

The schema is available in:

- `backend/database/schema.sql`
- `backend/database/migrations/001_create_logistics_schema.sql`

Sample products for testing are available in:

- `backend/database/seed.sql`

## Why Transactions Matter Here

Order creation and cancellation both run inside Sequelize transactions.

While creating an order, the code:

1. locks the requested product rows
2. validates stock
3. reduces stock
4. creates the order
5. inserts the order items

If any one of those steps fails, the transaction is rolled back so the database does not end up in a partial state.

The same idea is used while cancelling an order. The order and related product rows are locked, stock is restored, and only then is the order marked as `CANCELLED`.

## Setup

### 1. Install dependencies

From the `backend` folder:

```bash
npm install
```

### 2. Configure environment variables

Copy `backend/.env.example` to `backend/.env` and update the values if needed.

Example:

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
JWT_SECRET=change_me
DB_HOST=localhost
DB_PORT=5432
DB_NAME=testdb
DB_USER=postgres
DB_PASSWORD=yourpassword
DB_DIALECT=postgres
DB_LOGGING=false
DB_SYNC=false // if using psql ui set it to true so tables can be synced with db
```

### 3. Create the PostgreSQL database

Create a database named `testdb`, or update `DB_NAME` in `.env` to match your local setup.

## Database Setup Options

### Option 1: Use SQL files

Run the schema and seed files manually in PostgreSQL.

- `backend/database/schema.sql`
- `backend/database/seed.sql`

You can also review the migration file:

- `backend/database/migrations/001_create_logistics_schema.sql`

### Option 2: Use Sequelize sync

Set `DB_SYNC=true` in `.env` and start the server. Sequelize will create the tables from the models.

I still kept the SQL schema and migration scripts in the project because they make the database structure easy to review without depending on runtime sync.

## Running the Project

From the `backend` folder:

```bash
npm run dev
```

The API runs on:

```text
http://localhost:5000
```

Health check:

```text
GET /
```

## Postman Collection

The ready-to-use Postman collection is available here:

```text
postman/logistics-ordering-platform.postman_collection.json
```

The collection includes these variables:

- `baseUrl`
- `token`
- `orderId`

Suggested order for testing:

1. `Health Check`
2. `Register User`
3. `Login User`
4. `Create Order`
5. `Get Orders`
6. `Cancel Order`
7. `Get Orders After Cancel`

The collection automatically stores the JWT token after login and stores the order id after a successful order creation.

Before testing order creation, make sure the `products` table contains records. The sample requests use `SKU001` and `SKU002`, which are already included in `backend/database/seed.sql`.

## API Notes

### Auth

`POST /auth/register`

Request body:

```json
{
  "email": "test@example.com",
  "password": "Pwd@123"
}
```

`POST /auth/login`

Returns a JWT token and basic user details.

### Orders

`POST /orders`

Example request:

```json
{
  "items": [
    { "sku": "SKU001", "qty": 2 },
    { "sku": "SKU002", "qty": 1 }
  ]
}
```

`GET /orders?page=1&limit=10&status=PENDING`

Supported query parameters:

- `status`
- `from`
- `to`
- `page`
- `limit`

`POST /orders/:id/cancel`

Cancels a `PENDING` or `CONFIRMED` order and restores stock.

## Files That Matter Most

If I had to walk someone through the implementation quickly, I would start with these files:

- `backend/controllers/orderController.js`
- `backend/controllers/authController.js`
- `backend/middlewares/authMiddleware.js`
- `backend/config/dbConnection.js`
- `backend/config/modelAssociations.js`
- `backend/database/migrations/001_create_logistics_schema.sql`
- `postman/logistics-ordering-platform.postman_collection.json`
