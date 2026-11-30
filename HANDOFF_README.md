# MCSM-Enhanced 对话交接说明

最后更新：2026-11-29（v5 第 6 段：遥测带 / 实例卡片 sparkline 折线落地）

> 本文档替代上一版 HANDOFF_README.md。开始工作前请完整阅读，并以用户最新一条消息作为当前任务的唯一依据。

## 1. 当前任务与进度

主线：把 MCSManager Panel 的 UI 换成用户确认的 **v5 设计语言**（柔和分层 + 紧凑卡片 + 浅色侧栏），目标是不再像上游 MCSM 的默认后台模板。

阶段进展：

- ✅ 设计语言已定稿（见 §4），并通过静态样张 + 真实页面双重验收
- ✅ 设计令牌、应用壳层（侧栏 / 加载页 / 登录页侧栏）、**实例页**全部改造完成
- ✅ **遥测带与实例卡片的 sparkline 折线**（样张里的 3 处折线）已按「后端采样 + 透传」方案落地，见 §5
- ⬜ 数据监控、用户管理、节点、设置 四个页面尚未按 v5 铺开（会继承新令牌，但页头结构与表格密度还是旧的）

## 2. 仓库、分支、远端

- 工作目录：D:/MCSM-Enhanced
- 当前分支：feat/flat-panel-ui
- 当前 HEAD：ce48841dd512079607ebdc4fb1c44e09f5510b6e
- **工作区有 99 项未提交改动**（含未跟踪文件），尚未提交 / 推送
- origin：https://github.com/TeasOfficial/MCSM-Enhanced.git
- upstream：https://github.com/MCSManager/MCSManager/
- 新增未跟踪目录：docs/ui-mockups/（设计样张）、.dsh-tmp/（临时截图与预览服务器脚本）、HANDOFF_README.md 本身

**重要：不要自行 commit / push / 改远端 / 改写历史，只有用户明确要求才能做。**

## 3. 用户偏好与硬约束

- 用中文沟通。
- **本次改造明确不走 OpenSpec 流程**（用户口头要求覆盖 AGENTS.md 的强制流程）。但 AGENTS.md 的测试门禁、i18n 规范、最小改动原则仍然有效。
- **不要对任何实例做读写操作**：不要点启动 / 停止、不要进实例详情、终端、文件管理、Mod 管理。UI 验收只停留在全局页面（实例列表、监控、用户、节点、设置、登录页）。若确需实例级界面，必须先征得用户同意或新建专用测试实例。
- 不要擅自扩大范围：方案讨论阶段只回答设计 / 影响，不要直接开改。
- 保留工作区已有改动，不要 reset / 清理无关内容。
- PowerShell 下用 npm.cmd；bash 工具用 MSYS2 路径（/d/MCSM-Enhanced 或 /cygdrive/d/...，注意本机实际是 `/d/...`）。
- 改 UI 后必须**实际渲染检查**（浅色 / 深色、宽 / 窄窗口），不能只凭构建通过。
- 改代码后必须跑对应测试（见 §9.2）。
- **教训**：只改设计令牌和组件内部、不动页面骨架时，用户会认为「没变化甚至更难看」。做设计落地必须**先对齐页头 / 工具条 / 卡片这几处结构性版式**，再谈配色与圆角。
- **教训（本轮新增）**：判断「哪里没做到位」不要翻 `.dsh-tmp/` 里的旧截图（含 01:5x / 02:1x 的 v2–v4 阶段图），一律以 `docs/ui-mockups/soft-v5.html` + `v5-light.png` 作基线。

## 4. 已确认的设计基线（v5）

样张与截图（均可直接双击打开 / 查看）：

