const Note = require("../models/Note");
const { findPage, parsePagination } = require("../utils/pagination");

function validateNoteInput(body) {
  const { title, content } = body || {};
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 200 ||
    typeof content !== "string" ||
    !content.trim() ||
    content.length > 50000
  ) {
    return null;
  }
  return { title: title.trim(), content };
}

async function listNotes(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const result = await findPage(Note, { owner: req.user._id }, pagination);
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function getNote(req, res, next) {
  try {
    const note = await Note.findOne({ _id: req.params.noteId, owner: req.user._id }).lean();
    if (!note) {
      return res.status(404).json({ message: "Note not found" });
    }
    return res.json({ note });
  } catch (error) {
    return next(error);
  }
}

async function createNote(req, res, next) {
  try {
    const input = validateNoteInput(req.body);
    if (!input) {
      return res.status(400).json({ message: "A title and content (up to 50,000 characters) are required" });
    }
    const note = await Note.create({ ...input, owner: req.user._id });
    return res.status(201).json({ note });
  } catch (error) {
    return next(error);
  }
}

async function updateNote(req, res, next) {
  try {
    const input = validateNoteInput(req.body);
    if (!input) {
      return res.status(400).json({ message: "A title and content (up to 50,000 characters) are required" });
    }
    const note = await Note.findOneAndUpdate(
      { _id: req.params.noteId, owner: req.user._id },
      input,
      { new: true, runValidators: true }
    );
    if (!note) {
      return res.status(404).json({ message: "Note not found" });
    }
    return res.json({ note });
  } catch (error) {
    return next(error);
  }
}

async function deleteNote(req, res, next) {
  try {
    const note = await Note.findOneAndDelete({
      _id: req.params.noteId,
      owner: req.user._id
    });
    if (!note) {
      return res.status(404).json({ message: "Note not found" });
    }
    return res.json({ message: "Note deleted" });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createNote, deleteNote, getNote, listNotes, updateNote };
