const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { clearAuthCookie, setAuthCookie } = require("../utils/authCookie");

function issueToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  });
}

function validPassword(password) {
  return typeof password === "string" &&
    Buffer.byteLength(password, "utf8") >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72;
}

function validEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function userView(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    interests: user.interests
  };
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body || {};
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 100 ||
      typeof email !== "string" ||
      !email.trim() ||
      !validEmail(email.trim()) ||
      !validPassword(password)
    ) {
      return res.status(400).json({
        message: "Provide a name (up to 100 characters), valid email, and password of 8 to 72 bytes"
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password
    });
    setAuthCookie(res, issueToken(user.id));
    return res.status(201).json({ user: userView(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    setAuthCookie(res, issueToken(user.id));
    return res.json({ user: userView(user) });
  } catch (error) {
    return next(error);
  }
}

async function getCurrentUser(req, res, next) {
  try {
    return res.json({ user: userView(req.user) });
  } catch (error) {
    return next(error);
  }
}

function logout(req, res) {
  clearAuthCookie(res);
  return res.json({ message: "Signed out" });
}

module.exports = { getCurrentUser, login, logout, register, validEmail, validPassword };
