import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useStore } from "../store";
import { getThemePref, setThemePref, type ThemePref } from "../theme";
import { cmpVer } from "../util";
import type { Host } from "../types";

const REPO = "majorOUC/LinuxSSH";
const OPTS: { v: ThemePref; label: string }[] = [
  { v: "system", label: "跟随系统" },
  { v: "light", label: "明亮" },
  { v: "dark", label: "黑暗" },
];

interface UpdState {
  kind: "idle" | "checking" | "latest" | "newer" | "found" | "error";
  tag?: string;
  url?: string;
  setup?: string;
  msg?: string;
}

export default function Settings({ onClose }: { onClose: () => void }) {
  const { hosts, saveHost, deleteHost, showToast } = useStore();
  const [pref, setPref] = useState<ThemePref>(getThemePref());
  const [ver, setVer] = useState("");
  const [upd, setUpd] = useState<UpdState>({ kind: "idle" });
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [delId, setDelId] = useState<string | null>(null);

  useEffect(() => {
    getVersion().then(setVer).catch(() => setVer(""));
  }, []);

  const check = async () => {
    setUpd({ kind: "checking" });
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      const tag = String(j.tag_name || "").replace(/^v/, "");
      const setup = (j.assets || []).find((a: { name: string }) => /setup\.exe$/i.test(a.name))
        ?.browser_download_url as string | undefined;
      if (!ver) setUpd({ kind: "latest", tag });
      else if (cmpVer(tag, ver) > 0) setUpd({ kind: "found", tag, url: j.html_url, setup });
      else if (cmpVer(tag, ver) < 0) setUpd({ kind: "newer", tag });
      else setUpd({ kind: "latest", tag });
    } catch (e) {
      setUpd({ kind: "error", msg: String(e) });
    }
  };

  const commitRename = async (h: Host) => {
    const name = editName.trim();
    setEditId(null);
    if (!name || name === h.name) return;
    try {
      await saveHost({ ...h, name });
      showToast(`已改名为「${name}」`);
    } catch (e) {
      showToast(String(e));
    }
  };

  const commitDelete = async (h: Host) => {
    setDelId(null);
    try {
      await deleteHost(h.id);
      showToast(`已删除「${h.name}」`);
    } catch (e) {
      showToast(String(e));
    }
  };

  return (
    <div
      className="modal-mask"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal settings-modal">
        <div className="modal-title">设置</div>

        <div className="set-section">外观</div>
        <div className="seg">
          {OPTS.map((o) => (
            <button
              key={o.v}
              className={pref === o.v ? "seg-on" : ""}
              onClick={() => {
                setPref(o.v);
                setThemePref(o.v);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="set-hint">“跟随系统”会随 Windows 的深浅色模式自动切换；选择立即生效并保存在本机。</div>

        <div className="set-section">连接管理</div>
        <div className="set-hosts">
          {hosts.length === 0 && <div className="set-empty">还没有连接，可在首页“新建连接”添加</div>}
          {hosts.map((h) => (
            <div className="set-host-row" key={h.id}>
              {delId === h.id ? (
                <>
                  <span className="set-del-tip">删除「{h.name}」？凭据一并清除</span>
                  <button className="btn-mini danger" onClick={() => commitDelete(h)}>删除</button>
                  <button className="btn-mini" onClick={() => setDelId(null)}>取消</button>
                </>
              ) : editId === h.id ? (
                <>
                  <input
                    className="set-rename-input"
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename(h);
                      if (e.key === "Escape") setEditId(null);
                    }}
                  />
                  <button className="btn-mini primary" onClick={() => commitRename(h)}>保存</button>
                  <button className="btn-mini" onClick={() => setEditId(null)}>取消</button>
                </>
              ) : (
                <>
                  <div className="set-host-info">
                    <span className="set-host-name">{h.name}</span>
                    <span className="set-host-addr">{h.username}@{h.host}:{h.port}</span>
                  </div>
                  <button
                    className="icon-btn"
                    title="改名"
                    onClick={() => {
                      setEditId(h.id);
                      setEditName(h.name);
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                      <path d="M11.3 2.3l2.4 2.4L5.4 13H3v-2.4z" />
                      <path d="M9.8 3.8l2.4 2.4" />
                    </svg>
                  </button>
                  <button className="icon-btn danger" title="删除连接" onClick={() => setDelId(h.id)}>
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                      <path d="M2.8 4.2h10.4" />
                      <path d="M6.2 4.2V2.6h3.6v1.6" />
                      <path d="M4.4 4.2l.5 9.2h6.2l.5-9.2" />
                      <path d="M6.6 6.6v4.4M9.4 6.6v4.4" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
        <div className="set-hint">改名只影响显示名称与标签标题；删除会清除该连接与已存凭据，并断开它的在线会话。</div>

        <div className="set-section">更新</div>
        <div className="set-upd">
          <span className="set-ver">当前版本 v{ver || "…"}</span>
          <button className="btn-mini" disabled={upd.kind === "checking"} onClick={check}>
            {upd.kind === "checking" ? "检查中…" : "检查更新"}
          </button>
        </div>
        {upd.kind === "latest" && <div className="set-upd-msg ok">已是最新版本（v{upd.tag}）</div>}
        {upd.kind === "newer" && (
          <div className="set-upd-msg newer">当前 v{ver} 比线上公开版 v{upd.tag} 更新，属未发布的测试版，无需升级</div>
        )}
        {upd.kind === "found" && (
          <div className="set-upd-msg found">
            <span>发现新版本 v{upd.tag}</span>
            <div className="set-upd-btns">
              {upd.setup && (
                <button className="btn-mini primary" onClick={() => openUrl(upd.setup!)}>下载安装包</button>
              )}
              <button className="btn-mini" onClick={() => openUrl(upd.url!)}>Release 页面</button>
            </div>
          </div>
        )}
        {upd.kind === "error" && <div className="set-upd-msg err">检查失败：{upd.msg}</div>}
        <div className="set-hint">更新源为 GitHub Releases；下载新版安装包运行即可覆盖升级，连接与凭据不受影响。</div>

        <div className="modal-btns">
          <button className="btn-primary" onClick={onClose}>完成</button>
        </div>
      </div>
    </div>
  );
}