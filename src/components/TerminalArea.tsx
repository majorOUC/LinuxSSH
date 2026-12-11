import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { useStore } from "../store";
import { terminals } from "../util";
import * as api from "../api";
import type { SessionInfo } from "../types";

const TERM_THEME = {
  background: "#1e1e22",
  foreground: "#e4e4e7",
  cursor: "#0a84ff",
  cursorAccent: "#1e1e22",
  selectionBackground: "rgba(10,132,255,0.35)",
  black: "#3a3a3c",
  red: "#ff6b6b",
  green: "#32d74b",
  yellow: "#ffd60a",
  blue: "#64a8ff",
  magenta: "#bf5af2",
  cyan: "#64d2ff",
  white: "#e4e4e7",
  brightBlack: "#636366",
  brightRed: "#ff8a8a",
  brightGreen: "#5de374",
  brightYellow: "#ffe34d",
  brightBlue: "#8abcff",
  brightMagenta: "#d18cf5",
  brightCyan: "#8ee0ff",
  brightWhite: "#ffffff",
};

function TerminalView({ session, active }: { session: SessionInfo; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const term = new Terminal({
      fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, 'Courier New', monospace",
      fontSize: 14,
      lineHeight: 1.25,
      cursorBlink: false,
      scrollback: 8000,
      theme: TERM_THEME,
      allowProposedApi: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    terminals.set(session.id, { term, fit });
    requestAnimationFrame(() => {
      try { fit.fit(); } catch { /* 容器未就绪 */ }
    });

    term.onData((d) => {
      api.termWrite(session.id, d).catch(() => {});
    });
    let resizeTimer: number | undefined;
    term.onResize(({ cols, rows }) => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        api.termResize(session.id, cols, rows).catch(() => {});
      }, 150);
    });

    const ro = new ResizeObserver(() => {
      if (el.offsetParent !== null) {
        try { fit.fit(); } catch { /* ignore */ }
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      if (resizeTimer) window.clearTimeout(resizeTimer);
      terminals.delete(session.id);
      term.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  useEffect(() => {
    if (active) {
      requestAnimationFrame(() => {
        const r = terminals.get(session.id);
        if (r) {
          try { r.fit.fit(); } catch { /* ignore */ }
          r.term.focus();
        }
      });
    }
  }, [active, session.id]);

  return (
    <div
      ref={ref}
      className="term-host"
      style={{ display: active ? "block" : "none" }}
    />
  );
}

export default function TerminalArea() {
  const { sessions, activeId, closeSession, connect } = useStore();
  const active = sessions.find((s) => s.id === activeId) ?? null;

  return (
    <div className="terminal-card">
      {active && !active.connected && (
        <div className="term-banner">
          <span>连接已断开</span>
          <button className="btn-mini" onClick={() => connect(active.hostId)}>重新连接</button>
          <button className="btn-mini" onClick={() => closeSession(active.id)}>关闭标签</button>
        </div>
      )}

      <div className="term-body">
        {sessions.map((s) => (
          <TerminalView key={s.id} session={s} active={s.id === activeId} />
        ))}
      </div>
    </div>
  );
}