- 设计样张：docs/ui-mockups/soft-v5.html（唯一有效基线；v1–v4、console、rack、deck、bold 均为被否方案，仅作历史参考）
- 样张渲染图：docs/ui-mockups/v5-light.png、v5-dark.png
- 真实页面验收图：
  - docs/ui-mockups/app-final-light.png（实例页 · 浅色）
  - docs/ui-mockups/app-final-dark.png（实例页 · 深色）
  - docs/ui-mockups/app-final-list.png（列表视图）
- 本轮验收图：.dsh-tmp/spark-light-2.png、spark-dark.png、spark-mobile.png（含节点延迟折线）

### 4.1 令牌（已落到 frontend/src/assets/variables*.scss）

| 变量 | 值 / 用途 |
| --- | --- |
| --radius-surface | 8px 容器 / 卡片 / 弹窗 / 下拉 |
| --radius-control | 6px 按钮 / 输入 / 搜索 / 指标区 |
| --radius-chip | 4px 标签 / 状态胶囊 / Kbd |
| --shadow-card | 0 1px 2px rgba(15,23,41,.04), 0 1px 3px rgba(15,23,41,.03) |
| --shadow-card-hover | 0 2px 4px rgba(15,23,41,.05), 0 10px 26px rgba(15,23,41,.07) |
| --accent-color | 浅 #2563eb / 深 #60a5fa（项目蓝） |
| --ok-color | 浅 #0d9f6e / 深 #3ed598（状态绿） |
| --app-bg-wash | 极淡径向渐变（浅 #eef2ff / 深 #141b30） |

侧栏（浅色主题已改为**浅色硬边**，深色主题保持深色）：

- 浅色：bg #fbfcfd、text #59637a、strong #16213a、hover #eef1f6、active bg #eef3ff、active text #2563eb、border #e7eaf0
- 深色：bg #0b1220、text #9aa8bd、hover #1e293b、active bg #172554、active text #60a5fa、border #1e293b
- 侧栏宽度 232px → 224px

### 4.2 版式语法

- 页头：**一行** = 标题（24px / 690）+ 元信息（12.5px 灰、中点分隔）+ 右侧操作按钮；不再有面包屑式重复标题、无标题图标
- 遥测带：4 格连续卡片（运行中 n/总数 + 占比条 / 平均 CPU / 内存占用 / 节点延迟），12px 间隙
- 工具条：**一行** = 分段控件（全部 / 运行中 / 已停止）+ 搜索 + 节点下拉 + 卡片 / 列表视图切换 + 分页；标签芯片在同一工具条内横向滚动
- 实例卡片：3 列（1600 宽）**等高**；结构 = 左侧 3px 状态色条 + 槽位号 U01 + 类型徽章（34px，取首个标签前 2 字符）+ 名称 + 右侧状态胶囊 + 标签 chip 行 + **3 格指标**（CPU / 内存 / 运行时长，紧凑单位如 71.7M/512M）+ 底部分隔操作行（3 个主操作 + ⋯ 更多菜单）
- 侧栏：分组标签（**工作台 / 管理 / 偏好**，10.5px 大写、字距拉开）+ 底部用户卡片（头像缩写 + 用户名 + 角色）

### 4.3 样张里的 sparkline（本轮落地目标）

样张用**纯内联 SVG** 画折线，不是图表库：

- 遥测带第 2 格「平均 CPU」下方：26px，`--accent-color`，opacity .9
- 遥测带第 4 格「节点延迟」下方：26px，`--ok-color`
- 实例卡片「CPU」指标格下方：14px，`--accent-color`，opacity .85

```html
<svg class="spark" viewBox="0 0 200 26" preserveAspectRatio="none">
  <polyline fill="none" stroke="currentColor" stroke-width="1.6" points="..." />
</svg>
```

`currentColor` + CSS 变量的好处：深浅色自动跟随、天然不用管 resize、零依赖。**不要用 echarts 做 sparkline**（见 §10.3）。

## 5. 本阶段（sparkline）改动清单

采用用户选定的方案 B：**后端采样 + 透传**。

