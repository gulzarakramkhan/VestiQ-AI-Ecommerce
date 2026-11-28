import { useNavigate } from "react-router-dom";
import {
  FaCheckCircle,
  FaUsers,
  FaBox,
  FaGlobeAsia,
  FaArrowRight,
} from "react-icons/fa";
import "./About.css";

const FEATURES = [
  "Premium quality fabrics",
  "Sustainable fashion",
  "Modern, timeless designs",
];

const STATS = [
  { icon: FaUsers, value: "50K+", label: "Happy Customers" },
  { icon: FaBox, value: "200+", label: "Premium Products" },
  { icon: FaGlobeAsia, value: "15+", label: "Countries Served" },
];

function About() {
  const navigate = useNavigate();

  return (
    <section className="about-page">
      {/* HERO */}
      <div className="about-hero">
        <div className="about-hero-overlay" />
        <div className="about-hero-content">
          <span className="about-badge">About Us</span>
          <h1>
            Where Style Meets <span className="text-accent">Excellence</span>
          </h1>
          <p>
            Curated fashion for those who appreciate quality, craftsmanship, and
            timeless design.
          </p>
        </div>
      </div>

      {/* STORY */}
      <div className="about-story">
        <div className="about-story-img">
          <img
            src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=80"
            alt="Elite Attire showroom"
            loading="lazy"
          />
        </div>

        <div className="about-story-content">
          <span className="about-label">Our Story</span>
          <h2>Crafted For Those Who Love Luxury</h2>
          <div className="about-divider" />

          <p>
            At Elite Attire, fashion is more than clothing — it's confidence,
            elegance and timeless style. Every collection is carefully curated
            using premium fabrics and modern craftsmanship to help you stand out
            effortlessly.
          </p>

          <div className="about-features">
            {FEATURES.map((feature) => (
              <div className="about-feature" key={feature}>
                <FaCheckCircle className="af-icon" />
                {feature}
              </div>
            ))}
          </div>

          <button
            className="about-story-btn"
            onClick={() => navigate("/products")}
          >
            Shop the collection <FaArrowRight />
          </button>
        </div>
      </div>

      {/* STATS */}
      <div className="about-stats">
        {STATS.map(({ icon: Icon, value, label }) => (
          <div className="stat-card" key={label}>
            <Icon className="stat-icon" />
            <h3>{value}</h3>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="about-cta">
        <h2>Ready to Elevate Your Wardrobe?</h2>
        <p>Explore our latest collection and find pieces made for you.</p>
        <div className="about-cta-actions">
          <button onClick={() => navigate("/products")}>
            Explore Collection <FaArrowRight />
          </button>
          <button
            className="about-cta-secondary"
            onClick={() => navigate("/contact")}
          >
            Talk to us
          </button>
        </div>
      </div>
    </section>
  );
}

export default About;