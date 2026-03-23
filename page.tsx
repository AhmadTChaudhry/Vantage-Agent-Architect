"use client";

import { useState, useRef, useCallback } from "react";
import WorkforceMap from "@/components/WorkforceMap";

interface Initiative {
  id: string;
  name: string;
  description: string;
  department: string;
  impact: number;
  cost: number;
  complexity: number;
  timeToValue: number;
  priority: string;
  wave: number;
}

interface Agent {
  id: string;
  name: string;
  purpose: string;
  tools: string[];
  augments: string;
  inputs: string;
  outputs: string;
  orchestrator: boolean;
  wave: number;
  priority: string;
  initiativeId: string;
}

interface Edge {
  from: string;
  to: string;
  label: string;
  type: string;
}

interface VantageResult {
  orgName: string;
  generated_at: string;
  initiatives: Initiative[];
  agents: Agent[];
  edges: Edge[];
  summary: {
    totalInitiatives: number;
    totalAgents: number;
    wave1: number;
    wave2: number;
    wave3: number;
    orchestrators: number;
  };
}

type View = "map" | "agents" | "initiatives";
type Status = "idle" | "loading" | "done" | "error";

const WAVE_COLOR: Record<number, string> = {
  1: "#0d9488",
  2: "#2563eb",
  3: "#7c3aed",
};

const PRIORITY_COLOR: Record<string, string> = {
  high: "#f87171",
  medium: "#fbbf24",
  low: "#34d399",
};

const PRIORITY_BG: Record<string, string> = {
  high: "rgba(220,38,38,0.1)",
  medium: "rgba(217,119,6,0.1)",
  low: "rgba(5,150,105,0.1)",
};

function ScoreBar({ value, max = 10, color }: { value: number; max?: number; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <div style={{
        flex: 1,
        height: 4,
        background: "var(--bg4)",
        borderRadius: 2,
        overflow: "hidden",
      }}>
        <div style={{
          width: `${(value / max) * 100}%`,
          height: "100%",
          background: color,
          borderRadius: 2,
        }} />
      </div>
      <span style={{
        fontSize: "0.68rem",
        fontFamily: "'DM Mono', monospace",
        color: "var(--text3)",
        minWidth: 16,
      }}>{value}</span>
    </div>
  );
}