### daemon（实例 CPU/内存历史）

| 文件 | 改了什么 |
| --- | --- |
| daemon/src/entity/instance/cpu_mem_chart.ts（新） | 纯函数环形缓冲：`CPU_MEM_CHART_MAX = 30`、`normalizeCpuMemSample()`、`appendCpuMemSample()` |
| daemon/src/entity/__test__/cpu_mem_chart.test.ts（新） | 6 个用例：非数值 / 负数兜底、顺序、超限丢弃最旧、1 万次追加不增长 |
| daemon/src/entity/instance/instance.ts | `IInstanceInfo` 增加 `cpuMemChart: {cpu,mem}[]`；新增 `pushCpuMemSample()`；初始值与 `resetInstanceRuntimeInfo()` 都置空 |
| daemon/src/entity/commands/task/docker_stats.ts | 每 4s stats 更新后调用 `pushCpuMemSample()`；`stop()` 时清空 `cpuMemChart` |

### panel（面板 → daemon 延迟）

| 文件 | 改了什么 |
| --- | --- |
| panel/src/app/service/visual_data.ts | `latencyMap: Map<uuid, LineQueue<number>>`（60 槽）；`pushLatency / getLatency / getLatencyChartArray / removeLatency`；`LineQueue` 构造函数增加 `prefill` 参数（延迟队列**不预填 0**）；在原有 10s 巡检里给 `info/overview` 计时 |
| panel/src/app/routers/overview_router.ts | 每次请求 `info/overview` 计时并 push；返回体加 `latency` / `latencyChart` |
| panel/src/app/routers/daemon_router.ts | `/remote_services_list` 返回 `latency` / `latencyChart`；删除节点时 `removeLatency(uuid)` |

### common / frontend

| 文件 | 改了什么 |
| --- | --- |
| common/global.d.ts | `IPanelOverviewRemoteResponse` 增加 `latency?`、`latencyChart?` |
| frontend/src/types/index.ts | `InstanceRuntimeInfo.cpuMemChart?`、`NodeStatus.latency?` / `latencyChart?` |
| frontend/src/components/Sparkline.vue（新） | 内联 SVG polyline 组件：`points / height / color / opacity` 四个 prop，按 min-max 归一化，全平序列画中线，`vector-effect="non-scaling-stroke"` 保证拉伸后描边不变粗 |
| frontend/src/components/__test__/Sparkline.test.ts（新） | 6 个用例：<2 点不渲染、x 轴铺满、y 轴映射、平线居中、拉伸描边、currentColor |
| frontend/src/widgets/InstanceList.vue | 遥测带加 `avgCpuSeries`（按索引右对齐聚合各实例缓冲再求均值）、`latencySeries` / `latencyText` / `hasLatency`；第 4 格「节点」→「节点延迟」；`syncNodeStatus()` 在刷新时同步节点延迟；4 个硬编码中文标签改走 i18n |
| frontend/src/widgets/instance/Shortcut.vue | `InstanceMetric` 增加 `series`；CPU 格下方加 14px sparkline（`v-if` 至少 2 个点，无数据时不留空带） |
| languages/zh_CN.json、en_US.json | 新增 5 个 key（见下） |

新增 i18n key（**只补了 zh_CN / en_US**，其它语言会回退）：

| key | 中文 | 英文 |
| --- | --- | --- |
| TXT_CODE_instance.running | 运行中 | Running |
| TXT_CODE_instance.avgCpu | 平均 CPU | Avg CPU |
| TXT_CODE_instance.memory | 内存占用 | Memory |
| TXT_CODE_instance.node | 节点 | Node |
| TXT_CODE_instance.nodeLatency | 节点延迟 | Node latency |

（连同上一阶段已有的 `TXT_CODE_instance.uptime / stopped / all` 和 3 个 `TXT_CODE_sidebar.*`。）

## 6. 新增数据契约

