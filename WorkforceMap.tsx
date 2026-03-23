"use client";

import { useState, useCallback } from "react";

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

interface Props {
  agents: Agent[];
  edges: Edge[];
}

const WAVE_COLOR: Record<number, string> = {
  1: "#0d9488",
  2: "#2563eb",
  3: "#7c3aed",
};

const WAVE_LABEL: Record<number, string> = {
  1: "Wave 1 — Quick wins",
  2: "Wave 2 — Core platform",
  3: "Wave 3 — Advanced",
};

const EDGE_COLOR: Record<string, string> = {
  handoff:    "#2563eb",
  trigger:    "#0d9488",
  oversight:  "#d97706",
  "data-share": "#7c3aed",
};

function computeLayout(agents: Agent[]): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  const waves: Record<number, Agent[]> = { 1: [], 2: [], 3: [] };

  for (const a of agents) {
    const w = a.wave === 1 ? 1 : a.wave === 2 ? 2 : 3;
    waves[w].push(a);
  }

  const W = 760;
  const rowY = [100, 260, 420];
  const NODE_W = 160;
  const NODE_H = 72;

  [1, 2, 3].forEach((wave) => {
    const group = waves[wave];
    if (!group.length) return;
    const totalW = group.length * NODE_W + (group.length - 1) * 40;
    const startX = (W - totalW) / 2;
    group.forEach((a, i) => {
      positions[a.id] = {
        x: startX + i * (NODE_W + 40),
        y: rowY[wave - 1],
      };
    });
  });

  return positions;
}

