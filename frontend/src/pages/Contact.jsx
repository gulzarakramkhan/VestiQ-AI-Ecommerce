import { useState } from "react";
import toast from "react-hot-toast";
import api from "../utils/api";
import {
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaEnvelope,
  FaClock,
  FaPaperPlane,
  FaCheckCircle,
} from "react-icons/fa";
import "./Contact.css";

const INITIAL_FORM = { name: "", email: "", message: "" };

const CONTACT_DETAILS = [
  {
    icon: FaMapMarkerAlt,
    title: "Address",
    value: "Hazratganj, Lucknow, Uttar Pradesh",
  },
  {
    icon: FaPhoneAlt,
    title: "Phone",
    value: "+91 98765 43210",
  },
  {
    icon: FaEnvelope,
    title: "Email",
    value: "eliteattire@gmail.com",
  },
  {
    icon: FaClock,
    title: "Working Hours",
    value: "Mon – Sat : 10:00 AM – 8:00 PM",
  },
];

const FAQS = [
  {
    q: "How long does delivery take?",
    a: "Orders are dispatched within 24 hours and usually delivered in 3–5 business days across India.",
  },
  {
    q: "Can I return or exchange an item?",
    a: "Yes. You can request a return or size exchange within 7 days of delivery from the Orders page.",
  },
  {
    q: "Do you offer order support?",
    a: "Absolutely. Send us an inquiry below with your order ID and our team will reply within 24 hours.",
  },
];

function Contact() {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState(null); // { type, text }
  const [openFaq, setOpenFaq] = useState(null);

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const name = formData.name.trim();
    const email = formData.email.trim();
    const message = formData.message.trim();

    // VALIDATION
    if (!name) {
      setStatus({ type: "error", text: "Please enter your name" });
      return;
    }

    if (!email) {
      setStatus({ type: "error", text: "Please enter your email address" });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus({ type: "error", text: "Please enter a valid email address" });
      return;
    }

    if (message.length < 10) {
      setStatus({
        type: "error",
        text: "Please write at least 10 characters so we can help you",
      });
      return;
    }

    if (message.length > 2000) {
      setStatus({
        type: "error",
        text: "Message must be under 2000 characters",
      });
      return;
    }

    // SUBMIT
    setSubmitting(true);
    setStatus(null);

    try {
      const response = await api.post("/contact", { name, email, message });
      const res = response.data;

      if (res.success) {
        const successText =
          res.message ||
          "Thank you! Your inquiry has been submitted. We will contact you within 24 hours.";

        setStatus({ type: "success", text: successText });
        setSubmitted(true);
        setFormData(INITIAL_FORM);
        toast.success("Inquiry sent successfully!");
      } else {
        const errorText =
          res.message || "Failed to submit inquiry. Please try again.";

        setStatus({ type: "error", text: errorText });
        toast.error(errorText);
      }
    } catch (error) {
      const errorText =
        error.response?.data?.message ||
        "Failed to submit inquiry. Please try again.";

      setStatus({ type: "error", text: errorText });
      toast.error(errorText);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="contact-page">
      {/* HERO */}
      <div className="contact-hero">
        <div className="contact-hero-overlay" />
        <div className="contact-hero-content">
          <span className="contact-badge">Get in Touch</span>
          <h1>
            We'd Love to <span className="text-accent">Hear</span> From You
          </h1>
          <p>
            Have a question, feedback, or just want to say hello? Drop us a
            message and our team will get back within 24 hours.
          </p>
        </div>
      </div>

      <div className="contact-body">
        {/* CONTACT INFORMATION */}
        <div className="contact-info">
          <h2>Contact Information</h2>
          <p>
            Our team is here to help you with any questions about our products,
            your order, or styling advice.
          </p>

          {CONTACT_DETAILS.map(({ icon: Icon, title, value }) => (
            <div className="ci-card" key={title}>
              <div className="ci-icon">
                <Icon />
              </div>
              <div>
                <h4>{title}</h4>
                <p>{value}</p>
              </div>
            </div>
          ))}

          <div className="ci-note">
            <strong>Average response time:</strong> under 24 hours on business
            days.
          </div>
        </div>

        {/* INQUIRY FORM */}
        <form className="contact-form" onSubmit={handleSubmit} noValidate>
          <h2>Send an Inquiry</h2>
          <p className="contact-form-sub">
            Fill in the details below and we'll get back to you by email.
          </p>

          <label htmlFor="contact-name">Your Name</label>
          <input
            id="contact-name"
            type="text"
            name="name"
            placeholder="Your Name"
            value={formData.name}
            onChange={handleChange}
            autoComplete="name"
          />

          <label htmlFor="contact-email">Email Address</label>
          <input
            id="contact-email"
            type="email"
            name="email"
            placeholder="you@example.com"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
          />

          <label htmlFor="contact-message">Message</label>
          <textarea
            id="contact-message"
            name="message"
            rows="6"
            placeholder="Tell us how we can help..."
            value={formData.message}
            onChange={handleChange}
            maxLength={2000}
          ></textarea>

          <div className="contact-form-meta">
            <span>{formData.message.length} / 2000 characters</span>
          </div>

          {status && (
            <p
              className={`form-status ${
                status.type === "success" ? "form-success" : "form-error"
              }`}
              role="alert"
            >
              {status.type === "success" && <FaCheckCircle />}
              <span>{status.text}</span>
            </p>
          )}

          <button type="submit" disabled={submitting}>
            {submitting ? (
              "Sending..."
            ) : (
              <>
                <FaPaperPlane /> Send Message
              </>
            )}
          </button>

          {submitted && (
            <button
              type="button"
              className="contact-reset-btn"
              onClick={() => {
                setSubmitted(false);
                setStatus(null);
              }}
            >
              Send another inquiry
            </button>
          )}
        </form>
      </div>

      {/* FAQ */}
      <div className="contact-faq">
        <h2>Quick Answers</h2>

        {FAQS.map((faq, index) => {
          const isOpen = openFaq === index;

          return (
            <div
              className={`faq-item ${isOpen ? "faq-item-open" : ""}`}
              key={faq.q}
            >
              <button
                type="button"
                className="faq-question"
                onClick={() => setOpenFaq(isOpen ? null : index)}
                aria-expanded={isOpen}
              >
                <span>{faq.q}</span>
                <span className="faq-toggle">{isOpen ? "−" : "+"}</span>
              </button>

              {isOpen && <p className="faq-answer">{faq.a}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default Contact;