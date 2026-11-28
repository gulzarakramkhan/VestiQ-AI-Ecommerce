import { createRoot } from "react-dom/client";
import "./index.css";
import "./style_vars.css";
import App from "./App.jsx";
import UserContext from "./context/UserContext.jsx";
import { Toaster } from "react-hot-toast";

createRoot(document.getElementById("root")).render(
  <UserContext>
    <App />
    <Toaster
      position="top-right"
      gutter={10}
      toastOptions={{
        duration: 3000,
        style: {
          background: "#18181B",
          color: "#fff",
          borderRadius: "12px",
          fontSize: "14px",
          padding: "12px 16px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.18)",
        },
        success: {
          iconTheme: { primary: "#22C55E", secondary: "#fff" },
        },
        error: {
          iconTheme: { primary: "#EF4444", secondary: "#fff" },
        },
      }}
    />
  </UserContext>,
);