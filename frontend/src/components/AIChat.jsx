import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaPaperPlane,
  FaTimes,
  FaRobot,
  FaUser,
  FaMagic,
  FaRedo,
} from "react-icons/fa";
import api from "../utils/api";
import "./AIChat.css";

const WELCOME_MESSAGE = {
  role: "assistant",
  text: "Hi! I'm VestiQ AI, your personal shopping assistant. Tell me what you're looking for — style, colour, occasion or budget — and I'll find the perfect picks for you.",
};

function AIChat() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const IMAGE_API = "http://localhost:4000/uploads/";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    // Show suggestions when:
    // - Chat is open
    // - No loading state
    // - Last assistant message has no products (greeting or clarification)
    // - OR this is the initial state (first message only)
    const lastMsg = messages[messages.length - 1];
    const lastUserMsg = messages.findIndex(
      (m) => m.role === "user" && m.text !== (input || "")
    );

    if (isOpen && !loading) {
      if (lastMsg.role === "assistant") {
        setShowSuggestions(!lastMsg.products || lastMsg.products.length === 0);
      } else {
        // Initial state - show suggestions until user sends first message
        setShowSuggestions(messages.length <= 1);
      }
    }
  }, [messages, isOpen, loading, input]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  // ======================================
  // SEND MESSAGE
  // ======================================
  //
  // Accepts an explicit message so suggestion
  // chips can send immediately instead of only
  // filling the input.
  // ======================================

  async function sendMessage(rawText) {
    const text = String(rawText || "").trim();

    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);

    try {
      const response = await api.post("/ai/chat", { message: text });
      const data = response.data;

      if (data.success) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.reply,
            products: Array.isArray(data.products) ? data.products : [],
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text:
              data.message || "Sorry, I couldn't process that. Try again?",
          },
        ]);
      }
    } catch (error) {
      console.error("AI Chat Error:", error);

      const status = error.response?.status;

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            status === 503
              ? "The AI assistant is not configured yet. Please add GROQ_API_KEY to the backend .env file."
              : status === 429
                ? "I'm a little busy right now. Please try again in a few seconds."
                : "Oops! Something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSend() {
    sendMessage(input);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function clearChat() {
    if (loading) return;
    setMessages([WELCOME_MESSAGE]);
    setInput("");
    setShowSuggestions(true);
    inputRef.current?.focus();
  }

  const suggestions = [
    "Show me summer dresses under ₹2000",
    "I need formal shirts for men",
    "Something trendy for a party",
    "Budget friendly casual wear",
  ];

  return (
    <>
      {/* FLOATING BUTTON */}
      <button
        className={`ai-fab ${isOpen ? "ai-fab-open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="AI Shopping Assistant"
      >
        {isOpen ? <FaTimes /> : <FaMagic />}
      </button>

      {/* CHAT WINDOW */}
      <div className={`ai-chat-window ${isOpen ? "ai-chat-open" : ""}`}>
        {/* HEADER */}
        <div className="ai-chat-header">
          <div className="ai-header-left">
            <div className="ai-avatar">
              <FaRobot />
            </div>
            <div>
              <h3>VestiQ AI</h3>
              <span className="ai-status">
                <span className="ai-status-dot" />
                Online
              </span>
            </div>
          </div>

          <div className="ai-header-actions">
            <button
              className="ai-clear-btn"
              onClick={clearChat}
              title="Start a new chat"
              aria-label="Start a new chat"
              disabled={loading}
            >
              <FaRedo />
            </button>

            <button
              className="ai-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* MESSAGES */}
        <div className="ai-messages">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`ai-bubble-row ${msg.role === "user" ? "ai-bubble-user" : "ai-bubble-assistant"}`}
            >
              {msg.role === "assistant" && (
                <div className="ai-bubble-avatar">
                  <FaRobot />
                </div>
              )}

              <div className="ai-bubble-content">
                <p className="ai-bubble-text">{msg.text}</p>

                {/* PRODUCT CARDS */}
                {msg.products && msg.products.length > 0 && (
                  <div className="ai-products">
                    {msg.products.map((product) => (
                      <div
                        key={product._id}
                        className="ai-product-card"
                        onClick={() => navigate(`/product/${product._id}`)}
                      >
                        <div className="ai-product-img">
                          <img
                            src={IMAGE_API + product?.images?.[0]}
                            alt={product.title}
                            onError={(e) => {
                              e.currentTarget.src =
                                "https://via.placeholder.com/120x150?text=VestiQ";
                            }}
                          />
                        </div>
                        <div className="ai-product-info">
                          <h4>{product.title}</h4>
                          <p className="ai-product-price">
                            ₹{Number(product.price || 0).toLocaleString("en-IN")}
                          </p>
                          <div className="ai-product-meta">
                            {product.category?.name && (
                              <span className="ai-product-cat">
                                {product.category.name}
                              </span>
                            )}
                            {Number(product.discount) > 0 && (
                              <span className="ai-product-discount">
                                {product.discount}% off
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {msg.role === "user" && (
                <div className="ai-bubble-avatar ai-user-avatar">
                  <FaUser />
                </div>
              )}
            </div>
          ))}

          {/* LOADING */}
          {loading && (
            <div className="ai-bubble-row ai-bubble-assistant">
              <div className="ai-bubble-avatar">
                <FaRobot />
              </div>
              <div className="ai-typing">
                <span />
                <span />
                <span />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* SUGGESTIONS */}
        {!loading && messages.length > 1 && showSuggestions && (
          <div className="ai-suggestions">
            {suggestions.map((s, i) => (
              <button
                key={i}
                className="ai-suggestion-chip"
                onClick={() => sendMessage(s)}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* INPUT */}
        <div className="ai-input-area">
          <input
            ref={inputRef}
            type="text"
            placeholder="Describe what you're looking for..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
          />
          <button
            className="ai-send-btn"
            onClick={handleSend}
            disabled={!input.trim() || loading}
            aria-label="Send message"
          >
            <FaPaperPlane />
          </button>
        </div>
      </div>
    </>
  );
}

export default AIChat;