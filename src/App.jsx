import { useState, useEffect, useRef } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area
} from "recharts";

// ─── SIMULATED SENSOR DATA ───────────────────────────────────────────────────
const DEVICES = [
  { id: "ac",      name: "Air Conditioner", icon: "❄️",  baseWatts: 1200, color: "#38bdf8" },
  { id: "fridge",  name: "Refrigerator",    icon: "🧊",  baseWatts: 400,  color: "#34d399" },
  { id: "tv",      name: "Television",      icon: "📺",  baseWatts: 300,  color: "#a78bfa" },
  { id: "lights",  name: "Lights",          icon: "💡",  baseWatts: 200,  color: "#fbbf24" },
  { id: "washer",  name: "Washing Machine", icon: "🫧",  baseWatts: 500,  color: "#f472b6" },
  { id: "router",  name: "Router/Devices",  icon: "📡",  baseWatts: 80,   color: "#fb923c" },
];

const RATE_PER_KWH = 8; // ₹ per kWh

function generateReading(base) {
  return Math.max(0, base + (Math.random() - 0.5) * base * 0.15);
}

function generateHistoryPoint(hour) {
  const label = `${hour}:00`;
  const total = DEVICES.reduce((sum, d) => {
    const factor = hour >= 22 || hour < 6 ? 0.3 : hour >= 18 ? 1.2 : 0.8;
    return sum + d.baseWatts * factor * (0.85 + Math.random() * 0.3);
  }, 0);
  return { label, total: Math.round(total) };
}

// ─── COMPONENTS ──────────────────────────────────────────────────────────────

function GlowDial({ watts, maxWatts = 5000 }) {
  const pct = Math.min(watts / maxWatts, 1);
  const angle = -135 + pct * 270;
  const color = pct < 0.4 ? "#34d399" : pct < 0.7 ? "#fbbf24" : "#f87171";

  return (
    <div style={{ position: "relative", width: 200, height: 200, margin: "0 auto" }}>
      <svg viewBox="0 0 200 200" width="200" height="200">
        {/* Background arc */}
        <circle cx="100" cy="100" r="80" fill="none" stroke="#1e293b" strokeWidth="16" />
        {/* Track arc */}
        <circle
          cx="100" cy="100" r="80"
          fill="none"
          stroke={color}
          strokeWidth="16"
          strokeDasharray={`${pct * 502} 502`}
          strokeLinecap="round"
          transform="rotate(-135 100 100)"
          style={{ transition: "stroke-dasharray 0.6s ease, stroke 0.6s ease", filter: `drop-shadow(0 0 8px ${color})` }}
        />
        {/* Needle */}
        <line
          x1="100" y1="100"
          x2={100 + 60 * Math.cos((angle - 90) * Math.PI / 180)}
          y2={100 + 60 * Math.sin((angle - 90) * Math.PI / 180)}
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          style={{ transition: "all 0.6s ease" }}
        />
        <circle cx="100" cy="100" r="6" fill={color} />
      </svg>
      <div style={{
        position: "absolute", top: "50%", left: "50%",
        transform: "translate(-50%, -20%)", textAlign: "center"
      }}>
        <div style={{ fontSize: 28, fontWeight: 800, color, fontFamily: "'Space Mono', monospace" }}>
          {(watts / 1000).toFixed(2)}
        </div>
        <div style={{ fontSize: 12, color: "#94a3b8", letterSpacing: 2 }}>kW LIVE</div>
      </div>
    </div>
  );
}

function DeviceCard({ device, watts, isAnomaly }) {
  const pct = Math.min(watts / (device.baseWatts * 1.5), 1);
  return (
    <div style={{
      background: isAnomaly ? "rgba(248,113,113,0.08)" : "rgba(255,255,255,0.03)",
      border: `1px solid ${isAnomaly ? "#f87171" : "rgba(255,255,255,0.07)"}`,
      borderRadius: 16, padding: "14px 18px",
      display: "flex", alignItems: "center", gap: 14,
      transition: "all 0.4s ease",
      boxShadow: isAnomaly ? "0 0 16px rgba(248,113,113,0.15)" : "none"
    }}>
      <div style={{ fontSize: 28 }}>{device.icon}</div>
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
          <span style={{ fontSize: 13, color: "#cbd5e1", fontWeight: 600 }}>{device.name}</span>
          <span style={{ fontSize: 13, color: device.color, fontFamily: "'Space Mono', monospace", fontWeight: 700 }}>
            {watts.toFixed(0)}W
          </span>
        </div>
        <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 99, height: 6, overflow: "hidden" }}>
          <div style={{
            width: `${pct * 100}%`, height: "100%",
            background: `linear-gradient(90deg, ${device.color}88, ${device.color})`,
            borderRadius: 99, transition: "width 0.6s ease",
            boxShadow: `0 0 8px ${device.color}66`
          }} />
        </div>
      </div>
      {isAnomaly && (
        <div style={{ fontSize: 18 }} title="Unusual consumption detected">⚠️</div>
      )}
    </div>
  );
}

