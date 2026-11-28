import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  FaEnvelope,
  FaTrash,
  FaCheck,
  FaEye,
  FaSearch,
  FaInbox,
  FaReply,
} from "react-icons/fa";
import api from "../../utils/api";
import "./AdminInquiries.css";

const FILTERS = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "read", label: "Read" },
  { value: "resolved", label: "Resolved" },
];

function AdminInquiries() {
  const [inquiries, setInquiries] = useState([]);
  const [stats, setStats] = useState({ total: 0, newCount: 0 });
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  async function loadInquiries(page = 1) {
    try {
      setLoading(true);

      const response = await api.get("/contact", {
        params: {
          page,
          limit: 10,
          status: statusFilter || undefined,
          search: appliedSearch || undefined,
        },
      });

      const res = response.data;

      if (res.success) {
        setInquiries(res.data || []);
        setStats(res.stats || { total: 0, newCount: 0 });
        setPagination(
          res.pagination || { page: 1, totalPages: 1, total: 0 },
        );
      }
    } catch (error) {
      console.error("Load Inquiries Error:", error);

      if (error.response?.status === 401) {
        toast.error("Unauthorized. Please login as admin.");
      } else {
        toast.error(
          error.response?.data?.message || "Failed to load inquiries",
        );
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Intentional: fetch data on mount and when filters/search change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    loadInquiries(1); // eslint-disable-line react-hooks/set-state-in-effect
  }, [statusFilter, appliedSearch]);

  async function updateStatus(id, status) {
    try {
      setBusyId(id);

      const response = await api.patch(`/contact/${id}/status`, { status });

      if (response.data.success) {
        setInquiries((prev) =>
          prev.map((item) =>
            item._id === id ? { ...item, status } : item,
          ),
        );

        // Refresh counts in the background
        loadInquiries(pagination.page);

        toast.success(`Marked as ${status}`);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to update inquiry",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Delete this inquiry permanently? This cannot be undone.",
    );

    if (!confirmed) return;

    try {
      setBusyId(id);

      const response = await api.delete(`/contact/${id}`);

      if (response.data.success) {
        setInquiries((prev) => prev.filter((item) => item._id !== id));
        toast.success("Inquiry deleted");
        loadInquiries(pagination.page);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to delete inquiry",
      );
    } finally {
      setBusyId(null);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    setAppliedSearch(search.trim());
  }

  function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  return (
    <div className="inquiries-page">
      {/* HEADER */}
      <div className="inquiries-header">
        <div>
          <h1>Inquiries</h1>
          <p>Messages submitted through the Contact Us form.</p>
        </div>

        <div className="inquiries-stats">
          <div className="inquiries-stat">
            <span className="inquiries-stat-value">{stats.total}</span>
            <span className="inquiries-stat-label">Total</span>
          </div>
          <div className="inquiries-stat inquiries-stat-new">
            <span className="inquiries-stat-value">{stats.newCount}</span>
            <span className="inquiries-stat-label">Unread</span>
          </div>
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="inquiries-toolbar">
        <div className="inquiries-filters">
          {FILTERS.map((filter) => (
            <button
              key={filter.value || "all"}
              className={`inquiries-filter ${
                statusFilter === filter.value ? "inquiries-filter-active" : ""
              }`}
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <form className="inquiries-search" onSubmit={handleSearchSubmit}>
          <FaSearch />
          <input
            type="search"
            placeholder="Search name, email or message..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit">Search</button>
        </form>
      </div>

      {/* LIST */}
      {loading ? (
        <div className="inquiries-state">Loading inquiries...</div>
      ) : inquiries.length === 0 ? (
        <div className="inquiries-state">
          <FaInbox className="inquiries-empty-icon" />
          <h3>No inquiries found</h3>
          <p>
            {appliedSearch || statusFilter
              ? "Try clearing the filters or search."
              : "New messages from the Contact Us form will appear here."}
          </p>
        </div>
      ) : (
        <div className="inquiries-list">
          {inquiries.map((inquiry) => (
            <article
              key={inquiry._id}
              className={`inquiry-card inquiry-${inquiry.status}`}
            >
              <div className="inquiry-top">
                <div className="inquiry-person">
                  <div className="inquiry-avatar">
                    {inquiry.name?.charAt(0)?.toUpperCase() || "?"}
                  </div>
                  <div>
                    <h3>{inquiry.name}</h3>
                    <a href={`mailto:${inquiry.email}`} className="inquiry-email">
                      <FaEnvelope /> {inquiry.email}
                    </a>
                  </div>
                </div>

                <div className="inquiry-badges">
                  <span className={`inquiry-status inquiry-status-${inquiry.status}`}>
                    {inquiry.status}
                  </span>
                  <span className="inquiry-date">
                    {formatDate(inquiry.createdAt)}
                  </span>
                </div>
              </div>

              <p className="inquiry-message">{inquiry.message}</p>

              <div className="inquiry-actions">
                <a
                  href={`mailto:${inquiry.email}?subject=Re: Your inquiry to VestiQ`}
                  className="inquiry-action inquiry-action-reply"
                >
                  <FaReply /> Reply
                </a>

                {inquiry.status !== "read" && (
                  <button
                    className="inquiry-action"
                    disabled={busyId === inquiry._id}
                    onClick={() => updateStatus(inquiry._id, "read")}
                  >
                    <FaEye /> Mark read
                  </button>
                )}

                {inquiry.status !== "resolved" && (
                  <button
                    className="inquiry-action inquiry-action-resolve"
                    disabled={busyId === inquiry._id}
                    onClick={() => updateStatus(inquiry._id, "resolved")}
                  >
                    <FaCheck /> Resolve
                  </button>
                )}

                <button
                  className="inquiry-action inquiry-action-delete"
                  disabled={busyId === inquiry._id}
                  onClick={() => handleDelete(inquiry._id)}
                >
                  <FaTrash /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* PAGINATION */}
      {pagination.totalPages > 1 && (
        <div className="inquiries-pagination">
          <button
            disabled={pagination.page <= 1 || loading}
            onClick={() => loadInquiries(pagination.page - 1)}
          >
            Previous
          </button>

          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <button
            disabled={pagination.page >= pagination.totalPages || loading}
            onClick={() => loadInquiries(pagination.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default AdminInquiries;