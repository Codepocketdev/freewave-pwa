import { useState, useEffect, useRef } from "react";

export default function App() {
  const [showLogo, setShowLogo] = useState(true);
  const [mode, setMode] = useState(null);
  const [privKey, setPrivKey] = useState("");
  const [pubKey, setPubKey] = useState("");
  const [relays, setRelays] = useState("wss://relay.damus.io");
  const [isRunning, setIsRunning] = useState(false);
  const [status, setStatus] = useState("idle");
  const [logs, setLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);
  const canvasRef = useRef(null);
  const hasRestoredState = useRef(false);

  const API_URL = "http://localhost:5000";

// Restore state from localStorage on mount
useEffect(() => {
  if (hasRestoredState.current) return;
  hasRestoredState.current = true;

  const savedState = localStorage.getItem('freewaveState');
  if (savedState) {
    try {
      const state = JSON.parse(savedState);
      console.log('🔄 Restoring previous state:', state);
      
      if (state.mode) setMode(state.mode);
      if (state.privKey) setPrivKey(state.privKey);
      if (state.pubKey) setPubKey(state.pubKey);
      if (state.relays) setRelays(state.relays);
      if (state.isRunning) {
        setIsRunning(true);
        setStatus('connected');
        addLog('🔄 Restored previous session - still listening!');
      }
    } catch (err) {
      console.error('Failed to restore state:', err);
    }
  }
}, []);

// Save state to localStorage whenever it changes
useEffect(() => {
  if (!hasRestoredState.current) return;
  
  const state = {
    mode,
    privKey,
    pubKey,
    relays,
    isRunning,
  };
  localStorage.setItem('freewaveState', JSON.stringify(state));
}, [mode, privKey, pubKey, relays, isRunning]);

  // Auto-hide logo
  useEffect(() => {
    const timer = setTimeout(() => setShowLogo(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  // Animated waveform canvas
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let animationId;
    let time = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = 200;
    };
    resize();
    window.addEventListener("resize", resize);

    const animate = () => {
      ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const waves = isRunning ? 5 : 2;
      for (let i = 0; i < waves; i++) {
        ctx.beginPath();
        ctx.strokeStyle = isRunning
          ? `hsla(${180 + i * 20}, 100%, 60%, ${0.3 - i * 0.05})`
          : `hsla(280, 50%, 50%, ${0.2 - i * 0.05})`;
        ctx.lineWidth = 2;

        for (let x = 0; x < canvas.width; x++) {
          const y =
            canvas.height / 2 +
            Math.sin(x * 0.01 + time * 0.02 + i * 0.5) * (30 + i * 10) +
            Math.sin(x * 0.02 + time * 0.03 + i) * 15;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      time++;
      animationId = requestAnimationFrame(animate);
    };

    animate();
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
    };
  }, [isRunning]);

  // Add log entry
  const addLog = (msg) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [{ time: timestamp, msg }, ...prev].slice(0, 50));
  };

  // Validate hex key
  const isValidHex = (key) => /^[0-9a-fA-F]{64}$/.test(key);

  // Start mode
  const startMode = async () => {
  // CHECK: Don't restart if already running!
  if (isRunning) {
    addLog('⚠️ Already running! No need to restart.');
    return;
  }

  const endpoint = mode === "personal" ? "/start-personal" : "/start-social";
    const key = mode === "personal" ? privKey : pubKey;
    const relayList = relays.split("\n").filter((r) => r.trim());

    if (!key || relayList.length === 0) {
      addLog("❌ Missing key or relays");
      return;
    }

    if (!isValidHex(key)) {
      addLog("❌ Invalid hex key (must be 64 hex chars)");
      return;
    }

    try {
      setStatus("connecting");
      addLog(`🔌 Starting ${mode} mode...`);

      const response = await fetch(API_URL + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privKey: mode === "personal" ? key : undefined,
          pubKey: mode === "social" ? key : undefined,
          relay: relayList[0],
        }),
      });

      const data = await response.json();
      if (data.started) {
        setIsRunning(true);
        setStatus("connected");
        addLog("✅ Connected to relay!");
        addLog(`🎵 Listening for songs on ${relayList[0]}`);
      }
    } catch (error) {
      addLog(`❌ Connection error: ${error.message}`);
      setStatus("error");
    }
  };

  // Stop mode
  const stopMode = async () => {
    const endpoint = mode === "personal" ? "/stop-personal" : "/stop-social";

    try {
      addLog("⏹️ Stopping...");
      await fetch(API_URL + endpoint, { method: "POST" });
      setIsRunning(false);
setStatus("idle");
addLog("✅ Stopped");

// Clear state from localStorage
localStorage.removeItem('freewaveState');
    } catch (error) {
      addLog(`❌ Stop error: ${error.message}`);
    }
  };

  // Splash Screen
  if (showLogo) {
    return (
      <div style={styles.splash}>
        <div style={styles.logoContainer}>
          <img
            src="https://i.ibb.co/wZpB7H2g/freewave-logo.png"
            alt="FreeWave"
            style={styles.logoImg}
          />
          <h1 style={styles.logoText}>FreeWave</h1>
          <div style={styles.loadingBar}>
            <div style={styles.loadingBarFill}></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Animated Background Canvas */}
      <canvas ref={canvasRef} style={styles.canvas} />

      <div style={styles.content}>
        {/* Header */}
        <header style={styles.header}>
          <h1 style={styles.title}>🌊 FreeWave</h1>
          <div style={styles.statusBadge}>
            <span
              style={{
                ...styles.statusDot,
                backgroundColor:
                  status === "connected"
                    ? "#00ff88"
                    : status === "connecting"
                    ? "#ffaa00"
                    : "#666",
              }}
            />
            {status === "connected" && "Live"}
            {status === "connecting" && "Connecting..."}
            {status === "idle" && "Offline"}
            {status === "error" && "Error"}
          </div>
        </header>

        {/* Mode Selection */}
        {!mode && (
          <div style={styles.card}>
            <h2 style={styles.cardTitle}>Select Mode</h2>
            <p style={styles.subtitle}>
              Choose how you want to experience FreeWave
            </p>
            <div style={styles.modeButtons}>
              <button
                style={styles.modeButton}
                onClick={() => setMode("personal")}
              >
                <div style={styles.modeIcon}>🔐</div>
                <div style={styles.modeLabel}>Personal Mode</div>
                <div style={styles.modeDesc}>Use your private key</div>
              </button>
              <button
                style={styles.modeButton}
                onClick={() => setMode("social")}
              >
                <div style={styles.modeIcon}>🌐</div>
                <div style={styles.modeLabel}>Social Mode</div>
                <div style={styles.modeDesc}>Listen to public broadcasts</div>
              </button>
            </div>
          </div>
        )}

        {/* Personal Mode */}
        {mode === "personal" && (
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2 style={styles.cardTitle}>🔐 Personal Mode</h2>
              <button style={styles.backButton} onClick={() => setMode(null)}>
                ← Back
              </button>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Private Key (HEX)</label>
              <input
                style={styles.input}
                placeholder="64-character hex private key"
                value={privKey}
                onChange={(e) => setPrivKey(e.target.value)}
                type="password"
              />
              {privKey && !isValidHex(privKey) && (
                <span style={styles.error}>⚠️ Invalid hex format</span>
              )}
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Relays (one per line)</label>
              <textarea
                style={styles.textarea}
                placeholder="wss://relay.damus.io"
                value={relays}
                onChange={(e) => setRelays(e.target.value)}
              />
            </div>

            <button
              style={{
                ...styles.primaryButton,
                opacity: isRunning || !isValidHex(privKey) ? 0.5 : 1,
              }}
              onClick={isRunning ? stopMode : startMode}
              disabled={!isValidHex(privKey)}
            >
              {isRunning ? "⏹️ Stop Listening" : "▶️ Start Listening"}
            </button>
          </div>
        )}

        {/* Social Mode */}
        {mode === "social" && (
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h2 style={styles.cardTitle}>🌐 Social Mode</h2>
              <button style={styles.backButton} onClick={() => setMode(null)}>
                ← Back
              </button>
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Public Key (HEX)</label>
              <input
                style={styles.input}
                placeholder="64-character hex public key"
                value={pubKey}
                onChange={(e) => setPubKey(e.target.value)}
              />
              {pubKey && !isValidHex(pubKey) && (
                <span style={styles.error}>⚠️ Invalid hex format</span>
              )}
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Relays (one per line)</label>
              <textarea
                style={styles.textarea}
                placeholder="wss://relay.damus.io"
                value={relays}
                onChange={(e) => setRelays(e.target.value)}
              />
            </div>

            <button
              style={{
                ...styles.primaryButton,
                opacity: isRunning || !isValidHex(pubKey) ? 0.5 : 1,
              }}
              onClick={isRunning ? stopMode : startMode}
              disabled={!isValidHex(pubKey)}
            >
              {isRunning ? "⏹️ Stop Listening" : "▶️ Start Listening"}
            </button>
          </div>
        )}

        {/* Logs Section */}
        {mode && (
          <div style={styles.logsContainer}>
            <div style={styles.logsHeader}>
              <label style={styles.logsToggle}>
                <input
                  type="checkbox"
                  checked={showLogs}
                  onChange={() => setShowLogs(!showLogs)}
                  style={styles.checkbox}
                />
                <span>Show Live Logs</span>
              </label>
            </div>

            {showLogs && (
              <div style={styles.logsBox}>
                {logs.length === 0 && (
                  <div style={styles.emptyLogs}>
                    No logs yet. Start listening to see activity.
                  </div>
                )}
                {logs.map((log, i) => (
                  <div key={i} style={styles.logEntry}>
                    <span style={styles.logTime}>[{log.time}]</span>
                    <span style={styles.logMsg}>{log.msg}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer style={styles.footer}>
        <a
          href="https://github.com/Codepocketdev/Freewave"
          target="_blank"
          rel="noopener noreferrer"
          style={styles.footerLink}
        >
          GitHub
        </a>
        <span style={styles.footerDivider}>•</span>
        <span style={styles.footerText}>Your keys, your music</span>
      </footer>
    </div>
  );
}

const styles = {
  splash: {
    position: "fixed",
    inset: 0,
    background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 100%)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    animation: "fadeIn 0.5s ease-out",
  },
  logoContainer: {
    textAlign: "center",
    animation: "slideUp 0.8s ease-out",
  },
  logoImg: {
    width: "min(60vw, 300px)",
    height: "auto",
    filter: "drop-shadow(0 0 30px rgba(100, 200, 255, 0.3))",
    animation: "pulse 2s ease-in-out infinite",
  },
  logoText: {
    fontSize: "clamp(2rem, 6vw, 4rem)",
    fontFamily: "'Orbitron', 'Courier New', monospace",
    background: "linear-gradient(135deg, #00d4ff 0%, #7b2ff7 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    marginTop: "1rem",
    fontWeight: 900,
    letterSpacing: "0.1em",
  },
  loadingBar: {
    width: "200px",
    height: "3px",
    background: "rgba(255,255,255,0.1)",
    margin: "2rem auto 0",
    borderRadius: "2px",
    overflow: "hidden",
  },
  loadingBarFill: {
    height: "100%",
    width: "40%",
    background: "linear-gradient(90deg, #00d4ff, #7b2ff7)",
    animation: "loading 1.5s ease-in-out infinite",
  },
  container: {
    position: "fixed",
    inset: 0,
    background: "#0a0a0a",
    color: "#e0e0e0",
    fontFamily: "'Inter', -apple-system, sans-serif",
    overflow: "auto",
  },
  canvas: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100%",
    height: "200px",
    pointerEvents: "none",
    zIndex: 0,
  },
  content: {
    position: "relative",
    zIndex: 1,
    maxWidth: "600px",
    margin: "0 auto",
    padding: "220px 20px 80px",
    minHeight: "100vh",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "2rem",
  },
  title: {
    fontSize: "clamp(1.5rem, 4vw, 2.5rem)",
    fontFamily: "'Orbitron', monospace",
    background: "linear-gradient(135deg, #00d4ff 0%, #7b2ff7 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    margin: 0,
    fontWeight: 900,
  },
  statusBadge: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 16px",
    background: "rgba(255,255,255,0.05)",
    backdropFilter: "blur(10px)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "20px",
    fontSize: "0.85rem",
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    animation: "pulse 2s ease-in-out infinite",
  },
  card: {
    background: "rgba(20, 20, 30, 0.8)",
    backdropFilter: "blur(20px)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "20px",
    padding: "2rem",
    marginBottom: "1.5rem",
    boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "1.5rem",
  },
  cardTitle: {
    fontSize: "1.5rem",
    fontWeight: 700,
    margin: 0,
  },
  subtitle: {
    color: "#999",
    marginBottom: "2rem",
    fontSize: "0.95rem",
  },
  modeButtons: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "1rem",
  },
  modeButton: {
    background: "rgba(255,255,255,0.05)",
    border: "2px solid rgba(255,255,255,0.1)",
    borderRadius: "16px",
    padding: "2rem 1.5rem",
    cursor: "pointer",
    transition: "all 0.3s ease",
    textAlign: "center",
    color: "inherit",
    fontFamily: "inherit",
  },
  modeIcon: {
    fontSize: "3rem",
    marginBottom: "1rem",
  },
  modeLabel: {
    fontSize: "1.1rem",
    fontWeight: 700,
    marginBottom: "0.5rem",
  },
  modeDesc: {
    fontSize: "0.85rem",
    color: "#999",
  },
  backButton: {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    padding: "8px 16px",
    color: "#999",
    cursor: "pointer",
    fontSize: "0.9rem",
    transition: "all 0.2s ease",
  },
  formGroup: {
    marginBottom: "1.5rem",
  },
  label: {
    display: "block",
    marginBottom: "0.5rem",
    fontSize: "0.9rem",
    fontWeight: 600,
    color: "#aaa",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  input: {
    width: "100%",
    padding: "14px 16px",
    background: "rgba(0,0,0,0.4)",
    border: "1px solid rgba(255,255,255,0.15)",
    borderRadius: "10px",
    color: "#fff",
    fontSize: "0.95rem",
    fontFamily: "'Courier New', monospace",
    boxSizing: "border-box",
    transition: "all 0.2s ease",
  },
  textarea: {
    width: "100%",
    padding: "14px 16px",
    background: "rgba(0,0,0,0.4)",
    border: "1px solid rgba(255,255,255,0.15)",
    borderRadius: "10px",
    color: "#fff",
    fontSize: "0.95rem",
    fontFamily: "'Courier New', monospace",
    minHeight: "100px",
    resize: "vertical",
    boxSizing: "border-box",
    transition: "all 0.2s ease",
  },
  error: {
    display: "block",
    color: "#ff6b6b",
    fontSize: "0.85rem",
    marginTop: "0.5rem",
  },
  primaryButton: {
    width: "100%",
    padding: "16px",
    background: "linear-gradient(135deg, #00d4ff 0%, #7b2ff7 100%)",
    border: "none",
    borderRadius: "12px",
    color: "#fff",
    fontSize: "1.1rem",
    fontWeight: 700,
    cursor: "pointer",
    transition: "all 0.3s ease",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  logsContainer: {
    marginTop: "2rem",
  },
  logsHeader: {
    marginBottom: "1rem",
  },
  logsToggle: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    cursor: "pointer",
    fontSize: "0.95rem",
    fontWeight: 600,
    color: "#aaa",
  },
  checkbox: {
    width: "18px",
    height: "18px",
    cursor: "pointer",
  },
  logsBox: {
    background: "rgba(0,0,0,0.6)",
    border: "1px solid rgba(0,255,136,0.2)",
    borderRadius: "12px",
    padding: "1rem",
    maxHeight: "300px",
    overflowY: "auto",
    fontFamily: "'Courier New', monospace",
    fontSize: "0.85rem",
  },
  emptyLogs: {
    color: "#666",
    textAlign: "center",
    padding: "2rem 1rem",
  },
  logEntry: {
    padding: "6px 0",
    borderBottom: "1px solid rgba(255,255,255,0.05)",
  },
  logTime: {
    color: "#00ff88",
    marginRight: "10px",
  },
  logMsg: {
    color: "#e0e0e0",
  },
  footer: {
    position: "fixed",
    bottom: 0,
    left: 0,
    right: 0,
    padding: "1rem",
    textAlign: "center",
    background: "rgba(0,0,0,0.8)",
    backdropFilter: "blur(10px)",
    borderTop: "1px solid rgba(255,255,255,0.1)",
    fontSize: "0.85rem",
    zIndex: 10,
  },
  footerLink: {
    color: "#00d4ff",
    textDecoration: "none",
    fontWeight: 600,
  },
  footerDivider: {
    margin: "0 1rem",
    color: "#666",
  },
  footerText: {
    color: "#999",
  },
};

// Add CSS animations - inject into document
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement("style");
  styleSheet.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap');

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes slideUp {
      from {
        opacity: 0;
        transform: translateY(30px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    @keyframes loading {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(500%); }
    }

    button:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(0,212,255,0.3);
    }

    input:focus, textarea:focus {
      outline: none;
      border-color: rgba(0,212,255,0.5);
      box-shadow: 0 0 0 3px rgba(0,212,255,0.1);
    }

    .logsBox::-webkit-scrollbar {
      width: 8px;
    }

    .logsBox::-webkit-scrollbar-track {
      background: rgba(255,255,255,0.05);
      border-radius: 4px;
    }

    .logsBox::-webkit-scrollbar-thumb {
      background: rgba(0,255,136,0.3);
      border-radius: 4px;
    }

    .logsBox::-webkit-scrollbar-thumb:hover {
      background: rgba(0,255,136,0.5);
    }
  `;
  document.head.appendChild(styleSheet);
}