function StatCard({ label, value, sub, accent }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.07)",
      borderRadius: 20, padding: "22px 24px",
      borderTop: `3px solid ${accent}`
    }}>
      <div style={{ fontSize: 12, color: "#64748b", letterSpacing: 2, textTransform: "uppercase", marginBottom: 8 }}>
        {label}
      </div>
      <div style={{ fontSize: 32, fontWeight: 800, color: accent, fontFamily: "'Space Mono', monospace", lineHeight: 1 }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 6 }}>{sub}</div>}
    </div>
  );
}

function AIPanel({ tips, loading, onRefresh }) {
  return (
    <div style={{
      background: "linear-gradient(135deg, rgba(56,189,248,0.06), rgba(167,139,250,0.06))",
      border: "1px solid rgba(56,189,248,0.2)",
      borderRadius: 20, padding: 24
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 10,
            background: "linear-gradient(135deg, #38bdf8, #a78bfa)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16
          }}>🤖</div>
          <span style={{ fontWeight: 700, color: "#e2e8f0", fontSize: 15 }}>AI Energy Advisor</span>
        </div>
        <button onClick={onRefresh} disabled={loading} style={{
          background: "rgba(56,189,248,0.15)", border: "1px solid rgba(56,189,248,0.3)",
          color: "#38bdf8", borderRadius: 10, padding: "6px 14px", fontSize: 12,
          cursor: loading ? "not-allowed" : "pointer", fontWeight: 600
        }}>
          {loading ? "Analyzing..." : "↻ Refresh"}
        </button>
      </div>
      {loading ? (
        <div style={{ textAlign: "center", padding: "20px 0", color: "#64748b" }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⚡</div>
          Analyzing your consumption patterns...
        </div>
      ) : tips.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {tips.map((tip, i) => (
            <div key={i} style={{
              display: "flex", gap: 12, alignItems: "flex-start",
              background: "rgba(255,255,255,0.03)", borderRadius: 12, padding: "12px 14px"
            }}>
              <div style={{
                minWidth: 24, height: 24, borderRadius: 8,
                background: ["#38bdf8","#34d399","#fbbf24"][i] + "22",
                color: ["#38bdf8","#34d399","#fbbf24"][i],
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 800
              }}>{i + 1}</div>
              <p style={{ margin: 0, fontSize: 13, color: "#cbd5e1", lineHeight: 1.6 }}>{tip}</p>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ color: "#64748b", fontSize: 13, textAlign: "center", padding: "10px 0" }}>
          Click Refresh to get AI-powered energy saving tips
        </div>
      )}
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function WattWise() {
  const [readings, setReadings] = useState(() =>
    Object.fromEntries(DEVICES.map(d => [d.id, d.baseWatts]))
  );
  const [history, setHistory] = useState(() =>
    Array.from({ length: 12 }, (_, i) => generateHistoryPoint(i * 2))
  );
  const [tips, setTips] = useState([]);
  const [loadingTips, setLoadingTips] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState("live");
  const [uptime, setUptime] = useState(0);
  const intervalRef = useRef();

  // Simulate live sensor updates
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setReadings(prev => {
        const next = {};
        DEVICES.forEach(d => { next[d.id] = generateReading(d.baseWatts); });
        return next;
      });
      setHistory(prev => {
        const now = new Date();
        const label = `${now.getHours()}:${String(now.getMinutes()).padStart(2,'0')}`;
        const total = Math.round(Object.values(readings).reduce((a, b) => a + b, 0));
        const updated = [...prev.slice(-19), { label, total }];
        return updated;
      });
      setUptime(u => u + 3);
    }, 3000);
    return () => clearInterval(intervalRef.current);
  }, [readings]);

  // Anomaly detection
  useEffect(() => {
    const newAlerts = [];
    DEVICES.forEach(d => {
      if (readings[d.id] > d.baseWatts * 1.25) {
        newAlerts.push(`${d.icon} ${d.name} is consuming ${Math.round(readings[d.id])}W — ${Math.round(((readings[d.id] / d.baseWatts) - 1) * 100)}% above normal`);
      }
    });
    setAlerts(newAlerts);
  }, [readings]);

  const totalWatts = Object.values(readings).reduce((a, b) => a + b, 0);
  const todayKwh = (totalWatts * 10) / 1000;
  const monthlyBill = Math.round((totalWatts / 1000) * 24 * 30 * RATE_PER_KWH);

  async function fetchAITips() {
    setLoadingTips(true);
    try {
      const deviceSummary = DEVICES.map(d =>
        `${d.name}: ${Math.round(readings[d.id])}W (normal: ${d.baseWatts}W)`
      ).join(", ");

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 400,
          messages: [{
            role: "user",
            content: `A home in India has this real-time energy usage: ${deviceSummary}. Total: ${Math.round(totalWatts)}W. Estimated monthly bill: ₹${monthlyBill}. Give exactly 3 short, specific, actionable tips to reduce consumption. Be friendly and specific to the devices listed. Respond ONLY with a JSON object like: {"tips": ["tip1", "tip2", "tip3"]} — no markdown, no extra text.`
          }]
        })
      });
      const data = await response.json();
      const text = data.content[0].text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(text);
      setTips(parsed.tips);
    } catch (e) {
      setTips([
        "Your AC is the biggest consumer — set it to 24°C instead of 20°C to save up to 24% on cooling costs.",
        "Turn off the washing machine standby when not in use — it draws power even when idle.",
        "Switch remaining lights to LED bulbs — they use 80% less energy than incandescent."
      ]);
    }
    setLoadingTips(false);
  }

  const anomalyIds = new Set(
    DEVICES.filter(d => readings[d.id] > d.baseWatts * 1.25).map(d => d.id)
  );

  const tabs = [
    { id: "live", label: "⚡ Live" },
    { id: "trends", label: "📈 Trends" },
    { id: "ai", label: "🤖 AI Tips" },
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060b14",
      backgroundImage: "radial-gradient(ellipse at 20% 20%, rgba(56,189,248,0.05) 0%, transparent 50%), radial-gradient(ellipse at 80% 80%, rgba(167,139,250,0.05) 0%, transparent 50%)",
      color: "#e2e8f0",
      fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
      padding: "0 0 40px",
    }}>
      {/* Import fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&family=Space+Mono:wght@400;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      {/* Header */}
      <div style={{
        background: "rgba(6,11,20,0.95)",
        backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.06)",
        padding: "16px 28px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        position: "sticky", top: 0, zIndex: 100
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 12,
            background: "linear-gradient(135deg, #38bdf8, #0ea5e9)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, boxShadow: "0 0 20px rgba(56,189,248,0.4)"
          }}>⚡</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: -0.5 }}>WattWise</div>
            <div style={{ fontSize: 11, color: "#475569", letterSpacing: 1 }}>SMART ENERGY MONITOR</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 8, height: 8, borderRadius: "50%", background: "#34d399",
            animation: "pulse 2s infinite", boxShadow: "0 0 8px #34d399"
          }} />
          <span style={{ fontSize: 12, color: "#34d399", fontWeight: 600 }}>LIVE</span>
          <span style={{ fontSize: 12, color: "#475569", marginLeft: 4 }}>
            Uptime {Math.floor(uptime / 60)}m {uptime % 60}s
          </span>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "28px 20px 0" }}>

        {/* Alerts */}
        {alerts.length > 0 && (
          <div style={{ marginBottom: 20, animation: "fadeIn 0.4s ease" }}>
            {alerts.map((a, i) => (
              <div key={i} style={{
                background: "rgba(248,113,113,0.08)",
                border: "1px solid rgba(248,113,113,0.25)",
                borderRadius: 12, padding: "12px 18px",
                fontSize: 13, color: "#fca5a5", marginBottom: 8,
                display: "flex", alignItems: "center", gap: 10
              }}>
                <span style={{ fontSize: 16 }}>⚠️</span> {a}
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div style={{
          display: "flex", gap: 4, marginBottom: 28,
          background: "rgba(255,255,255,0.04)", borderRadius: 14, padding: 4,
          width: "fit-content"
        }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
              background: activeTab === t.id ? "rgba(56,189,248,0.15)" : "transparent",
              border: activeTab === t.id ? "1px solid rgba(56,189,248,0.3)" : "1px solid transparent",
              color: activeTab === t.id ? "#38bdf8" : "#64748b",
              borderRadius: 10, padding: "8px 20px",
              fontSize: 13, fontWeight: 600, cursor: "pointer",
              transition: "all 0.2s"
            }}>{t.label}</button>
          ))}
        </div>

        {/* LIVE TAB */}
        {activeTab === "live" && (
          <div style={{ animation: "fadeIn 0.4s ease" }}>
            {/* Dial + Stats */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 16, marginBottom: 24,
              alignItems: "center"
            }}>
              <StatCard
                label="Today's Usage"
                value={`${todayKwh.toFixed(1)} kWh`}
                sub="Based on current rate × hours"
                accent="#38bdf8"
              />
              <div style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: 20, padding: 24,
                borderTop: "3px solid #fbbf24"
              }}>
                <GlowDial watts={totalWatts} />
              </div>
              <StatCard
                label="Est. Monthly Bill"
                value={`₹${monthlyBill.toLocaleString()}`}
                sub={`@ ₹${RATE_PER_KWH}/kWh`}
                accent="#f87171"
              />
            </div>

            {/* Device Breakdown */}
            <div style={{ marginBottom: 8, fontSize: 12, color: "#475569", letterSpacing: 2, textTransform: "uppercase" }}>
              Device Breakdown
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {DEVICES.map(d => (
                <DeviceCard
                  key={d.id}
                  device={d}
                  watts={readings[d.id]}
                  isAnomaly={anomalyIds.has(d.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* TRENDS TAB */}
        {activeTab === "trends" && (
          <div style={{ animation: "fadeIn 0.4s ease" }}>
            <div style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 20, padding: 24, marginBottom: 20
            }}>
              <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 20, fontWeight: 600 }}>
                Total Consumption Over Time (W)
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={history}>
                  <defs>
                    <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 10, fontSize: 12 }}
                    labelStyle={{ color: "#94a3b8" }}
                    itemStyle={{ color: "#38bdf8" }}
                  />
                  <Area type="monotone" dataKey="total" stroke="#38bdf8" strokeWidth={2} fill="url(#grad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div style={{
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 20, padding: 24
            }}>
              <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 20, fontWeight: 600 }}>
                Current Device Usage Comparison (W)
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={DEVICES.map(d => ({ name: d.name.split(" ")[0], watts: Math.round(readings[d.id]), fill: d.color }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 10, fontSize: 12 }}
                    labelStyle={{ color: "#94a3b8" }}
                  />
                  <Bar dataKey="watts" radius={[6, 6, 0, 0]}>
                    {DEVICES.map((d, i) => (
                      <rect key={i} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* AI TIPS TAB */}
        {activeTab === "ai" && (
          <div style={{ animation: "fadeIn 0.4s ease" }}>
            <AIPanel tips={tips} loading={loadingTips} onRefresh={fetchAITips} />
            <div style={{
              marginTop: 20,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)",
              borderRadius: 20, padding: 24
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#e2e8f0", marginBottom: 16 }}>
                📊 Consumption Share
              </div>
              {DEVICES.map(d => {
                const share = (readings[d.id] / totalWatts) * 100;
                return (
                  <div key={d.id} style={{ marginBottom: 14 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                      <span style={{ fontSize: 13, color: "#94a3b8" }}>{d.icon} {d.name}</span>
                      <span style={{ fontSize: 13, color: d.color, fontFamily: "'Space Mono', monospace", fontWeight: 700 }}>
                        {share.toFixed(1)}%
                      </span>
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 99, height: 8 }}>
                      <div style={{
                        width: `${share}%`, height: "100%",
                        background: `linear-gradient(90deg, ${d.color}66, ${d.color})`,
                        borderRadius: 99, transition: "width 0.8s ease",
                        boxShadow: `0 0 6px ${d.color}44`
                      }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{ textAlign: "center", marginTop: 36, color: "#1e293b", fontSize: 12 }}>
          WattWise • Updates every 3 seconds • Data simulated for demo
        </div>
      </div>
    </div>
  );
}