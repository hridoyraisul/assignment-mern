const express = require("express");
const authenticate = require("../middleware/authenticate");
const {
  createNote,
  deleteNote,
  getNote,
  listNotes,
  updateNote
} = require("../controllers/noteController");

const router = express.Router();

router.use(authenticate);
router.route("/")
  .get(listNotes)
  .post(createNote);
router.route("/:noteId")
  .get(getNote)
  .put(updateNote)
  .delete(deleteNote);

module.exports = router;
