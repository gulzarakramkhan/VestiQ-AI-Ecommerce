const Contact = require("../models/contactModel");

// ======================================
// PUBLIC — SUBMIT INQUIRY
// ======================================

async function submitContact(req, res) {
  try {
    const { name, email, message } = req.body;

    // VALIDATION

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).send({
        success: false,
        message: "Name is required",
      });
    }

    if (!email || typeof email !== "string" || !email.trim()) {
      return res.status(400).send({
        success: false,
        message: "Email is required",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).send({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).send({
        success: false,
        message: "Message is required",
      });
    }

    if (message.trim().length > 2000) {
      return res.status(400).send({
        success: false,
        message: "Message must be under 2000 characters",
      });
    }

    // BASIC SPAM GUARD — same email can't send
    // more than 5 inquiries in 10 minutes.
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const recentCount = await Contact.countDocuments({
      email: email.trim().toLowerCase(),
      createdAt: { $gte: tenMinutesAgo },
    });

    if (recentCount >= 5) {
      return res.status(429).send({
        success: false,
        message: "Too many inquiries. Please try again later.",
      });
    }

    // SAVE INQUIRY

    const newInquiry = new Contact({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
    });

    await newInquiry.save();

    return res.status(201).send({
      success: true,
      message:
        "Thank you! Your inquiry has been submitted. We will contact you within 24 hours.",
      data: {
        _id: newInquiry._id,
        createdAt: newInquiry.createdAt,
      },
    });
  } catch (error) {
    console.error("Submit Contact Error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to submit inquiry. Please try again.",
    });
  }
}

// ======================================
// ADMIN — LIST INQUIRIES
// ======================================

async function getAllContacts(req, res) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const status = req.query.status;
    const search = (req.query.search || "").trim();

    const filter = {};

    if (["new", "read", "resolved"].includes(status)) {
      filter.status = status;
    }

    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { message: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const [inquiries, total, newCount] = await Promise.all([
      Contact.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Contact.countDocuments(filter),
      Contact.countDocuments({ status: "new" }),
    ]);

    return res.status(200).send({
      success: true,
      message: "Inquiries fetched successfully",
      data: inquiries,
      stats: {
        total,
        newCount,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    console.error("Get Contacts Error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to load inquiries",
    });
  }
}

// ======================================
// ADMIN — UPDATE INQUIRY STATUS
// ======================================

async function updateContactStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["new", "read", "resolved"].includes(status)) {
      return res.status(400).send({
        success: false,
        message: "Invalid status",
      });
    }

    const inquiry = await Contact.findByIdAndUpdate(
      id,
      { status },
      { new: true },
    );

    if (!inquiry) {
      return res.status(404).send({
        success: false,
        message: "Inquiry not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: `Inquiry marked as ${status}`,
      data: inquiry,
    });
  } catch (error) {
    console.error("Update Contact Status Error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to update inquiry",
    });
  }
}

// ======================================
// ADMIN — DELETE INQUIRY
// ======================================

async function deleteContact(req, res) {
  try {
    const { id } = req.params;

    const inquiry = await Contact.findByIdAndDelete(id);

    if (!inquiry) {
      return res.status(404).send({
        success: false,
        message: "Inquiry not found",
      });
    }

    return res.status(200).send({
      success: true,
      message: "Inquiry deleted",
    });
  } catch (error) {
    console.error("Delete Contact Error:", error);

    return res.status(500).send({
      success: false,
      message: "Failed to delete inquiry",
    });
  }
}

module.exports = {
  submitContact,
  getAllContacts,
  updateContactStatus,
  deleteContact,
};