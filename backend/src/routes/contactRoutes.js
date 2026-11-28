const express = require("express");
const {
  submitContact,
  getAllContacts,
  updateContactStatus,
  deleteContact,
} = require("../controllers/contactControllers");
const asyncHandler = require("../utils/asyncHandler");
const authMiddleware = require("../middlewares/authMiddleware");
const checkAdminMiddleware = require("../middlewares/checkAdminMiddleware");

const router = express.Router();

// ======================================
// PUBLIC
// ======================================

// POST: http://localhost:4000/api/v1/contact
router.post("/", asyncHandler(submitContact));

// ======================================
// ADMIN
// ======================================

// GET: http://localhost:4000/api/v1/contact?status=new&search=arpita
router.get(
  "/",
  asyncHandler(authMiddleware),
  asyncHandler(checkAdminMiddleware),
  asyncHandler(getAllContacts),
);

// PATCH: http://localhost:4000/api/v1/contact/:id/status
router.patch(
  "/:id/status",
  asyncHandler(authMiddleware),
  asyncHandler(checkAdminMiddleware),
  asyncHandler(updateContactStatus),
);

// DELETE: http://localhost:4000/api/v1/contact/:id
router.delete(
  "/:id",
  asyncHandler(authMiddleware),
  asyncHandler(checkAdminMiddleware),
  asyncHandler(deleteContact),
);

module.exports = router;