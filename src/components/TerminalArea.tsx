import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { useStore } from "../store";
import { sessionTitle, terminals } from "../util";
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

function copySelection(term: Terminal) {
  const sel = term.getSelection();
  if (!sel) return;
  navigator.clipboard
    .writeText(sel)
    .catch(() => useStore.getState().showToast("复制失败：无法写入系统剪贴板"));
}

function pasteClipboard(term: Terminal) {
  navigator.clipboard
    .readText()
    .then((t) => {
      if (t) term.paste(t);
    })
    .catch(() => useStore.getState().showToast("粘贴失败：无法读取系统剪贴板"));
}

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

    // 复制/粘贴键位（Windows Terminal 约定）：
    // Ctrl+Shift+C/V 强制复制/粘贴；Ctrl+C 有选区时复制、无选区发 SIGINT；
    // Ctrl+V / Shift+Insert 粘贴；Ctrl+Insert 复制
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== "keydown") return true;
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey && !e.altKey;
      // preventDefault 阻断浏览器原生 paste/copy 事件，避免与 term.paste 叠加造成双份粘贴
      const handle = (fn: () => void) => {
        e.preventDefault();
        fn();
        return false;
      };
      if (ctrl && e.shiftKey && key === "c") return handle(() => copySelection(term));
      if (ctrl && e.shiftKey && key === "v") return handle(() => pasteClipboard(term));
      if (ctrl && !e.shiftKey && key === "c") {
        if (term.hasSelection()) return handle(() => copySelection(term));
        return true;
      }
      if (ctrl && !e.shiftKey && key === "v") return handle(() => pasteClipboard(term));
      if (e.shiftKey && e.key === "Insert") return handle(() => pasteClipboard(term));
      if (ctrl && e.key === "Insert") return handle(() => copySelection(term));
      return true;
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
      onContextMenu={(e) => {
        e.preventDefault();
        const r = terminals.get(session.id);
        if (r) pasteClipboard(r.term);
      }}
    />
  );
}

export default function TerminalArea() {
  const { sessions, activeId, closeSession, connect, setActive, hosts, openDialog } = useStore();
  const active = sessions.find((s) => s.id === activeId) ?? null;
  const [addOpen, setAddOpen] = useState(false);
  const [addPos, setAddPos] = useState({ top: 0, left: 0 });
  const addRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);

  const toggleAdd = () => {
    if (addOpen) {
      setAddOpen(false);
      return;
    }
    const r = addRef.current?.getBoundingClientRect();
    if (r) {
      setAddPos({
        top: r.bottom + 5,
        left: Math.max(8, Math.min(r.left, window.innerWidth - 280)),
      });
    }
    setAddOpen(true);
  };

  useEffect(() => {
    if (!addOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (addRef.current?.contains(t) || addMenuRef.current?.contains(t)) return;
      setAddOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddOpen(false);
    };
    const onResize = () => setAddOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [addOpen]);

  return (
    <div className="terminal-card">
      <div className="term-tabs">
        {sessions.map((s) => (
          <div
            key={s.id}
            className={`term-tab ${s.id === activeId ? "active" : ""}`}
            title={sessionTitle(sessions, s)}
            onClick={() => setActive(s.id)}
          >
            <span className={`dot ${s.connected ? "on" : ""}`} />
            <span className="term-tab-name">{sessionTitle(sessions, s)}</span>
            <button
              className="term-tab-close"
              title="关闭终端"
              onClick={(e) => {
                e.stopPropagation();
                closeSession(s.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
        <div className="term-tab-add-wrap" ref={addRef}>
          <button className="term-tab-add" title="新建终端" onClick={toggleAdd}>
            +
          </button>
        </div>
      </div>

      {addOpen &&
        createPortal(
          <div className="tb-menu" ref={addMenuRef} style={{ top: addPos.top, left: addPos.left, width: 260 }}>
            {active && (
              <div
                className="tb-menu-item tb-menu-add"
                onClick={() => {
                  connect(active.hostId, undefined, false);
                  setAddOpen(false);
                }}
              >
                <span className="plus">+</span> 当前主机新终端（{active.title}）
              </div>
            )}
            {hosts.length > 0 && <div className="tb-menu-sep" />}
            {hosts.map((h) => (
              <div
                key={h.id}
                className="tb-menu-item"
                title={`${h.username}@${h.host}:${h.port}`}
                onClick={() => {
                  connect(h.id);
                  setAddOpen(false);
                }}
              >
                <span className={`dot ${sessions.some((s) => s.hostId === h.id && s.connected) ? "on" : ""}`} />
                <span className="tb-menu-name">{h.name}</span>
                <span className="tb-menu-addr">{h.host}</span>
              </div>
            ))}
            <div className="tb-menu-sep" />
            <div
              className="tb-menu-item tb-menu-add"
              onClick={() => {
                openDialog({ mode: "new", host: null });
                setAddOpen(false);
              }}
            >
              <span className="plus">+</span> 新建连接…
            </div>
          </div>,
          document.body
        )}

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