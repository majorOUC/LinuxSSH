import { useState } from "react";
import { getThemePref, setThemePref, type ThemePref } from "../theme";

const OPTS: { v: ThemePref; label: string }[] = [
  { v: "system", label: "跟随系统" },
  { v: "light", label: "明亮" },
  { v: "dark", label: "黑暗" },
];

export default function Settings({ onClose }: { onClose: () => void }) {
  const [pref, setPref] = useState<ThemePref>(getThemePref());
  return (
    <div
      className="modal-mask"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal settings-modal">
        <div className="modal-title">设置</div>
        <div className="modal-sub">外观</div>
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
        <div className="set-hint">
          “跟随系统”会随 Windows 的深浅色模式自动切换；选择立即生效并保存在本机。
        </div>
        <div className="modal-btns">
          <button className="btn-primary" onClick={onClose}>完成</button>
        </div>
      </div>
    </div>
  );
}