const express = require("express");
const authenticate = require("../middleware/authenticate");
const { createPost, listPosts, listPostsByUser } = require("../controllers/postController");

const router = express.Router();

router.get("/", listPosts);
router.get("/users/:userId", listPostsByUser);
router.post("/", authenticate, createPost);

module.exports = router;
