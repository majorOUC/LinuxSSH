import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useStore } from "../store";
import * as api from "../api";
import { fmtSize } from "../util";
import logo from "../assets/logo.png";

const win = getCurrentWindow();
const TX_W = 320;

export default function TitleBar({ onOpenConfig }: { onOpenConfig: () => void }) {
  const { sessions, activeId, setActive, closeSession, openDialog, hosts, connect, transfers, clearTransfers } = useStore();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [txOpen, setTxOpen] = useState(false);
  const [txPos, setTxPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const txBtnRef = useRef<HTMLDivElement>(null);
  const txPanelRef = useRef<HTMLDivElement>(null);
  const active = sessions.find((s) => s.id === activeId) ?? null;
  const offlineHosts = hosts.filter(
    (h) => !sessions.some((s) => s.hostId === h.id && s.connected)
  );
  const txActive = transfers.filter((t) => !t.done).length;
  const txDone = transfers.some((t) => t.done);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      setPos({
        top: r.bottom + 5,
        left: Math.max(8, Math.min(r.left, window.innerWidth - 340)),
      });
    }
    setTxOpen(false);
    setOpen(true);
  };

  const toggleTx = () => {
    if (txOpen) {
      setTxOpen(false);
      return;
    }
    const r = txBtnRef.current?.getBoundingClientRect();
    if (r) {
      setTxPos({
        top: r.bottom + 5,
        left: Math.max(8, r.right - TX_W),
      });
    }
    setOpen(false);
    setTxOpen(true);
  };

  useEffect(() => {
    if (!open && !txOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        btnRef.current?.contains(t) ||
        menuRef.current?.contains(t) ||
        txBtnRef.current?.contains(t) ||
        txPanelRef.current?.contains(t)
      )
        return;
      setOpen(false);
      setTxOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setTxOpen(false);
      }
    };
    const onResize = () => {
      setOpen(false);
      setTxOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, txOpen]);

  return (
    <div className="titlebar" data-tauri-drag-region>
      <div className="tb-brand" data-tauri-drag-region>
        <img className="app-logo-img" src={logo} alt="" />
        <span className="app-name">LinuxSSH</span>
      </div>

      <div className="tb-switch" ref={btnRef}>
        <button
          className="tb-switch-btn"
          disabled={sessions.length === 0}
          title="切换设备"
          onClick={toggle}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
            <rect x="2" y="2.5" width="12" height="5" rx="1.5" />
            <rect x="2" y="8.5" width="12" height="5" rx="1.5" />
            <path d="M4.5 5h.1M4.5 11h.1" />
          </svg>
          <span className="tb-switch-title">{active ? active.title : "未连接"}</span>
          {active && <span className={`dot ${active.connected ? "on" : ""}`} />}
          <svg width="9" height="9" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>
      </div>

      {open &&
        createPortal(
          <div className="tb-menu" ref={menuRef} style={{ top: pos.top, left: pos.left }}>
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`tb-menu-item ${s.id === activeId ? "active" : ""}`}
                onClick={() => {
                  setActive(s.id);
                  setOpen(false);
                }}
              >
                <span className={`dot ${s.connected ? "on" : ""}`} />
                <span className="tb-menu-name" title={s.title}>{s.title}</span>
                <button
                  className="icon-btn tb-menu-close"
                  title="关闭会话"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeSession(s.id);
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            {offlineHosts.length > 0 && <div className="tb-menu-sep" />}
            {offlineHosts.map((h) => (
              <div
                key={h.id}
                className="tb-menu-item"
                title={`${h.username}@${h.host}:${h.port}`}
                onClick={() => {
                  connect(h.id);
                  setOpen(false);
                }}
              >
                <span className="dot" />
                <span className="tb-menu-name">{h.name}</span>
                <span className="tb-menu-addr">{h.host}</span>
              </div>
            ))}
            {active && (
              <div
                className="tb-menu-item tb-menu-add"
                onClick={() => {
                  connect(active.hostId, undefined, false);
                  setOpen(false);
                }}
              >
                <span className="plus">+</span> 新建终端（{active.title}）
              </div>
            )}
            <div className="tb-menu-sep" />
            <div
              className="tb-menu-item tb-menu-add"
              onClick={() => {
                openDialog({ mode: "new", host: null });
                setOpen(false);
              }}
            >
              <span className="plus">+</span> 新建连接
            </div>
          </div>,
          document.body
        )}

      <div className="tb-fill" data-tauri-drag-region />

      <div className="tb-switch">
        <button
          className="tb-switch-btn"
          title="新建终端：对当前主机再开一条独立会话"
          disabled={!active}
          onClick={() => active && connect(active.hostId, undefined, false)}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
            <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
            <path d="M4 6l2 2-2 2M8.5 10h3" />
          </svg>
        </button>
      </div>

      <div className="tb-switch">
        <button className="tb-switch-btn" title="编辑本机 SSH Config" onClick={onOpenConfig}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M4 1.5h5.5L12.5 4.5v10h-8.5z" />
            <path d="M9.5 1.5v3h3" />
            <path d="M6.2 8l-1.6 1.5L6.2 11M9.8 8l1.6 1.5L9.8 11" />
          </svg>
        </button>
      </div>

      <div className="tb-switch" ref={txBtnRef}>
        <button className="tb-switch-btn tb-tx-btn" title="传输记录" onClick={toggleTx}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M5 13V3M2 6l3-3 3 3" />
            <path d="M11 3v10M8 10l3 3 3-3" />
          </svg>
          {txActive > 0 && <span className="tb-badge">{txActive}</span>}
        </button>
      </div>

      {txOpen &&
        createPortal(
          <div className="tx-menu" ref={txPanelRef} style={{ top: txPos.top, left: txPos.left, width: TX_W }}>
            <div className="tx-head">
              <span>传输记录</span>
              {txDone && (
                <button className="btn-mini" onClick={clearTransfers}>清除已完成</button>
              )}
            </div>
            <div className="tx-list">
              {transfers.length === 0 && <div className="tx-empty">暂无传输任务</div>}
              {[...transfers].reverse().map((t) => {
                const pct = t.total ? Math.min(100, (t.transferred / t.total) * 100) : 0;
                return (
                  <div className="tx-item" key={t.taskId}>
                    <span className={`tx-kind ${t.kind}`}>
                      {t.kind === "upload" ? "↑" : "↓"}
                    </span>
                    <div className="tx-body">
                      <div className="tx-name" title={t.name}>{t.name}</div>
                      {!t.done && (
                        <div className="tx-bar">
                          <div className="tx-bar-fill" style={{ width: t.total ? `${pct}%` : "30%" }} />
                        </div>
                      )}
                      <div className="tx-meta">
                        <span>
                          {fmtSize(t.transferred)}{t.total ? ` / ${fmtSize(t.total)}` : ""}
                        </span>
                        {t.done ? (
                          t.error ? (
                            t.error.includes("取消") ? (
                              <span className="tx-cancelled">已取消</span>
                            ) : (
                              <span className="tx-err" title={t.error}>失败</span>
                            )
                          ) : (
                            <span className="tx-ok">已完成</span>
                          )
                        ) : (
                          <span className="tx-pct">
                            {t.speed > 0 && <span className="tx-speed">{fmtSize(t.speed)}/s · </span>}
                            {t.total ? `${pct.toFixed(0)}%` : "进行中"}
                          </span>
                        )}
                      </div>
                    </div>
                    {!t.done && (
                      <button
                        className="icon-btn tx-cancel"
                        title="取消传输"
                        onClick={() => api.transferCancel(t.taskId).catch(() => {})}
                      >
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 3l10 10M13 3L3 13" /></svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      <div className="tb-controls">
        <button className="tb-btn" title="最小化" onClick={() => win.minimize()}>
          <svg width="10" height="10" viewBox="0 0 10 10"><line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
        <button className="tb-btn" title="最大化" onClick={() => win.toggleMaximize()}>
          <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1.5" y="1.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
        <button className="tb-btn tb-close" title="关闭" onClick={() => win.close()}>
          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.5 1.5 L8.5 8.5 M8.5 1.5 L1.5 8.5" stroke="currentColor" strokeWidth="1.2" /></svg>
        </button>
      </div>
    </div>
  );
}