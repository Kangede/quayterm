# QuayTerm · 泊岸

一个 SSH + SFTP 桌面客户端。Quay 是码头：多个远程会话可以在自己的面板中停靠、切换。界面按需求中的 Termius / TermX 布局组织，采用 electerm 同类核心技术。

当前版本为 **0.2.7**，安装包见 [v0.2.7 Release](https://github.com/Kangede/quayterm/releases/tag/v0.2.7)，变更见 [CHANGELOG.md](CHANGELOG.md)。本版增加 SFTP 加载遮罩、可拖动的双栏与列宽、双向排序、连接时确认替换变更的指纹，并按最近连接时间排列主机。GitHub 三平台构建与验证见 [Actions](https://github.com/Kangede/quayterm/actions/workflows/desktop.yml)。让另一台机器上的 agent 接手未完成测试，请从 [AGENTS.md](AGENTS.md) 和 [测试交接指南](docs/agent-testing.md) 开始。

## 启动

从 GitHub Release 下载对应系统的程序包与 `SHA256SUMS`，核对哈希后运行。关闭旧版窗口后再打开新版，现有主机配置会沿用：

| 平台                | 发布文件                                                   | 启动方式                         |
| ------------------- | ---------------------------------------------------------- | -------------------------------- |
| Linux x64           | `QuayTerm-0.2.7.AppImage`、`quayterm-0.2.7.tar.gz`         | AppImage 或解压后运行 `quayterm` |
| Windows x64         | `QuayTerm.Setup.0.2.7.exe`、`QuayTerm.0.2.7.exe`           | 分别为安装器和便携程序           |
| macOS Intel         | `QuayTerm-0.2.7.dmg`、`QuayTerm-0.2.7-mac.zip`             | 安装/解压 `QuayTerm.app`         |
| macOS Apple Silicon | `QuayTerm-0.2.7-arm64.dmg`、`QuayTerm-0.2.7-arm64-mac.zip` | 安装/解压 `QuayTerm.app`         |

Linux AppImage 需要系统的 FUSE 支持。也可以使用 tar.gz 包，或运行 AppImage 的 `--appimage-extract-and-run` 模式。当前 Windows 包未做发行签名，macOS 包未做发行签名/公证，首次启动可能出现系统提示。各版本源码 CI 与发行包实测范围分别记录，发行包完整原生验收仍有未完成项，具体范围见 [测试状态](TESTING.md) 和 [完成标准](docs/test-acceptance.md)。构建脚本默认输出到 `release/`；该目录及早期本地包不包含在 Git 仓库中。

从源代码运行需要 Node.js 22.12+：

```sh
npm ci
npm start
```

开发模式：

```sh
npm run dev
```

## 使用

- **远程主机**：添加名称、地址、端口、用户名、密码、分组、标记、颜色和备注。双击连接；悬停显示编辑按钮，右侧编辑并保存。右上角可以切换表格 / 列表、筛选标记和排序。搜索框支持 `user@host:port`、`ssh user@host -p port` 和带方括号的 IPv6 地址。
- **主机顺序**：主机列表默认按最近成功连接时间排序，后连接的主机排在前面；SFTP 两侧的主机选择器和新连接入口同样按此顺序显示。连接失败不改变顺序，重启后保留记录。主机列表仍可在排序菜单中选择名称或创建时间排序，选择“最近连接优先”可恢复默认方式。
- **已知主机**：显示已信任的 SSH 服务端指纹，点击查看 SHA-256 指纹和算法。支持导入 OpenSSH `known_hosts`（含哈希主机名），以及移除记录。服务端指纹变化时，连接窗口直接展示新旧指纹；核实后点击“替换指纹并连接”即可继续，不必手动删除记录。取消连接保留原指纹。未确认前不会发送密码；记录在确认期间发生变化时需重新连接核对。
- **终端**：每个会话拥有独立 SSH 连接和 PTY。默认显示左侧 SFTP 文件树（文件侧栏），单击箭头展开目录、双击进入目录或编辑文本。侧栏跟随当前聚焦的会话，按会话记住当前目录、展开状态、导航历史、筛选和滚动位置；切换标签、移动会话及隐藏后再显示侧栏均会恢复。状态保留到该会话关闭，也可调整侧栏宽度。
- **布局**：将会话标签拖到面板左、右、上、下边缘，可按预览直接分屏；拖到面板中间或标签栏可合并会话，拖到某个标签前可排序。支持继续拆分任意已有面板，分隔线可拖动调整尺寸。原有单一、双列、三列、双行、三行、2×2、右侧双行、底部双列布局菜单仍保留，缩减布局会合并标签。切换布局、拖动和调整尺寸不会重建 SSH 会话。
- **空面板**：最后一个会话关闭或移走后，该面板会自动收起，邻近面板填补空间。手动选择布局产生的空面板会保留，便于连接或拖入会话；一旦使用过，再清空时也会收起。关闭所有会话后保留一个起始面板。
- **SFTP**：左侧默认本地，右侧选择主机；点击任一侧左上角的名称可重新选择本地或主机。输入路径跳转，默认显示隐藏文件，支持手动隐藏、过滤及 Windows 磁盘选择。进入目录、跳转路径或刷新时，当前列表显示转圈提示并略微变暗，另一侧仍可操作。文件侧栏和本地列表使用相同默认值，已有明确偏好仍保留。
- **SFTP 尺寸与排序**：拖动两侧中间分隔线可调整面板比例，双击恢复等宽；切换页面不丢失比例、目录或连接。名称、修改日期、大小、类型的列边界均可拖动，列超出面板时可横向滚动。双击任一列边界恢复默认列宽。点击列标题切换排序列，再次点击切换升序 / 降序，箭头表示当前方向，文件夹始终优先。分隔线和列边界也支持聚焦后用左右方向键调整，Enter 恢复默认尺寸。
- **文件**：拖放文件或文件夹到另一侧开始传输，也可把系统文件管理器中的本地文件拖入。传输前确认目标，可选择允许覆盖。支持本地到远端、远端到本地及远端到远端的流式传输。双栏连接相同地址、端口和用户名时，也会阻止复制到自身或子目录。支持递归目录、进度、取消、新建文件 / 文件夹、重命名、确认删除和文本编辑。编辑保存时检查版本，检测到外部修改会保留原文件并提示重新打开。

## 右键菜单与终端风格

本地文件列表、双栏 SFTP 和终端文件侧栏均支持右键菜单。右键未选中的项目会选择该项目；右键已有多选中的项目会保留多选。可打开文件夹、编辑文本、复制文件、复制名称 / 路径、粘贴、重命名、删除、查看属性。在文件夹或列表空白处可新建文件 / 文件夹、刷新和切换隐藏文件。右键文件夹时，新建和粘贴会作用于该文件夹内部。新建文件、文件夹和重命名的名称输入框支持 Enter 确认；中文输入法正在组词时不会提前提交，操作进行中不会重复提交。

文件侧栏中可先单击一个文件，再按住 Shift 单击另一个文件，按实际显示顺序连续选取，包括已展开的多层目录。继续按 Shift 调整范围时保留最初单击的位置；切换会话或隐藏后恢复侧栏也会保留该位置。折叠、过滤或隐藏后不可见的条目会退出选区；原起点不可见时，下一次 Shift 单击从新点击的文件开始。Ctrl/⌘ 单击仍可逐项增减选择，全选仍作用于当前目录的顶层条目。

远端菜单另有下载到本地、上传文件 / 文件夹；双栏另一侧已连接时可直接“传输到另一侧”。复制 / 粘贴使用客户端内的文件剪贴板，跨面板传输仍会确认目标和覆盖选项。删除需要确认。文件列表获得焦点时支持 Ctrl/⌘ C、Ctrl/⌘ V；Shift+F10 可打开所聚焦项目的菜单。

单个文件的右键菜单新增 **用本地程序打开**：远端文件完整下载到本机独立临时目录后交给系统默认程序，本地文件直接打开原文件。双击二进制、PDF 或非 UTF-8 文件也会使用这一方式；普通 UTF-8 文本继续在内置编辑器打开，显式“编辑文件”仍使用内置编辑器。大文本仍受内置编辑器 2 MiB 限制，可通过右键外部打开。没有可用默认程序时会显示错误。

远端文件使用的是临时副本，**外部修改不会自动上传**，需要保留修改时请另存并自行上传。重复打开生成不同副本；成功打开的临时文件在退出客户端后仍保留，供外部程序继续使用，由系统或用户清理。下载失败或打开失败会清理该次副本。

上传、拖放和复制粘贴在传输前均显示确认框，**“允许覆盖目标中的同名文件”默认不勾选，且每次重置**。未勾选时如发现同名文件，传输会停止并提示，原文件保留；只有明确勾选才允许覆盖。这一保护在 v0.2.2 中已存在，本轮增加了说明和界面回归验证。

终端右上角的 **风格** 可切换六套配色：泊岸深色、Nord 极地、Dracula 夜紫、Solarized 深海、纸白浅色、经典绿屏。已连接的终端会立即变化，不重建连接；新终端继承当前选择，重启后保留偏好。

同一菜单可开关 **自动高亮输出**。默认突出显示错误 / 异常（含 ValueError、Traceback 等）、警告、成功信息、日志级别、IPv4 地址和 HTTP(S) URL。自动高亮只作用于尚未设置颜色的字符；脚本的 ANSI 前景 / 背景色和反色会保留。它使用终端显示层的标记，不改写原始数据，也不往输出中插入额外转义码。进入 tmux、screen 等程序的备用屏幕后自动暂停高亮，仍正常显示程序自身的颜色。

## 选中文本自动复制

终端右上角的复制图标（“终端操作”菜单）提供 **选中文本后自动复制** 开关，默认关闭。开启后，完成鼠标拖选、双击选词或全选时，会将纯文本复制到系统剪贴板；取消选择不会清空剪贴板，重复选择同一区域也会重新复制。设置对现有和新终端生效，并在重启后保留。关闭自动复制后仍可使用原有复制按钮或快捷键。

tmux 开启 `set -g mouse on` 后，直接拖选也可自动复制：客户端接收 tmux 在选取结束时发送的 OSC 52 文本，保留普通点击、滚轮等鼠标操作。tmux 需允许发送剪贴板内容（默认 `set -s set-clipboard external`；若自行关闭，可恢复此项）。无论 tmux 的剪贴板设置如何，按住 **Shift** 拖选都可使用本地选择与自动复制；macOS 也支持 **Option**。

## 脚本颜色与进度刷新

终端支持 ANSI 16 色、256 色、RGB 真彩色，以及加粗、下划线等属性。例如：

```sh
printf '\033[31m红色文字\033[0m\n'
printf '\033[38;2;80;200;120mRGB 真彩色\033[0m\n'
```

进度条是否换行由程序输出决定：`\r` 回到当前行开头，`\033[2K` 清除整行，`\n` 换行。下面的示例会在同一行更新进度：

```sh
for p in 10 50 100; do
  printf '\r\033[2K进度 %s%%' "$p"
  sleep 0.3
done
printf '\n'
```

客户端不会把正常换行的输出强行合并成进度条。Python 等程序在缓冲输出时也要及时 flush。相关行为遵循 [xterm.js 支持的终端控制序列](https://xtermjs.org/docs/api/vtfeatures/)，并有真实 SSH 通道及终端解析器回归测试。

## 快捷键

| 操作                  | 快捷键                                    |
| --------------------- | ----------------------------------------- |
| 新连接                | Ctrl / ⌘ Shift T                          |
| 连接选择器            | Ctrl / ⌘ Shift K；非终端页也可 Ctrl / ⌘ K |
| 复制 / 粘贴终端内容   | Ctrl Shift C / V；macOS ⌘ C / V           |
| 查找终端内容          | Ctrl Shift F；macOS ⌘ F                   |
| 关闭当前会话          | Ctrl / ⌘ Shift W，确认后断开              |
| 当前面板内切换会话    | Ctrl Tab / Ctrl Shift Tab                 |
| 当前面板第 1–9 个会话 | Alt 1…9                                   |
| 文件侧栏开关          | Ctrl / ⌘ Shift B                          |
| 保存正在编辑的文件    | Ctrl / ⌘ S                                |
| 文件重命名 / 删除     | F2 / Delete                               |
| 文件多选              | Ctrl / ⌘ 单击、Shift 单击、Ctrl / ⌘ A     |

Ctrl+A、Ctrl+B、Ctrl+C、Ctrl+D、Ctrl+Z、Tab、方向键和普通 Ctrl+K 保留给远端 shell、screen、tmux 等程序。终端使用 `xterm-256color`，支持 Unicode、ANSI/真彩色、备用屏幕、PTY 尺寸同步和 bracketed paste。多行粘贴会先显示内容供确认。

## 本地数据

数据保存到 Electron 的用户数据目录下的 `quayterm.json`（通常为 Linux 的 `~/.config/QuayTerm/`、Windows 的 `%APPDATA%/QuayTerm/`、macOS 的 `~/Library/Application Support/QuayTerm/`）。主机、已知指纹和界面偏好保存在此设备。

密码通过 Electron `safeStorage` 调用系统安全存储：Windows DPAPI、macOS Keychain、Linux Secret Service / Keyring。如果安全存储不可用或退化为 `basic_text`，密码仅保留在进程内存中。界面会提示这一状态；不会回退到明文保存密码。编辑已保存主机时，密码会以掩码填入，点击“小眼睛”可以查看；关闭或切换编辑对象后恢复隐藏。修改或清空密码后保存会更新凭证，仅修改名称等信息则保持原密码及存储方式。读取失败会显示提示，未修改密码直接保存不会清除原凭证。

测试凭证位于项目之外的私有测试文件中，不包含在源码提交或程序包中。程序不会上传主机配置或进行云同步。

## 技术与目录

核心组合：Electron 44、React 19、Ant Design 6、Vite 8、xterm.js 6，以及与 electerm 相同的 `@electerm/ssh2` 1.22.1。使用上游稳定版 xterm.js；SSH、SFTP 和 PTY 协议交给成熟库处理。

- `electron/`：SSH 连接、指纹校验、SFTP / 本地文件、传输、密码存储、窗口和 IPC。
- `src/components/`：主机管理、终端工作区和文件界面。
- `src/lib/workspace.ts`：独立面板、标签移动和布局状态。
- `src/lib/terminals.ts`：持久化终端实例、按键、搜索、流量确认和尺寸同步。
- `shared/terminal-themes.json`：客户端与配置存储共用的六套配色。
- `src/lib/output-highlights.ts`：不改写数据的显示层高亮。
- `tests/`：网络集成、文件安全、桌面交互与真实 PTY 测试。
- `scripts/test-lan.cjs`：只读的局域网连接测试。
- `.github/workflows/desktop.yml`：Linux / Windows / macOS 原生构建与验证流程。

渲染进程启用 context isolation 和 sandbox，不开放 Node.js。界面通过白名单 IPC 访问主进程；不在本地开放 Web 服务端口。远端文件按文本显示。远端 OSC 52 始终不能读取本机剪贴板；仅在开启自动复制、当前终端完成真实鼠标选取后的 1.5 秒内，允许一次有效 UTF-8 文本写入（最多 1 MiB）。内容由远端程序提供；普通点击、后台会话、失焦、取消、超时和未启用自动复制时的写入均被阻止。

技术参考检出：`../electerm-reference`，提交 `b4a2dc7b6da9fa012fe1ad62df1c851594e7849f`。原项目为 MIT；本项目公开托管，但保留现有许可，公开可见不等于采用开源许可。项目许可与第三方许可见 `LICENSE` 和 `THIRD-PARTY-NOTICES.txt`。

## 测试与打包

详细实测结果见 [TESTING.md](TESTING.md)。跨系统接手请使用 [agent 测试指南](docs/agent-testing.md)、[逐项验收标准](docs/test-acceptance.md) 和 [测试报告模板](docs/test-report-template.md)。

Linux 完整测试及各平台打包入口如下；打包时选择当前原生系统对应的一条：

```sh
npm run check
npm test
npm run test:e2e
npm run dist:linux
npm run dist:win
npm run dist:mac
```

完整网络 / PTY 集成测试在 Linux 上运行，需要 Python 3、Bash、OpenSSH `sftp-server`、tmux 和 screen。通过 `QUAYTERM_SFTP_SERVER`、`QUAYTERM_TMUX` 指定测试程序路径。本次工具只解包到 `.private/tooling/`，未更改系统服务。

Windows / macOS 可以运行无 Linux 依赖的测试；桌面测试会在本机启动临时 SSH/SFTP 协议服务，验证连接、粘贴、控制键、目录列表、文本读取和 resize。tmux/screen 仍由 Linux 的真实 PTY 测试覆盖：

```sh
node --test tests/workspace.test.cjs tests/file-selection.test.cjs tests/host-credentials.test.cjs tests/local-files.test.cjs tests/terminal-display.test.cjs
npm run build
npx playwright test tests/desktop-smoke.e2e.cjs tests/file-selection.e2e.cjs tests/usability.e2e.cjs
```

局域网测试通过 `QUAYTERM_TEST_HOSTS` 指向私有 JSON 数组，字段为 `name/address/port/username/password`。仅新建 SSH PTY、发送 resize 请求和列出 SFTP 主目录，不发送远端 shell 命令，不写远端文件。

已打包程序也可通过 `scripts/test-packaged.cjs` 进行只读验收，设置 `QUAYTERM_EXECUTABLE`（实际程序路径）、`QUAYTERM_TEST_HOSTS`（私有凭证文件）、`QUAYTERM_EXPECTED_FINGERPRINTS`（含独立核实指纹的 JSON）。测试使用一次性数据目录，不修改日常配置。`test-lan.cjs` 自动接受首次观察到的指纹，其报告未经核实不能直接作为信任依据；文件格式和分平台操作见 [交接指南](docs/agent-testing.md)。

## 当前范围

当前版本实现密码 SSH 和 SFTP，按照需求不提供密钥认证、证书、Telnet、串口、保管库或云同步。内置编辑器支持 2 MiB 以内的 UTF-8 文本；保留 BOM 和换行。二进制文件通过传输功能处理。递归传输不跟随符号链接，以免意外跨目录复制。

文件保存使用临时文件加原子替换，尽量保留原文件权限和所有者。覆盖远端文件要求服务端支持 OpenSSH 的原子 rename 扩展；不支持时操作失败并保留原文件。网络中断时可能留下尚未清理的 `.quayterm-*.part` 文件。

早期本地 Windows/macOS zip 为交叉构建包；发布包使用三平台 CI 产物，具体运行与校验和见对应 Release 说明。macOS 两种架构由 Apple Silicon runner 构建，不能据此声称 Intel 原生运行已验证。发行签名、公证及其他待补测试分别记录，不把构建通过当作完整验收。
