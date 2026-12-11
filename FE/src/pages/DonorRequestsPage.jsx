import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import Footer from "../components/Footer";

const styles = {
  page: { maxWidth: 1100, margin: "0 auto", padding: "36px 20px", minHeight: "65vh" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 24 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 18 },
  card: { border: "1px solid #e5e7eb", borderRadius: 14, padding: 20, background: "#fff", boxShadow: "0 3px 12px rgba(0,0,0,.04)" },
  button: { border: 0, borderRadius: 8, padding: "10px 16px", cursor: "pointer", fontWeight: 600 },
};

export default function DonorRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/api/requests/open");
      setRequests(Array.isArray(data?.requests) ? data.requests : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load active blood requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  async function respond(requestId, status) {
    setBusyId(requestId);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post(`/api/requests/${requestId}/respond`, { status });
      setNotice(data?.message || `Your response was ${status}.`);
      await loadRequests();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not submit your response.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <>
      <main style={styles.page}>
        <div style={styles.header}>
          <div>
            <h1 style={{ margin: 0 }}>Active Blood Requests</h1>
            <p style={{ color: "#64748b", marginBottom: 0 }}>Review compatible requests and respond if you can donate.</p>
          </div>
          <button type="button" onClick={loadRequests} disabled={loading} style={{ ...styles.button, background: "#eef2ff", color: "#3730a3" }}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {error && <p role="alert" style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#b91c1c" }}>{error}</p>}
        {notice && <p role="status" style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", color: "#047857" }}>{notice}</p>}
        {loading ? <p>Loading active requests…</p> : requests.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, background: "#f8fafc", borderRadius: 14 }}>
            <h2>No active requests</h2>
            <p>There are no active blood requests at the moment. Please check again later.</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {requests.map((request) => (
              <article key={request._id} style={styles.card}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                  <h2 style={{ margin: 0, color: "#b91c1c" }}>{request.bloodGroup}</h2>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", color: request.urgency === "critical" ? "#b91c1c" : "#475569" }}>{request.urgency}</span>
                </div>
                <p><strong>Patient:</strong> {request.patientName}</p>
                <p><strong>Units required:</strong> {request.units}</p>
                <p><strong>Hospital:</strong> {request.hospital}</p>
                <p><strong>Location:</strong> {request.location}</p>
                <p><strong>Requested:</strong> {request.createdAt ? new Date(request.createdAt).toLocaleString() : "Recently"}</p>
                <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                  <button type="button" disabled={busyId === request._id} onClick={() => respond(request._id, "accepted")} style={{ ...styles.button, flex: 1, background: "#15803d", color: "#fff", opacity: busyId === request._id ? .65 : 1 }}>
                    {busyId === request._id ? "Saving…" : "Accept"}
                  </button>
                  <button type="button" disabled={busyId === request._id} onClick={() => respond(request._id, "rejected")} style={{ ...styles.button, flex: 1, background: "#f1f5f9", color: "#334155" }}>
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
