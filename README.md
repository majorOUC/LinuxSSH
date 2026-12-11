# LinuxSSH

一款 macOS 设计风格的 SSH 远程服务器管理工具（Windows 优先），对标 FinalShell 的核心能力：
**上终端 + 下文件** 的经典分屏布局，配合磨砂侧栏、深色沉浸终端与克制的苹果风视觉。

## 技术栈

- **外壳**：Tauri 2（Rust）+ WebView2，无边框自绘标题栏，Acrylic/Tabbed 磨砂材质
- **前端**：React 18 + TypeScript + Vite + Zustand，终端渲染 xterm.js
- **SSH 核心**：Rust `ssh2`（libssh2，Windows 下走 WinCNG，无需 OpenSSL）
  - 每连接一个工作线程：PTY 终端流式输出（base64 事件推送）+ SFTP 命令队列
  - 文件传输分块执行，块间隙泵终端输出，保证传输时终端不卡
- **凭据安全**：密码存 Windows 凭据管理器（`keyring`），主机密钥 TOFU 校验（变更拒连）

## 安装

从 [Releases](../../releases) 下载：

- `LinuxSSH_x.x.x_x64-setup.exe`：安装包（开始菜单快捷方式 + 卸载项）
- `linuxssh.exe`：绿色单文件版，双击即用

要求 Windows 10/11 x64；WebView2 运行时 Win11 自带、Win10 通常随 Edge 已安装，缺失时安装包会联网补装。
未签名二进制可能触发 SmartScreen 提示（更多信息 → 仍要运行）。

## 功能（v0.1）

- 主机分组管理、搜索、密码/私钥认证、记住密码
- **新建连接时自动读取 `~/.ssh/config`**：单条填表 / 一键全部导入（支持 Include、~ 展开）
- 初始页居中展示默认分组主机 + 新建连接；连接后设备切换收进顶栏下拉
- 终端（xterm-256color、常亮光标、断线提示与重连）
- SFTP：目录浏览/面包屑、上传（按钮/拖拽）、下载、新建文件夹、删除；
  完整列：名称/大小/类型/修改时间/权限(rwx)/用户(组)；文件图标按类型着色
- **传输记录面板**：顶栏右上按钮 + 进行中徽标，进度/已完成/失败留痕，可清除
- **服务器监控**（免 agent）：左侧栏监控/系统信息双页签 + 进程列表（CPU 热力着色），
  CPU 大数字与曲线、内存/交换/磁盘语义配色占用条（含已用/总量）、网络速率双曲线、负载；
  侧栏宽度可拖拽；另有完整监控页（大曲线 + 进程表）；2 秒采样；
  复用 SSH 连接跑持久采集循环（/proc + df + ps + uname），状态栏常驻迷你 CPU
- 状态栏：连接延迟、传输进度
- 右侧两段布局：终端 / 文件管理，分隔线可拖拽
- 视觉：暖纸白底 + 语义多色仪表盘、三级字阶、发丝线分隔、指数缓动、reduced-motion 与键盘焦点环

规划中：命令片段、端口转发、跳板机（ProxyJump）、⌘K 命令面板、macOS 适配。

## 开发

```powershell
npm install          # 前端依赖
npm run tauri dev    # 开发模式（需要 Rust MSVC 工具链 + VS Build Tools C++ 工作负载）
npm run tauri build  # 打包 NSIS 安装包
```

## 目录结构

```
src/                  React 前端
  components/         TitleBar / Sidebar / TerminalArea / FilePanel / StatusBar / ConnectDialog
  store.ts            Zustand 状态
  api.ts              Tauri invoke 封装
src-tauri/
  src/main.rs         Tauri 命令层（主机 CRUD、连接、终端、SFTP、监控）
  src/ssh.rs          SSH 工作线程（PTY + SFTP + 分块传输 + 监控通道）
  src/monitor.rs      /proc 采集脚本与解析（CPU 差值、网速、内存、磁盘、进程）
  src/sshconfig.rs    ~/.ssh/config 解析（Host/Include/通配符）
  src/hosts.rs        主机持久化 + 凭据管理器 + TOFU
```

## 数据存储

- 主机列表：`%APPDATA%\LinuxSSH\hosts.json`
- 主机密钥指纹：`%APPDATA%\LinuxSSH\known_hosts.json`
- 密码：Windows 凭据管理器（服务名 `LinuxSSH`）
- 界面偏好与 WebView2 缓存：`%LOCALAPPDATA%\com.linuxssh.app\`

## 许可

[MIT](LICENSE)