export default function Home() {
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<VantageResult | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [orgName, setOrgName] = useState("");
  const [fileName, setFileName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [view, setView] = useState<View>("map");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFile = useCallback((file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    const isPdf = file.type === "application/pdf" || ext === "pdf";

    if (!isPdf) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setText(e.target?.result as string);
        setFileName(file.name);
        setResult(null);
        setError("");
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = String(e.target?.result || "").split(",")[1] || "";

      try {
        const res = await fetch("/api/parse-pdf", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ base64 }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "PDF parsing failed");

        setText(data.text ?? "");
        setFileName(file.name);
        setResult(null);
        setError("");
      } catch (err: unknown) {
        setText("");
        setFileName(file.name);
        setResult(null);
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    };

    reader.readAsDataURL(file);
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadFile(file);
  };

  const runAnalysis = async () => {
    if (!text.trim()) return;
    setStatus("loading");
    setResult(null);
    setError("");

    try {
      const res = await fetch("/api/analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgName, text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setResult(data);
      setStatus("done");
      setView("map");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  };

  const exportJSON = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vantage-${result.orgName.replace(/\s+/g, "-").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // `WorkforceMap` renders nodes for `agents` keyed by `agent.id`.
  // The webhook returns `edges.from/to` as initiative ids (`init-*`), so we remap them here.
  const edgesForMap: Edge[] = result
    ? (() => {
        const initiativeToAgentId: Record<string, string> = {};
        for (const a of result.agents) {
          initiativeToAgentId[a.initiativeId] = a.id;
        }

        return result.edges
          .filter((e) => initiativeToAgentId[e.from] && initiativeToAgentId[e.to])
          .map((e) => ({
            ...e,
            from: initiativeToAgentId[e.from],
            to: initiativeToAgentId[e.to],
          }));
      })()
    : [];

  return (
    <main style={{
      minHeight: "100vh",
      maxWidth: 1100,
      margin: "0 auto",
      padding: "2rem 1.5rem 4rem",
    }}>

      {/* Header */}
      <header
        className="fade-up"
        style={{
          marginBottom: "2.5rem",
          border: "1px solid var(--border)",
          borderRadius: 16,
          padding: "1.4rem 1.5rem",
          background:
            "radial-gradient(900px circle at 6% 0%, rgba(37,99,235,0.22), transparent 48%), radial-gradient(700px circle at 92% 18%, rgba(13,148,136,0.18), transparent 55%), linear-gradient(180deg, rgba(19,25,32,0.65), rgba(13,17,23,0.4))",
        }}
      >
        {/* Brand row */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <div
            style={{
              width: 38,
              height: 38,
              background: "var(--bg3)",
              border: "1px solid var(--border2)",
              borderRadius: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "0 0 auto",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <rect x="2" y="2" width="6" height="6" rx="1.5" fill="#2563eb" opacity="0.9" />
              <rect x="12" y="2" width="6" height="6" rx="1.5" fill="#0d9488" opacity="0.7" />
              <rect x="2" y="12" width="6" height="6" rx="1.5" fill="#7c3aed" opacity="0.5" />
              <rect x="12" y="12" width="6" height="6" rx="1.5" fill="#2563eb" opacity="0.3" />
            </svg>
          </div>

          <h1
            style={{
              fontFamily: "'Instrument Serif', serif",
              fontSize: "clamp(1.75rem, 2.8vw, 2.3rem)",
              fontWeight: 400,
              color: "var(--text)",
              letterSpacing: "-0.01em",
            }}
          >
            Vantage
          </h1>

          <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
            {result && (
              <button
                onClick={exportJSON}
                style={{
                  padding: "5px 14px",
                  background: "transparent",
                  border: "1px solid var(--border2)",
                  borderRadius: 6,
                  fontSize: "0.72rem",
                  fontFamily: "'DM Mono', monospace",
                  color: "var(--text2)",
                  cursor: "pointer",
                }}
              >
                ↓ Export JSON
              </button>
            )}
          </div>
        </div>

        {/* Hero content */}
        <div className="heroGrid">
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "0.28rem 0.46rem",
                borderRadius: 999,
                border: "1px solid var(--border2)",
                background: "rgba(13,17,23,0.55)",
                marginBottom: 12,
              }}
            >
              <span
                style={{
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "0.6rem",
                  letterSpacing: "0.11em",
                  textTransform: "uppercase",
                  color: "var(--text3)",
                }}
              >
                Strategy to Agents
              </span>
            </div>

            <h2
              style={{
                fontFamily: "'Instrument Serif', serif",
                fontSize: "clamp(2rem, 3.1vw, 2.9rem)",
                fontWeight: 400,
                color: "var(--text)",
                letterSpacing: "-0.02em",
                lineHeight: 1.05,
                marginBottom: 14,
              }}
            >
              From strategy to agent architecture
              <br />
              in minutes.
            </h2>

            <p
              style={{
                fontSize: "0.9rem",
                color: "var(--text2)",
                lineHeight: 1.6,
                maxWidth: 560,
                marginBottom: 16,
              }}
            >
              Turn strategic plans into a workforce blueprint: initiatives, agent roles, and the relationships that
              connect them into an execution-ready architecture.
            </p>

            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text3)",
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                Supports `.txt`, `.pdf`, `.md`
              </div>
            </div>
          </div>

          <div className="heroCards">
            <div className="heroCard">
              <div className="heroCardTitle">
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 999,
                    background: "#2563eb",
                    boxShadow: "0 0 0 4px rgba(37,99,235,0.12)",
                    flex: "0 0 auto",
                  }}
                />
                INITIATIVES
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text2)", lineHeight: 1.55 }}>
                Generate initiatives with departments, priority, and execution scoring.
              </div>
            </div>

            <div className="heroCard">
              <div className="heroCardTitle">
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 999,
                    background: "#0d9488",
                    boxShadow: "0 0 0 4px rgba(13,148,136,0.12)",
                    flex: "0 0 auto",
                  }}
                />
                AGENTS
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text2)", lineHeight: 1.55 }}>
                Build an agent workforce with tools, augments, wave, and orchestrator roles.
              </div>
            </div>

            <div className="heroCard">
              <div className="heroCardTitle">
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 999,
                    background: "#d97706",
                    boxShadow: "0 0 0 4px rgba(217,119,6,0.12)",
                    flex: "0 0 auto",
                  }}
                />
                RELATIONSHIPS
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text2)", lineHeight: 1.55 }}>
                Map initiative-to-agent connections into a workforce architecture view.
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Upload section */}
      <div className="fade-up fade-up-1" style={{ marginBottom: "1.5rem" }}>
        <div style={{ display: "flex", gap: 12, marginBottom: 10 }}>
          <input
            value={orgName}
            onChange={e => setOrgName(e.target.value)}
            placeholder="Organisation name"
            style={{
              flex: 1,
              background: "var(--bg2)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--text)",
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.85rem",
              padding: "0.6rem 0.9rem",
              outline: "none",
            }}
            onFocus={e => e.target.style.borderColor = "var(--accent)"}
            onBlur={e => e.target.style.borderColor = "var(--border)"}
          />
        </div>

        {/* Drop zone */}
        <div
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          style={{
            border: `1.5px dashed ${isDragging ? "var(--accent)" : "var(--border2)"}`,
            borderRadius: 8,
            padding: "1rem 1.25rem",
            marginBottom: 10,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: isDragging ? "rgba(37,99,235,0.05)" : "var(--bg2)",
            transition: "all 0.15s",
          }}
        >
          <span style={{ fontSize: "1.2rem", opacity: 0.6 }}>📄</span>
          <div>
            <div style={{ fontSize: "0.8rem", color: fileName ? "var(--accentLt)" : "var(--text)" }}>
              {fileName ? `✓ ${fileName}` : "Drop a .txt or .pdf file, or click to browse"}
            </div>
            <div style={{ fontSize: "0.68rem", color: "var(--text3)", marginTop: 2 }}>
              Strategic plans, initiative lists, or any text document
            </div>
          </div>
          <input ref={fileRef} type="file" accept=".txt,.pdf,.md" onChange={e => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
          }} style={{ display: "none" }} />
        </div>

        {/* Textarea */}
        <textarea
          value={text}
          onChange={e => { setText(e.target.value); setFileName(""); }}
          placeholder="Or paste your strategic plan text here…"
          rows={8}
          style={{
            width: "100%",
            background: "var(--bg2)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            color: "var(--text)",
            fontFamily: "'DM Mono', monospace",
            fontSize: "0.73rem",
            lineHeight: 1.7,
            padding: "0.85rem 1rem",
            resize: "vertical",
            outline: "none",
            transition: "border-color 0.15s",
          }}
          onFocus={e => e.target.style.borderColor = "var(--accent)"}
          onBlur={e => e.target.style.borderColor = "var(--border)"}
        />

        <button
          onClick={runAnalysis}
          disabled={!text.trim() || status === "loading"}
          style={{
            marginTop: 10,
            width: "100%",
            padding: "0.75rem",
            background: !text.trim() || status === "loading" ? "var(--bg3)" : "var(--accent)",
            color: !text.trim() || status === "loading" ? "var(--text3)" : "#fff",
            border: "none",
            borderRadius: 8,
            fontFamily: "'DM Sans', sans-serif",
            fontWeight: 500,
            fontSize: "0.9rem",
            cursor: !text.trim() || status === "loading" ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            transition: "all 0.15s",
          }}
        >
          {status === "loading" ? (
            <>
              <div style={{
                width: 16, height: 16,
                border: "2px solid rgba(255,255,255,0.3)",
                borderTopColor: "#fff",
                borderRadius: "50%",
                animation: "spin 0.7s linear infinite",
              }} />
              Agents working…
            </>
          ) : "Generate agent workforce →"}
        </button>

        {error && (
          <div style={{
            marginTop: 10,
            padding: "0.75rem 1rem",
            background: "rgba(220,38,38,0.08)",
            border: "1px solid rgba(220,38,38,0.2)",
            borderRadius: 8,
            color: "#f87171",
            fontSize: "0.78rem",
          }}>⚠ {error}</div>
        )}
      </div>

      {/* Results */}
      {status === "done" && result && (
        <>
          {/* Org + stat row */}
          <div className="fade-up" style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: "1.25rem",
            flexWrap: "wrap",
          }}>
            <h2 style={{
              fontFamily: "'Instrument Serif', serif",
              fontSize: "1.15rem",
              fontWeight: 400,
              color: "var(--text)",
            }}>{result.orgName}</h2>
            <div style={{ height: 16, width: 1, background: "var(--border2)" }} />
            {[
              { label: `${result.summary.totalInitiatives} initiatives`, color: "var(--text2)" },
              { label: `${result.summary.totalAgents} agents`, color: "var(--accentLt)" },
              { label: `${result.summary.wave1} wave 1`, color: WAVE_COLOR[1] },
              { label: `${result.summary.wave2} wave 2`, color: WAVE_COLOR[2] },
              { label: `${result.summary.wave3} wave 3`, color: WAVE_COLOR[3] },
              { label: `${result.summary.orchestrators} orchestrators`, color: "var(--amber)" },
            ].map(chip => (
              <div key={chip.label} style={{
                padding: "3px 10px",
                background: "var(--bg2)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                fontSize: "0.7rem",
                fontFamily: "'DM Mono', monospace",
                color: chip.color,
              }}>{chip.label}</div>
            ))}
          </div>

          {/* View tabs */}
          <div className="fade-up fade-up-1" style={{
            display: "flex",
            gap: 4,
            marginBottom: "1rem",
            background: "var(--bg2)",
            padding: 4,
            borderRadius: 8,
            width: "fit-content",
          }}>
            {(["map", "agents", "initiatives"] as View[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                style={{
                  padding: "6px 16px",
                  background: view === v ? "var(--bg4)" : "transparent",
                  border: view === v ? "1px solid var(--border2)" : "1px solid transparent",
                  borderRadius: 6,
                  color: view === v ? "var(--text)" : "var(--text3)",
                  fontSize: "0.78rem",
                  fontFamily: "'DM Mono', monospace",
                  cursor: "pointer",
                  transition: "all 0.15s",
                  textTransform: "capitalize",
                }}
              >{v === "map" ? "workforce map" : v}</button>
            ))}
          </div>

          {/* Map view */}
          {view === "map" && (
            <div className="fade-up fade-up-2">
              <WorkforceMap agents={result.agents} edges={edgesForMap} />
              <p style={{
                marginTop: 10,
                fontSize: "0.68rem",
                color: "var(--text3)",
                fontFamily: "'DM Mono', monospace",
              }}>
                Click any agent node to see full specification
              </p>
            </div>
          )}

          {/* Agents view */}
          {view === "agents" && (
            <div className="fade-up fade-up-2" style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: 12,
            }}>
              {result.agents.map((agent, i) => (
                <div key={agent.id} className={`fade-up fade-up-${Math.min(i + 1, 5)}`} style={{
                  background: "var(--bg2)",
                  border: "1px solid var(--border)",
                  borderTop: `3px solid ${WAVE_COLOR[agent.wave] || "#2563eb"}`,
                  borderRadius: "0 0 12px 12px",
                  padding: "1rem 1.25rem",
                }}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{
                      fontFamily: "'Instrument Serif', serif",
                      fontSize: "1rem",
                      color: "var(--text)",
                      lineHeight: 1.3,
                      flex: 1,
                      paddingRight: 8,
                    }}>{agent.name}</div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
                      <span style={{
                        padding: "1px 6px",
                        borderRadius: 3,
                        fontSize: "0.6rem",
                        fontFamily: "'DM Mono', monospace",
                        background: PRIORITY_BG[agent.priority] || "rgba(107,114,128,0.1)",
                        color: PRIORITY_COLOR[agent.priority] || "#9ca3af",
                        border: `1px solid ${PRIORITY_COLOR[agent.priority] || "#9ca3af"}33`,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                      }}>{agent.priority}</span>
                    </div>
                  </div>

                  <p style={{ fontSize: "0.75rem", color: "var(--text2)", lineHeight: 1.6, marginBottom: "0.9rem" }}>
                    {agent.purpose}
                  </p>

                  <div style={{ fontSize: "0.65rem", color: "var(--text3)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>Augments</div>
                  <div style={{ fontSize: "0.72rem", fontFamily: "'DM Mono', monospace", color: WAVE_COLOR[agent.wave], marginBottom: "0.75rem" }}>
                    {agent.augments}
                  </div>

                  <div style={{ fontSize: "0.65rem", color: "var(--text3)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>Tools</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {(agent.tools || []).map((t, j) => (
                      <span key={j} style={{
                        padding: "2px 7px",
                        background: "var(--bg3)",
                        border: "1px solid var(--border)",
                        borderRadius: 3,
                        fontSize: "0.65rem",
                        fontFamily: "'DM Mono', monospace",
                        color: "var(--text2)",
                      }}>{t}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Initiatives view */}
          {view === "initiatives" && (
            <div className="fade-up fade-up-2" style={{
              background: "var(--bg2)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              overflow: "hidden",
            }}>
              {/* Table header */}
              <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 120px 60px 60px 60px 60px 80px",
                padding: "0.6rem 1rem",
                borderBottom: "1px solid var(--border)",
                background: "var(--bg3)",
              }}>
                {["Initiative", "Department", "Impact", "Cost", "Complex", "Speed", "Priority"].map(h => (
                  <span key={h} style={{
                    fontSize: "0.6rem",
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: "var(--text3)",
                  }}>{h}</span>
                ))}
              </div>

              {result.initiatives.map((init, i) => (
                <div key={init.id} style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 120px 60px 60px 60px 60px 80px",
                  padding: "0.9rem 1rem",
                  borderBottom: i < result.initiatives.length - 1 ? "1px solid var(--border)" : "none",
                  alignItems: "center",
                  transition: "background 0.1s",
                }}
                  onMouseEnter={e => (e.currentTarget as HTMLDivElement).style.background = "var(--bg3)"}
                  onMouseLeave={e => (e.currentTarget as HTMLDivElement).style.background = "transparent"}
                >
                  <div>
                    <div style={{ fontSize: "0.82rem", color: "var(--text)", marginBottom: 2 }}>{init.name}</div>
                    <div style={{ fontSize: "0.68rem", color: "var(--text3)", lineHeight: 1.5 }}>{init.description}</div>
                  </div>
                  <span style={{ fontSize: "0.7rem", fontFamily: "'DM Mono', monospace", color: "var(--text2)" }}>
                    {init.department}
                  </span>
                  <div><ScoreBar value={init.impact} color="#2563eb" /></div>
                  <div><ScoreBar value={init.cost} color="#dc2626" /></div>
                  <div><ScoreBar value={init.complexity} color="#d97706" /></div>
                  <div><ScoreBar value={init.timeToValue} color="#059669" /></div>
                  <span style={{
                    padding: "2px 8px",
                    borderRadius: 4,
                    fontSize: "0.62rem",
                    fontFamily: "'DM Mono', monospace",
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                    background: PRIORITY_BG[init.priority] || "rgba(107,114,128,0.1)",
                    color: PRIORITY_COLOR[init.priority] || "#9ca3af",
                    border: `1px solid ${PRIORITY_COLOR[init.priority] || "#9ca3af"}33`,
                  }}>{init.priority}</span>
                </div>
              ))}
            </div>
          )}

          {/* Footer */}
          <div style={{
            marginTop: "1.5rem",
            fontSize: "0.65rem",
            fontFamily: "'DM Mono', monospace",
            color: "var(--text3)",
            textAlign: "right",
          }}>
            Generated {new Date(result.generated_at).toLocaleString()} · powered by Gemini 2.5 Flash via n8n - Ahmad T Chaudhry
          </div>
        </>
      )}
    </main>
  );
}