| 字段 | 位置 | 语义 |
| --- | --- | --- |
| `info.cpuMemChart` | daemon `IInstanceInfo` → 经 panel `/api/service/remote_service_instances` 原样透传 → 前端 `InstanceRuntimeInfo` | 该实例最近的 `{cpu, mem}` 采样，**新的在末尾**，最多 30 个点（≈2 分钟）。只在 Docker 实例上有人写 |
| `latency` | panel `IPanelOverviewRemoteResponse` / `NodeStatus` | 面板 → daemon 的 `info/overview` 最近一次往返耗时（ms），0 表示从未采样 |
| `latencyChart` | 同上 | 最近 60 次往返耗时样本（10s 一次 ≈ 10 分钟），前端只取尾部 24 个点画线 |

透传路径：daemon `protocol.msg` → panel `ctx.body = result`（**原样透传，不做字段白名单**）→ 前端。因此 daemon 端新增 `info` 字段不需要改 panel。

## 7. 实现细节与易踩点

1. **实例卡片指标固定 3 格**，缺数据用 — ，保证卡片等高（实测 194px，指标盒 45px）。磁盘 / 带宽信息目前不显示在卡片上（详情页仍可见）。
2. **槽位号 U01** 由 InstanceList 的 v-for index 传入 Shortcut 的 index prop 生成；U01 是「当前页序号」，不是真实槽位。
3. **类型徽章**取实例第一个 config.tag 的前 2 个字母数字（大写）；无标签时回退到 config.type 缩写映射。
4. **状态条**在 .instance-card::before，依赖 CardPanel 的 :padding="false"；Shortcut 已移除 CardPanel 的 #title 槽，名称在 body 首行。布局设计器也复用该组件，改动时要复验。
5. **列表视图**复用全局节点模式那套 a-table + InstanceLine，行数据由 listRows（{ daemonId, key, name, inst }）提供；样式在 .ip-list 下覆盖 antd 表格。
6. **侧栏分组**依赖路由里存在 /users：管理员菜单拆成「工作台 / 管理 / 偏好」，非管理员自动合并，不会出现空标签。
7. **状态筛选**走 operationForm.status（字符串状态码），分段控件用 String(INSTANCE_STATUS_CODE.*) 比较。
8. antd 控件圆角来自 token（6px），不要再逐处硬编码；容器统一用 var(--radius-surface)。
9. Shortcut.vue 里 hasDisk / hasNetwork 目前用 void 占位（指标已不渲染磁盘 / 带宽），清理时注意别引入未使用变量报错。
10. **`docker_stats.updateStats()` 用 `instance.info = { ...instance.info, ...result }` 整体替换 info**，spread 会保留同一个 `cpuMemChart` 数组引用，所以环形缓冲不会因为替换而丢；但任何「重建 info 对象」的新代码必须带上 `cpuMemChart`，否则 `pushCpuMemSample()` 会失效（已在方法内加 `Array.isArray` 兜底）。
11. **延迟队列不能预填 0**：`LineQueue` 默认会用 `defaultValue` 填满 maxSize，若延迟队列也预填，前 10 分钟会画出一条从 0 爬上来的假线。已在构造函数加 `prefill = false` 用法。
12. **sparkline 不要预留空槽**：Shortcut 里用 `v-if` 判断 ≥2 个点；否则没有数据的实例会在指标格里留一条 14px 空白，看起来比不加更糟（`.instance-actions` 有 `margin-top:auto`，卡片高度不会因此错位）。
13. 遥测带第 2 格（平均 CPU）在没有数据时会留一块空白，是网格等高拉伸导致的，有数据后自然填满，属已知折中。

## 8. 未完成 / 建议下一步

1. **把 v5 骨架铺到其余四个页面**（优先「数据监控」，它是默认首页）：
   - 页头：标题 + 元信息 + 右侧操作（去掉旧的面包屑式重复标题）
   - 数据监控的 4 张统计卡 → 遥测带语法
   - 用户 / 节点 / 设置的表格 → 参考 .ip-list 的表格皮肤（10.5px 大写表头、发丝线、行 hover、8px 圆角容器）
