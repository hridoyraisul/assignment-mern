const mongoose = require("mongoose");
const Post = require("../models/Post");
const User = require("../models/User");
const { findPage, parsePagination } = require("../utils/pagination");

function validatePostInput(body) {
  const { title, content } = body || {};
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 200 ||
    typeof content !== "string" ||
    !content.trim() ||
    content.length > 20000
  ) {
    return null;
  }
  return { title: title.trim(), content };
}

async function listPosts(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const result = await findPage(Post, {}, pagination);
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function listPostsByUser(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const pagination = parsePagination(req.query);
    const [result] = await User.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(req.params.userId) } },
      {
        $lookup: {
          from: Post.collection.name,
          let: { userId: "$_id" },
          pipeline: [
            { $match: { $expr: { $eq: ["$author", "$$userId"] } } },
            { $sort: { createdAt: -1, _id: -1 } },
            {
              $facet: {
                items: [
                  { $skip: pagination.skip },
                  { $limit: pagination.limit },
                  { $project: { title: 1, content: 1, author: 1, createdAt: 1, updatedAt: 1 } }
                ],
                metadata: [{ $count: "total" }]
              }
            },
            {
              $project: {
                items: 1,
                total: { $ifNull: [{ $arrayElemAt: ["$metadata.total", 0] }, 0] }
              }
            }
          ],
          as: "postPage"
        }
      },
      { $set: { postPage: { $arrayElemAt: ["$postPage", 0] } } },
      {
        $project: {
          name: 1,
          items: { $ifNull: ["$postPage.items", []] },
          total: { $ifNull: ["$postPage.total", 0] }
        }
      }
    ]);

    if (!result) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      user: { id: result._id, name: result.name },
      items: result.items,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: result.total,
        pages: Math.ceil(result.total / pagination.limit)
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function createPost(req, res, next) {
  try {
    const input = validatePostInput(req.body);
    if (!input) {
      return res.status(400).json({ message: "A title and content (up to 20,000 characters) are required" });
    }
    const post = await Post.create({ ...input, author: req.user._id });
    return res.status(201).json({ post });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createPost, listPosts, listPostsByUser };
