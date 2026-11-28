const express = require("express");
const dotenv = require("dotenv");
dotenv.config();
const cors = require("cors");
const connectToDB = require("./config/connectToDB");
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const contactRoutes = require("./routes/contactRoutes");
const aiProductSuggestion = require("./services/ai");
const cookieParser = require("cookie-parser");

const app = express();
connectToDB(); // Connect to db

app.use(express.json());
app.use(cookieParser());

// ======================================
// ENVIRONMENT
// ======================================
//
// NOTE: the .env file uses MODE, not NODE_ENV.
// Reading only NODE_ENV made the app think it was
// in production while developing, so CORS fell back
// to FRONTEND_URL="*". Combined with credentials:
// true that sends "Access-Control-Allow-Origin: *"
// which browsers reject for cookie/cors requests.
// ======================================

const APP_ENV = process.env.NODE_ENV || process.env.MODE || "development";
const IS_PRODUCTION = APP_ENV === "production";

// Comma separated list is supported:
// FRONTEND_URL="http://localhost:5173,https://my-shop.com"
const ALLOWED_ORIGINS = String(process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, "").toLowerCase())
  .filter((origin) => origin && origin !== "*");

function corsOrigin(origin, callback) {
  // Requests without an Origin header (curl, Postman,
  // server-to-server, mobile apps) are always allowed.
  if (!origin) {
    return callback(null, true);
  }

  const cleanOrigin = origin.replace(/\/+$/, "").toLowerCase();

  // In development we reflect whatever origin calls us.
  // This keeps things working when Vite picks another port
  // (5174, 4173 for preview, a LAN IP for mobile testing...).
  if (!IS_PRODUCTION) {
    return callback(null, true);
  }

  // In production only explicitly whitelisted origins pass.
  if (ALLOWED_ORIGINS.includes(cleanOrigin)) {
    return callback(null, true);
  }

  return callback(null, false);
}

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["set-cookie"],
    optionsSuccessStatus: 204,
  }),
);

// Absolute path so uploads work no matter which
// folder the server is started from.
const path = require("path");
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.get("/health", (req, res) => {
  res.send("Server Is Running Perfectly...");
});

app.use("/api/v1/auth", authRoutes); // POST: http://localhost:4000/api/v1/auth/register
app.use("/api/v1/category", categoryRoutes); // GET: http://localhost:4000/api/v1/category
app.use("/api/v1/products", productRoutes); //POST:  http://localhost:4000/api/v1/products/
app.use("/api/v1/orders", orderRoutes);
app.use("/api/v1/dashboard", dashboardRoutes); // Get : http://localhost:4000/api/v1/dashboard
app.use("/api/v1/contact", contactRoutes); // POST: http://localhost:4000/api/v1/contact
app.use("/api/v1/ai", aiProductSuggestion);

// ======================================
// 404 (JSON instead of Express HTML)
// ======================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ======================================
// GLOBAL ERROR HANDLER
// ======================================
//
// Returning JSON (not an HTML stack trace) keeps the
// frontend axios error handling predictable.
// ======================================

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("Unhandled Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    success: false,
    message:
      status === 500
        ? "Internal server error"
        : err.message || "Request failed",
  });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server Started! \nAccess At: http://localhost:${PORT}/health`);
});