2. **补齐样张里还没做的细节**：实例卡「内存」格的 meter 进度条、遥测带第 2/3 格右上角的 delta chip（`+0.4%` / `46%`）。
3. **数据监控页的两张 echarts 折线卡仍然坏的**（详见 §10.2）：`RequestChart` / `InstanceChart` 的卡片高度是 `LayoutCardHeight.MINI = "100px"`，减去标题栏和内边距后绘图区高度为负，基本看不见。
4. 设置页左菜单 + 表单面板的圆角 / 间距对齐（容器 8 / 控件 6）。
5. 登录页「窗口式布局」（loginLayout === window）尚未按 v5 复验。
6. 移动端（<992px）：底部导航、卡片 1 列、工具条换行已抽查（本轮 390 宽验证无横向溢出），仍需完整复验。
7. 可选：标签芯片做成可折叠（标签多时工具条会变两行，属已知折中）。
8. 配色：目前仍是项目蓝 #2563eb（未采用样张里的靛紫）。切色只需改令牌：--accent-*、--ok-color、--app-bg-wash、antd token colorPrimary/colorInfo。

## 9. 环境、服务与测试

### 9.1 服务状态（交接时）

- 交接时 **Panel(23333) 与预览服务(5174) 都在运行**（本轮后台任务起的两条 pwsh 常驻进程）；浏览器停在实例页、浅色、默认视口(1256×808)。
- **注意**：Panel 进程里的构建比磁盘上的最新构建少最后一行 `VisualDataSubsystem.removeLatency(uuid)`（删节点时的内存回收），功能不受影响；要完全一致需重启 Panel，代价是再掉一次登录态。
- 前端 dev server(5173) 在 DSH 沙箱内**无法常驻**（esbuild 子进程 spawn 受限、进程随工具调用被回收）。可选路径：
  - 让用户自己在终端跑 npm.cmd run frontend（最省事）；或
  - 用「生产构建 + 静态服务器反代」验收：
    1) cd frontend 并执行 node node_modules/vite/bin/vite.js build
    2) 在仓库根执行 node .dsh-tmp/serve.js（5174，/api 反代 23333，SPA 回退到 dist/index.html）
- **Panel 启动的沙箱坑（重要）**：普通沙箱下 node panel/production/app.js 会因写 panel/data/current-version.txt.tmp 报 EPERM 而退出。需要用 pwsh 工具带 sandbox_permissions: "danger-full-access" 以后台任务启动（会弹一次授权），或让用户自己起。
- **Panel 重启会让登录态失效**，需要用户在 ego 浏览器窗口手动登录一次 admin（密码在用户手里，不要索要明文落盘）。用户已登录过一次，重启后要再请一次。
- **本地 daemon 在这台机器上起不来**：`daemon/src/service/dependencies.ts` 的 `checkDependencies()` 要求 `daemon/lib` 下的 Zip-Tools 二进制存在，仓库里没有（按 AGENTS.md 属于运行时不打包的外部依赖），启动即抛 `MCSManager requires additional dependencies to run`。另外本机**没有 Docker**（`docker` 不在 PATH，也没有 Docker Desktop / WSL），所以 Docker 实例相关链路无法本地验证。
- 现网只有一台远程节点 gmod.ltd:24446，跑的是**旧版 daemon**，因此不会返回新的 `cpuMemChart`。

### 9.2 测试与构建（本轮最后一次结果）

