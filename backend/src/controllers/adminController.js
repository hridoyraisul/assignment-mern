const mongoose = require("mongoose");
const Note = require("../models/Note");
const Post = require("../models/Post");
const User = require("../models/User");
const { findPage, parsePagination } = require("../utils/pagination");
const { validEmail, validPassword } = require("./authController");

function cleanInterests(interests) {
  if (
    !Array.isArray(interests) ||
    interests.length > 50 ||
    interests.some(
      (interest) =>
        typeof interest !== "string" ||
        !interest.trim() ||
        interest.trim().length > 50
    )
  ) {
    return null;
  }
  return [...new Set(interests.map((interest) => interest.trim().toLowerCase()))];
}

function userView(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    interests: user.interests,
    createdAt: user.createdAt
  };
}

async function listUsers(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const result = await findPage(
      User,
      {},
      pagination,
      "name email role interests createdAt"
    );
    return res.json({ ...result, items: result.items.map(userView) });
  } catch (error) {
    return next(error);
  }
}

async function createUser(req, res, next) {
  try {
    const { name, email, password, role = "user", interests = [] } = req.body || {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    const cleanInterestList = cleanInterests(interests);
    if (
      !cleanName ||
      cleanName.length > 100 ||
      !validEmail(cleanEmail) ||
      !validPassword(password) ||
      !["user", "admin"].includes(role) ||
      !cleanInterestList
    ) {
      return res.status(400).json({ message: "Invalid user details, role, interests, or password" });
    }

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password,
      role,
      interests: cleanInterestList
    });
    return res.status(201).json({ user: userView(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    return next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const user = await User.findById(req.params.userId).select("+password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const updates = req.body || {};
    if (Object.keys(updates).some((key) => !["name", "email", "password", "role", "interests"].includes(key))) {
      return res.status(400).json({ message: "Unsupported user field" });
    }
    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim() || updates.name.trim().length > 100) {
        return res.status(400).json({ message: "Name must be between 1 and 100 characters" });
      }
      user.name = updates.name.trim();
    }
    if (updates.email !== undefined) {
      if (typeof updates.email !== "string" || !validEmail(updates.email.trim())) {
        return res.status(400).json({ message: "A valid email is required" });
      }
      user.email = updates.email.trim().toLowerCase();
    }
    if (updates.password !== undefined) {
      if (!validPassword(updates.password)) {
        return res.status(400).json({ message: "Password must be 8 to 72 bytes" });
      }
      user.password = updates.password;
    }
    if (updates.interests !== undefined) {
      const interests = cleanInterests(updates.interests);
      if (!interests) {
        return res.status(400).json({ message: "Interests must be up to 50 non-empty values, each at most 50 characters" });
      }
      user.interests = interests;
    }
    if (updates.role !== undefined) {
      if (!["user", "admin"].includes(updates.role)) {
        return res.status(400).json({ message: "Role must be user or admin" });
      }
      if (user.role === "admin" && updates.role === "user") {
        const remainingAdmins = await User.countDocuments({
          role: "admin",
          _id: { $ne: user._id }
        });
        if (remainingAdmins === 0) {
          return res.status(409).json({ message: "Cannot demote the last admin" });
        }
      }
      user.role = updates.role;
    }

    await user.save();
    return res.json({ user: userView(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    return next(error);
  }
}

async function deleteUser(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    if (req.params.userId === req.user.id) {
      return res.status(409).json({ message: "You cannot delete your own account" });
    }

    const user = await User.findById(req.params.userId).select("role");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (user.role === "admin") {
      const remainingAdmins = await User.countDocuments({
        role: "admin",
        _id: { $ne: user._id }
      });
      if (remainingAdmins === 0) {
        return res.status(409).json({ message: "Cannot delete the last admin" });
      }
    }

    await Note.deleteMany({ owner: user._id });
    await Post.deleteMany({ author: user._id });
    await User.deleteOne({ _id: user._id });
    return res.json({ message: "User and their content deleted" });
  } catch (error) {
    return next(error);
  }
}

async function listAllNotes(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const result = await findPage(Note, {}, pagination, "owner title content createdAt updatedAt");
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function groupUsersByInterest(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const [result] = await User.aggregate([
      { $match: { interests: { $type: "string" } } },
      { $unwind: "$interests" },
      {
        $group: {
          _id: "$interests",
          users: { $push: { id: "$_id", name: "$name", email: "$email" } }
        }
      },
      {
        $project: {
          _id: 0,
          interest: "$_id",
          users: 1,
          userCount: { $size: "$users" }
        }
      },
      {
        $facet: {
          items: [
            { $sort: { interest: 1 } },
            { $skip: pagination.skip },
            { $limit: pagination.limit }
          ],
          metadata: [{ $count: "total" }]
        }
      }
    ]);
    const total = result?.metadata[0]?.total || 0;
    return res.json({
      items: result?.items || [],
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        pages: Math.ceil(total / pagination.limit)
      }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createUser,
  deleteUser,
  groupUsersByInterest,
  listAllNotes,
  listUsers,
  updateUser
};