export default function WorkforceMap({ agents, edges }: Props) {
  const [selected, setSelected] = useState<Agent | null>(null);
  const positions = computeLayout(agents);

  const NODE_W = 160;
  const NODE_H = 72;
  const SVG_W = 780;
  const SVG_H = 520;

  const getCenter = useCallback((id: string) => {
    const p = positions[id];
    if (!p) return { x: 0, y: 0 };
    return { x: p.x + NODE_W / 2, y: p.y + NODE_H / 2 };
  }, [positions]);

  return (
    <div style={{ display: "flex", gap: 0, width: "100%" }}>
      {/* SVG Map */}
      <div style={{
        flex: 1,
        background: "var(--bg2)",
        border: "1px solid var(--border)",
        borderRadius: selected ? "16px 0 0 16px" : 16,
        overflow: "hidden",
        transition: "border-radius 0.3s ease",
      }}>
        {/* Wave legend */}
        <div style={{
          display: "flex",
          gap: 20,
          padding: "12px 20px",
          borderBottom: "1px solid var(--border)",
          alignItems: "center",
        }}>
          {[1, 2, 3].map(w => (
            <div key={w} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: WAVE_COLOR[w] }} />
              <span style={{ fontSize: "0.68rem", color: "var(--text2)", letterSpacing: "0.04em" }}>
                {WAVE_LABEL[w]}
              </span>
            </div>
          ))}
          <div style={{ marginLeft: "auto", display: "flex", gap: 16 }}>
            {Object.entries(EDGE_COLOR).map(([type, color]) => (
              <div key={type} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 18, height: 2, background: color, borderRadius: 1 }} />
                <span style={{ fontSize: "0.62rem", color: "var(--text3)", letterSpacing: "0.04em" }}>
                  {type}
                </span>
              </div>
            ))}
          </div>
        </div>

        <svg
          width="100%"
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          style={{ display: "block" }}
        >
          <defs>
            {Object.entries(EDGE_COLOR).map(([type, color]) => (
              <marker
                key={type}
                id={`arrow-${type}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path
                  d="M2 1L8 5L2 9"
                  fill="none"
                  stroke={color}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            ))}
          </defs>

          {/* Wave row labels */}
          {[1, 2, 3].map(w => (
            <text
              key={w}
              x="16"
              y={w === 1 ? 100 : w === 2 ? 260 : 420}
              fontSize="9"
              fontFamily="'DM Mono', monospace"
              fill={WAVE_COLOR[w]}
              opacity="0.6"
              letterSpacing="0.12em"
            >
              W{w}
            </text>
          ))}

          {/* Edges */}
          {edges.map((edge, i) => {
            const from = getCenter(edge.from);
            const to = getCenter(edge.to);
            if (!from || !to) return null;
            const color = EDGE_COLOR[edge.type] || "#4a5568";
            const mx = (from.x + to.x) / 2;
            // If multiple edges share very similar geometry, they can visually merge.
            // A tiny per-edge curve offset helps ensure distinct edges are still noticeable.
            const curveOffset = (i - (edges.length - 1) / 2) * 4;
            const my = (from.y + to.y) / 2 - 20 + curveOffset;
            return (
              <g key={i}>
                <path
                  d={`M${from.x} ${from.y} Q${mx} ${my} ${to.x} ${to.y}`}
                  fill="none"
                  stroke={color}
                  strokeWidth="1.5"
                  strokeOpacity="0.5"
                  strokeDasharray="5 3"
                  markerEnd={`url(#arrow-${edge.type})`}
                  style={{
                    strokeDashoffset: 0,
                    animation: "drawLine 1s ease forwards",
                  }}
                />
              </g>
            );
          })}

          {/* Agent nodes */}
          {agents.map((agent) => {
            const p = positions[agent.id];
            if (!p) return null;
            const color = WAVE_COLOR[agent.wave] || "#4a5568";
            const isSelected = selected?.id === agent.id;
            const isOrchestrator = agent.orchestrator;

            return (
              <g
                key={agent.id}
                onClick={() => setSelected(isSelected ? null : agent)}
                style={{ cursor: "pointer" }}
              >
                {/* Glow ring on selected */}
                {isSelected && (
                  <rect
                    x={p.x - 4}
                    y={p.y - 4}
                    width={NODE_W + 8}
                    height={NODE_H + 8}
                    rx="14"
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    opacity="0.6"
                  />
                )}
                {/* Node body */}
                <rect
                  x={p.x}
                  y={p.y}
                  width={NODE_W}
                  height={NODE_H}
                  rx="10"
                  fill={isSelected ? "#1a2330" : "#0d1117"}
                  stroke={isSelected ? color : "rgba(255,255,255,0.08)"}
                  strokeWidth={isSelected ? "1.5" : "1"}
                />
                {/* Wave colour bar */}
                <rect
                  x={p.x}
                  y={p.y}
                  width={NODE_W}
                  height="3"
                  rx="2"
                  fill={color}
                />
                {/* Orchestrator badge */}
                {isOrchestrator && (
                  <>
                    <rect
                      x={p.x + NODE_W - 52}
                      y={p.y + 10}
                      width={44}
                      height={14}
                      rx="4"
                      fill={`${color}22`}
                      stroke={`${color}66`}
                      strokeWidth="0.5"
                    />
                    <text
                      x={p.x + NODE_W - 30}
                      y={p.y + 20}
                      fontSize="8"
                      fontFamily="'DM Mono', monospace"
                      fill={color}
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      ORCH
                    </text>
                  </>
                )}
                {/* Agent name */}
                <text
                  x={p.x + 12}
                  y={p.y + 26}
                  fontSize="11"
                  fontFamily="'DM Sans', sans-serif"
                  fontWeight="500"
                  fill="#e2e8f2"
                >
                  {agent.name.length > 20 ? agent.name.slice(0, 18) + "…" : agent.name}
                </text>
                {/* Augments label */}
                <text
                  x={p.x + 12}
                  y={p.y + 44}
                  fontSize="9.5"
                  fontFamily="'DM Mono', monospace"
                  fill={color}
                  opacity="0.8"
                >
                  ↑ {(agent.augments || "").length > 22
                    ? (agent.augments || "").slice(0, 20) + "…"
                    : (agent.augments || "")}
                </text>
                {/* Tools count */}
                <text
                  x={p.x + 12}
                  y={p.y + 60}
                  fontSize="9"
                  fontFamily="'DM Mono', monospace"
                  fill="rgba(255,255,255,0.3)"
                >
                  {(agent.tools || []).length} tools · {agent.priority}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Agent detail panel */}
      {selected && (
        <div style={{
          width: 300,
          background: "var(--bg3)",
          border: "1px solid var(--border2)",
          borderLeft: `3px solid ${WAVE_COLOR[selected.wave] || "#2563eb"}`,
          borderRadius: "0 16px 16px 0",
          padding: "1.5rem",
          animation: "fadeUp 0.2s ease both",
          overflowY: "auto",
          maxHeight: 560,
        }}>
          {/* Close */}
          <button
            onClick={() => setSelected(null)}
            style={{
              float: "right",
              background: "none",
              border: "none",
              color: "var(--text3)",
              cursor: "pointer",
              fontSize: "1rem",
              lineHeight: 1,
            }}
          >✕</button>

          {/* Wave badge */}
          <div style={{
            display: "inline-block",
            padding: "2px 8px",
            borderRadius: 4,
            background: `${WAVE_COLOR[selected.wave]}22`,
            border: `1px solid ${WAVE_COLOR[selected.wave]}44`,
            fontSize: "0.62rem",
            fontFamily: "'DM Mono', monospace",
            color: WAVE_COLOR[selected.wave],
            letterSpacing: "0.1em",
            marginBottom: "0.75rem",
          }}>
            {WAVE_LABEL[selected.wave]}
          </div>

          {/* Name */}
          <div style={{
            fontFamily: "'Instrument Serif', serif",
            fontSize: "1.2rem",
            color: "var(--text)",
            lineHeight: 1.3,
            marginBottom: "0.5rem",
          }}>
            {selected.name}
          </div>

          {/* Purpose */}
          <p style={{
            fontSize: "0.78rem",
            color: "var(--text2)",
            lineHeight: 1.65,
            marginBottom: "1.25rem",
          }}>
            {selected.purpose}
          </p>

          <DetailRow label="Augments" value={selected.augments} color={WAVE_COLOR[selected.wave]} />
          <DetailRow label="Inputs" value={selected.inputs} />
          <DetailRow label="Outputs" value={selected.outputs} />

          {/* Tools */}
          <div style={{ marginBottom: "1rem" }}>
            <div style={{
              fontSize: "0.6rem",
              letterSpacing: "0.12em",
              color: "var(--text3)",
              textTransform: "uppercase",
              marginBottom: "0.4rem",
            }}>Tools</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {(selected.tools || []).map((tool, i) => (
                <span key={i} style={{
                  padding: "2px 8px",
                  background: "var(--bg4)",
                  border: "1px solid var(--border2)",
                  borderRadius: 4,
                  fontSize: "0.68rem",
                  fontFamily: "'DM Mono', monospace",
                  color: "var(--text2)",
                }}>
                  {tool}
                </span>
              ))}
            </div>
          </div>

          {/* Priority badge */}
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{
              padding: "2px 8px",
              borderRadius: 4,
              fontSize: "0.62rem",
              fontFamily: "'DM Mono', monospace",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              background: selected.priority === "high"
                ? "rgba(220,38,38,0.12)"
                : selected.priority === "medium"
                ? "rgba(217,119,6,0.12)"
                : "rgba(5,150,105,0.12)",
              color: selected.priority === "high" ? "#f87171"
                : selected.priority === "medium" ? "#fbbf24"
                : "#34d399",
              border: `1px solid ${selected.priority === "high"
                ? "rgba(220,38,38,0.3)"
                : selected.priority === "medium"
                ? "rgba(217,119,6,0.3)"
                : "rgba(5,150,105,0.3)"}`,
            }}>
              {selected.priority} priority
            </span>
            {selected.orchestrator && (
              <span style={{
                padding: "2px 8px",
                borderRadius: 4,
                fontSize: "0.62rem",
                fontFamily: "'DM Mono', monospace",
                letterSpacing: "0.08em",
                background: `${WAVE_COLOR[selected.wave]}18`,
                color: WAVE_COLOR[selected.wave],
                border: `1px solid ${WAVE_COLOR[selected.wave]}33`,
              }}>
                orchestrator
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ marginBottom: "0.9rem" }}>
      <div style={{
        fontSize: "0.6rem",
        letterSpacing: "0.12em",
        color: "var(--text3)",
        textTransform: "uppercase",
        marginBottom: "0.25rem",
      }}>{label}</div>
      <div style={{
        fontSize: "0.75rem",
        color: color || "var(--text2)",
        lineHeight: 1.6,
        fontFamily: color ? "'DM Mono', monospace" : "inherit",
      }}>{value}</div>
    </div>
  );
}