| 项目 | 命令（在对应模块目录下） | 结果 |
| --- | --- | --- |
| frontend 类型检查 | node node_modules/vue-tsc/bin/vue-tsc.js --noEmit --skipLibCheck -p tsconfig.vitest.json --composite false | ✅ 0 错误 |
| frontend 测试 | node node_modules/vitest/vitest.mjs run | ✅ 19 文件 / 120 用例全通过（含新增 Sparkline 6 例） |
| frontend Lint | node node_modules/eslint/bin/eslint.js . --ext .vue,.js,.jsx,.cjs,.mjs,.ts,.tsx,.cts,.mts --ignore-path .gitignore | ✅ 0 错误（99 条既有警告） |
| frontend 构建 | node node_modules/vite/bin/vite.js build | ✅ 成功 |
| daemon 测试 | node node_modules/vitest/vitest.mjs run | ⚠️ 173 通过 / **3 失败** / 1 跳过（14 文件） |
| daemon 构建 | node node_modules/webpack/bin/webpack.js | ✅ 成功 |
| panel 测试 | node node_modules/vitest/vitest.mjs run | ✅ 4 文件 / 57 用例全通过 |
| panel 构建 | node node_modules/webpack/bin/webpack.js | ✅ 成功 |
| common 测试 | node node_modules/vitest/vitest.mjs run | ⚠️ 67 通过 / **1 失败**（4 文件） |

**两个既有失败（与 UI / sparkline 改动无关，改动前后一致，不要误判为自己引入的回归）：**

1. `daemon/src/service/__test__/mod_update_download.test.ts`（3 例）——报 `Refusing unsafe download URL: http://127.0.0.1:...`，是 HEAD 里 dns-rebinding SSRF 修复与测试里本地 HTTP 服务冲突，环境问题。
2. `common/src/__test__/upgrade.test.ts > extractTarGz > interoperates with system tar archives` —— 报 `tar (child): Cannot connect to C: res…`，Windows 下 GNU tar 处理 `C:` 盘符路径的已知环境问题。

本次只改 frontend/、languages/、daemon/、panel/、common（仅 .d.ts 类型），未动后端路由契约与实例生命周期主流程；改动 `daemon/src/routers/Instance_router.ts` **不需要**（`info` 是原样透传），因此没有触发该文件的 Docker + 真实进程集成测试门禁。

### 9.3 浏览器验收小抄

- ego 浏览器打开 http://127.0.0.1:5174 ；截图直接用 ego_script 里的 `await page.screenshot({ path: "D:/.../x.png" })`。**ego_script 沙箱里没有 `require` / `fs` / `Buffer` 这类 Node 全局**（试过 `require("node:fs")`、`fs.promises` 都报 ReferenceError），所以不要走「cdp 拿 base64 再自己写文件」那条路。
- 视口：`cdp("Emulation.setDeviceMetricsOverride", {width,height,deviceScaleFactor,mobile})`，验收完记得 `cdp("Emulation.clearDeviceMetricsOverride", {})`。
- 深色切换：`localStorage.setItem("THEME_KEY","2")` 后 `cdp("Page.reload",{ignoreCache:true})`（2=深色，1=浅色）。改构建后必须 `ignoreCache: true` 重载，否则跑的是旧 bundle（**本轮踩过**：页面卡在启动骨架）。
- 断言可以直接 `page.evaluate` 读 `polyline` 的 `points`、`getComputedStyle(svg).color` 来确认折线真的画出来、颜色走了令牌。
- 不要把页面留在深色或窄视口状态交付，验收完恢复浅色。

## 10. 已知问题 / 需要观察

