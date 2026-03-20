const asyncHandler = require("express-async-handler");
const generateToken = require("../config/generateToken");
const User = require("../Models/userModel");

const registerUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error("Email and password are required");
  }

  if (password.length < 6) {
    res.status(400);
    throw new Error("Password must be at least 6 characters long");
  }

  const existingUser = await User.findOne({ where: { email } });

  if (existingUser) {
    res.status(409);
    throw new Error("Email already exists");
  }

  const user = await User.create({
    email,
    // The model hook hashes this before writing to the database.
    password_hash: password,
  });

  res.status(201).json({
    id: user.id,
    email: user.email,
    created_at: user.created_at,
  });
});

const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error("Email and password are required");
  }

  const user = await User.findOne({ where: { email } });

  if (!user) {
    res.status(404);
    throw new Error("User does not exist");
  }

  const passwordMatches = await user.matchPassword(password);

  if (!passwordMatches) {
    res.status(401);
    throw new Error("Invalid credentials");
  }

  res.json({
    token: generateToken(user.id),
    user: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
    },
  });
});

module.exports = {
  registerUser,
  loginUser,
};
