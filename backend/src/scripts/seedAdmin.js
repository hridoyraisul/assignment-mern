require("dotenv").config();

const connectDatabase = require("../config/database");
const User = require("../models/User");
const { validEmail, validPassword } = require("../controllers/authController");

async function seedAdmin() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || name.length > 100 || !email || !validEmail(email) || !validPassword(password)) {
    throw new Error("Set ADMIN_NAME, a valid ADMIN_EMAIL, and an ADMIN_PASSWORD of 8 to 72 bytes");
  }

  await connectDatabase();
  const existing = await User.findOne({ email }).select("_id");
  if (existing) {
    throw new Error("An account with ADMIN_EMAIL already exists; use the admin user-management API instead");
  }
  const admin = await User.create({ name, email, password, role: "admin" });
  console.log(`Created initial admin account: ${admin.email}`);
  await User.db.close();
}

seedAdmin().catch(async (error) => {
  console.error("Failed to create initial admin", error);
  await User.db.close().catch(() => {});
  process.exitCode = 1;
});