1. 实例页工具条在标签较多时会变成两行（筛选 / 搜索 / 节点 / 视图 / 分页 一行 + 芯片一行），是当前折中。
2. **数据监控页的两张 echarts 折线卡（请求数 / 实例运行数）基本看不见**：`config/index.ts` 里它们是 `LayoutCardHeight.MINI = "100px"`，减去 CardPanel 上下 padding(36px) 和标题栏(≈49px) 后 body 只剩 ≈15px，而 `useOverviewChart` 的 grid 是 `top:8 bottom:30`，绘图区高度为负；`InstanceChart` 内层还写死 `height: card.height` 被 `overflow:hidden` 裁掉。修法：把这两张卡提到 `SMALL(200px)` 并把图表高度改成自适应容器。
3. `hooks/useOverviewChart.ts`（唯一的 echarts 封装）整体是「深色主题时代」的硬编码配色：线色 `rgba(67,145,250,.95)` ≠ 项目蓝 #2563eb，轴标签 `rgba(160,180,210,.7)` 在浅色下对比度约 2.3:1，tooltip 背景 `rgba(20,24,35,.85)` 是深色块；全前端没有任何 `resize` 处理（布局设计器拖宽 / 窗口缩放后 canvas 不跟随），并且是全量 `import { init, graphic } from "echarts"`（echarts chunk 已 825KB）。做数据监控页改造时要一起收。
4. 卡片 3 格指标丢弃了磁盘 / 带宽（原卡片有），如需保留要重新设计密度。
5. `Shortcut.vue` 复用方（布局设计器 / 全局节点模式）在移除 CardPanel title 槽后需人工复验一次。
6. 新增 / 改动的 i18n key 仅 zh_CN / en_US，其它语言会显示回退文案；跑 `npm run i18n` 会重写源文件，慎用。
7. docs/ui-mockups/、.dsh-tmp/、HANDOFF_README.md 目前是未跟踪目录 / 文件，是否保留 / 入库由用户定。
8. **sparkline 的实例 CPU 数据只覆盖 Docker 实例**：`docker_stats.ts` 是唯一写入 `info.cpuUsage` 的地方，进程型（非 Docker）实例本来就没有 CPU / 内存数值（卡片一直显示 —），因此也不会有折线。若以后要让进程型实例也有折线，需要用 pidusage 采样，但 Windows 下 pidusage 会 spawn `wmic`，4s × N 实例成本过高，需谨慎设计。
9. 实例列表**没有自动刷新**（只在挂载、标签变更、操作完成、点刷新时拉取），所以卡片折线和遥测带是「最近一次拉取的快照」，不是实时滚动。若要实时感，需要给列表加轮询（会额外增加请求量）。
10. 顾问 / 独立复核（consult_task）本轮返回 `assist-off`（功能未启用），**没有**取得独立复核结论。

## 11. 上下文交接教训

- 上一版教训仍有效：**每条用户消息都要重新判断当前任务**，不要把上一个任务的结论带进无关问题；方案讨论阶段不要直接改代码。
- 用户说「和样例不一致」时，先对齐**结构性版式**（页头、工具条、卡片布局），只换令牌 / 圆角不会被认为改版。
- 交付前必须自己截图对比样例，不要只报「构建通过」。
- 静态样张里用字符图标只是演示，落到真实页面必须换 antd 图标 / 真实数据。
- 说「做完了」之前，把已知差异如实列出来，让用户决定优先级。
- **本阶段新增**：
  - 讨论「哪块没做到位」时，先确认看的是**当前基线**（soft-v5 + 最新验收图），不要拿 `.dsh-tmp/` 里的历史阶段截图下结论；用户会直接指出「你看的是旧版了」。
  - 用户报「某个视觉元素有问题」时，先把**样张里对应的原始写法**找出来（本轮是 `soft-v5.html` 里的 `<polyline>`），往往能直接决定技术选型（SVG 而不是 echarts）。
  - 无数据时**不要预留视觉槽位**：一个永远空着的折线位比别人以为「功能没做」更糟。
  - 后端采样类改动要提前想清楚**数据源在哪**：实例的 CPU 历史只能来自 daemon 运行期缓冲，节点延迟只能由 panel 自己测 RTT，两者来源不同，不要混为一谈。
  - 交付前明确说明「哪些是浏览器真实渲染验证过的、哪些只有单测覆盖」，不要把单测当成渲染验收。
