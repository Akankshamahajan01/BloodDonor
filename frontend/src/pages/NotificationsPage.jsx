import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import Footer from "../components/Footer";

const styles = {
  page: { maxWidth: 1050, margin: "0 auto", padding: "36px 20px", minHeight: "65vh" },
  card: { border: "1px solid #e5e7eb", borderRadius: 12, padding: 18, marginBottom: 12, background: "#fff" },
  button: { border: 0, borderRadius: 8, padding: "9px 14px", cursor: "pointer", background: "#b91c1c", color: "#fff", fontWeight: 600 }
};

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/api/notifications");
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load notifications.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load();
    const refreshId = window.setInterval(load, 20000);
    return () => window.clearInterval(refreshId);
  }, [load]);

  async function retry(id) {
    setBusy(id);
    setError("");
    try {
      await api.post(`/api/notifications/${id}/retry`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Retry failed.");
    } finally { setBusy(""); }
  }

  return <>
    <main style={styles.page}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div><h1>Notification History</h1><p>Email and SMS delivery updates for your blood requests.</p></div>
        <button type="button" style={styles.button} onClick={load} disabled={loading}>Refresh</button>
      </div>
      <p><Link to="/dashboard">← Back to dashboard</Link></p>
      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {loading ? <p>Loading notifications…</p> : items.length === 0 ? <p>No notifications yet.</p> : items.map(item => <article key={item._id} style={styles.card}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <strong>{item.channel?.toUpperCase()} · {item.recipient}</strong>
          <span style={{ color: item.status === "sent" ? "#15803d" : item.status === "failed" ? "#b91c1c" : "#a16207", fontWeight: 700 }}>{item.status?.toUpperCase()}</span>
        </div>
        <p style={{ margin: "8px 0" }}>Attempts: {item.attempts || 0} · {new Date(item.createdAt).toLocaleString()}</p>
        {item.sentAt && <p>Sent: {new Date(item.sentAt).toLocaleString()}</p>}
        {item.lastError && <p style={{ color: "#b91c1c" }}>Error: {item.lastError}</p>}
        {item.status === "failed" && <button type="button" style={styles.button} disabled={busy === item._id} onClick={() => retry(item._id)}>{busy === item._id ? "Retrying…" : "Retry delivery"}</button>}
      </article>)}
    </main>
    <Footer />
  </>;
}
