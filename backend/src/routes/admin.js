const express = require("express");
const authenticate = require("../middleware/authenticate");
const requireRole = require("../middleware/requireRole");
const {
  createUser,
  deleteUser,
  groupUsersByInterest,
  listAllNotes,
  listUsers,
  updateUser
} = require("../controllers/adminController");

const router = express.Router();

router.use(authenticate, requireRole("admin"));
router.get("/users/interests", groupUsersByInterest);
router.route("/users")
  .get(listUsers)
  .post(createUser);
router.route("/users/:userId")
  .put(updateUser)
  .delete(deleteUser);
router.get("/notes", listAllNotes);

module.exports = router;
