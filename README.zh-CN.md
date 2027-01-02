# PlatePress

**像活字制版一样编译出版物与幻灯片，告别视觉抽盲盒。**

👉 **[在线案例展厅（13 套纸张/器物材质实时试看）](https://yudawdev.github.io/platepress/)** · [English](./README.md) · [主题路线图](./docs/THEME-ROADMAP.md) · [贡献指南](./CONTRIBUTING.md) · [更新日志](./CHANGELOG.md)

```bash
# 一行安装为 Agent Skill（支持 Claude Code / Codex / Cursor / Antigravity）
npx skills add yudawdev/platepress
```

面向 AI Coding Agent 的单文件 HTML 数字出版物与杂志幻灯片编译器、**13 套独立文创级纸张/器物主题**（按需内联全套离线正文字体与书籍衬线字型）与双层视觉/交互质检门禁。只写极简纯文本 Markdown（`*.md`）或干净语义片段（`*.frag.html`），一键压印为零依赖、单文件自包含 HTML，自动保障亮暗主题与桌面/移动端响应式排版。

![PlatePress — 13 套独立材质代表作与 16:10 杂志幻灯片总览](./assets/themes-10-gallery.png)

---

## 为什么做 PlatePress

AI Coding Agent 擅长梳理技术内容，但一旦把空白的 `<style>` 标签交给它，不仅排版会沦为「视觉抽盲盒」，还会白白烧掉数千个高价 Output Token。PlatePress 主动收回无约束的 CSS 自由度，用确定性编译器、**3 套空间模板**（长文 `doc`、检索图谱 `map` 与 **`16:10` 单文件杂志幻灯片 `deck`**）、**13 套零撞车工作室级主题 × 4 种独立版式骨骼**（按需内联离线子集化字体）、**19 个活跃语义与器物级交互组件**（书页联动眉批、12 栏折页海报、热敏虚线算力账单、Braun 步进档位模拟器、冷热变形计时器、活体纸样展台）、**零依赖扩展 Markdown 直编前端**（`*.md` → HTML）与自动化视觉质检，既做出独立买手店级质感，又把 Token 开销压到极致。

| 方案 | 视觉一致性 | Token 开销 | 移动端与暗黑模式 | 交付产物 |
| :--- | :--- | :--- | :--- | :--- |
| **AI 裸写 HTML / PPT** | 视觉抽盲盒——滥用渐变紫、卡片臃肿、大段文字墙 | 单页 `4,500–8,000` Output Token + 多轮返工修排版 | 移动端频繁横向溢出；暗黑模式缺失或崩坏 | 不可复用的一次性页面 |
| **静态模板** | 结构僵化，难以适配 RFC、技术演讲或交互式图谱 | 机械拷贝冗余样板代码 | 手改 CSS 极易破坏响应式布局 | 繁琐的样板代码 |
| **PlatePress** | **确定性编译器**——**3 套模板**（`doc` / `map` / `deck`）、**13 套主题**、**19 个活跃组件**、严格 Lint | **`--catalog --genre` 切片（省 `73%` 输入）** + **`*.md` 直编（`~500` 输出 tok）** | **双层 QA 门禁**——DOM Lint + 逐帧 4 格视觉、对比度与 72 态全量 E2E | **100% 离线单文件自包含 HTML** |

---

## 30 秒快速上手

零运行时依赖，仅需 Python 3.9+（仅在启用 `--qa` 视觉审片时需要 Playwright）。

### 方式 A · 作为 Agent Skill 一键接入（Claude Code / Codex / Cursor / Antigravity）

安装自包含 Skill 后，直接在任意项目目录用自然语言让 Agent 出页或做幻灯片（Skill 会按体裁调用 `--catalog --genre` 切片加载所需组件，绝不整本硬塞）：

```bash
npx skills add yudawdev/platepress
```

随后在任意工作区直接对 Agent 说：

> *「用 `platepress` 把 `docs/rfc.md` 编译成一套 `swiss-grid` 风格的单文件杂志幻灯片（`--genre deck`），并跑 `--strict --qa` 验收。」*

### 方式 B · 直接编译扩展 Markdown（`*.md`）或语义片段（`*.frag.html`）

克隆本仓库（若已通过 `npx skills add` 安装，也可直接调用 `<SKILL_DIR>/scripts/build_page.py`）：

```bash
git clone https://github.com/yudawdev/platepress.git
cd platepress

# 1a. 生成极简 Markdown 杂志幻灯片起手稿（支持 essay | spec | ledger | briefing | runbook | atlas | deck）
python3 scripts/build_page.py --init /tmp/keynote.md --genre deck
python3 scripts/build_page.py --in /tmp/keynote.md --out /tmp/keynote.html --theme-switcher --strict

# 1b. 或生成语义 HTML 片段以获得更精细的多栏排版控制
python3 scripts/build_page.py --init /tmp/my-spec.frag.html --genre spec
python3 scripts/build_page.py --in /tmp/my-spec.frag.html --out /tmp/my-spec.html --theme swiss-grid --strict

# 2. 按体裁切片查看组件契约（<3.5 KB 极轻量上下文，专为 AI Agent 设计）
python3 scripts/build_page.py --catalog --genre deck

# 3. 可选：运行无头 4 格视觉、幻灯片逐帧溢出与全交互点击回归 QA
python3 scripts/build_page.py \
  --in /tmp/keynote.md \
  --out /tmp/keynote.html \
  --theme swiss-grid \
  --strict --qa
```

### 方式 C · 零克隆直接运行（`uvx` / `npx`）与 GitHub Action

```bash
# 无需克隆仓库，直接通过 GitHub 地址零安装运行（零运行时依赖）
uvx --from git+https://github.com/yudawdev/platepress platepress --in docs/keynote.md --out docs/keynote.html --theme swiss-grid --strict
npx --yes github:yudawdev/platepress --in docs/keynote.md --out docs/keynote.html --theme obsidian-signal --strict

# 或通过 PyPI / npm 包名运行（同时兼容旧命令名 html-doc-kit）
uvx platepress --in docs/keynote.md --out docs/keynote.html --theme editorial-paper --strict
npx platepress --in docs/keynote.md --out docs/keynote.html --theme obsidian-signal --strict
```

```yaml
# .github/workflows/docs.yml
- uses: yudawdev/platepress@v0
  with:
    src_dir: docs/fragments
    out_dir: docs-site
    theme_switcher: "true"
    strict: "true"
    qa: "true"
```

编译产物按需 Tree-shake 并内联片段实际用到的组件 CSS、离线子集化 WOFF2 正文与展示字体（每字重仅 `11–22 KB`，传 `--no-fonts` 可纯系统字体输出）与模块化 `core.js` 运行时——无外部 CDN 依赖、无前端构建链，双击即可离线打开且无暗色首屏闪白（FOWT）。`--theme-switcher` 为按需开关，不传时保持 `0` 额外字节开销。

---

## 13 套工作室主题与独立体裁作品（`--theme`）

每套主题不仅拥有独立的**整张纸面肌理、空间骨骼与离线字型搭档**，在在线展厅中还配有各自灵魂契合的**独立体裁代表作**（绝非同一份模板换皮），全部支持亮/暗双模式切换并通过 `0px` 移动端溢出 QA。后续 9 套候补主题规划详见 [docs/THEME-ROADMAP.md](./docs/THEME-ROADMAP.md)。

| # | 主题参数（`--theme`） | 默认模式 | 纸张材质与空间骨骼 | 独立体裁代表作 |
| :---: | :--- | :---: | :--- | :--- |
| 01 | `editorial-paper` | `light` | 典藏纯棉书页（`monograph`）、书籍衬线与页边联动眉批 | [*On Small, Durable Compilers*](https://yudawdev.github.io/platepress/themes/editorial-paper.html) |
| 02 | `swiss-grid` | `light` | Braun 工业规格板（`poster`）、4px 朱红顶冠与步进档位模拟器 | [*TP-07 Tensor Serving Datasheet*](https://yudawdev.github.io/platepress/themes/swiss-grid.html) |
| 03 | `obsidian-signal` | `dark` | 石墨暗房工作台（`folio`）、微光薄荷线与二进制帧体积账本 | [*Zero-Latency Delta Sync v2.4*](https://yudawdev.github.io/platepress/themes/obsidian-signal.html) |
| 04 | `liquid-glass` | `dark` | 烟熏折射毛玻璃（`folio`）、90 Hz 空间音频与帧预算推演器 | [*90 Hz Spatial Audio & Shader Studio*](https://yudawdev.github.io/platepress/themes/liquid-glass.html) |
| 05 | `blueprint-cad` | `dark` | 普鲁士晒图蓝纸（`poster`）、内联 SVG 零拷贝存储架构蓝图 | [*DWG-204 Zero-Copy Storage Engine*](https://yudawdev.github.io/platepress/themes/blueprint-cad.html) |
| 06 | `phosphor-crt` | `dark` | 琥珀磷光终端屏（`slip`）、三阶段可复制故障排查应急手册 | [*Socket Leak Triage Runbook*](https://yudawdev.github.io/platepress/themes/phosphor-crt.html) |
| 07 | `ceramic-bento` | `light` | 珠光白瓷图谱（`map`）、硬件档位预设、多维筛选与对比抽屉 | [*Local Model & Workstation Atlas*](https://yudawdev.github.io/platepress/themes/ceramic-bento.html) |
| 08 | `ft-salmon` | `light` | 金融时报鲑鱼粉大报（`monograph`）、环形与柱状双图资本开支简报 | [*Where AI Capex Actually Flows*](https://yudawdev.github.io/platepress/themes/ft-salmon.html) |
| 09 | `risograph-zine` | `light` | 双滚筒大豆油墨小志（`monograph`）、周末独立开发宣言海报 | [*The Weekend Local-First Zine*](https://yudawdev.github.io/platepress/themes/risograph-zine.html) |
| 10 | `kyoto-washi` | `light` | 手漉越前和纸（`monograph`）、朱文「印」落款与留白美学随笔 | [*Designing with Emptiness*](https://yudawdev.github.io/platepress/themes/kyoto-washi.html) |
| 11 | `monochrome-vogue` | `light` | 纯黑白画廊艺术画册（`monograph`）、三展厅平面图与字号张力标本 | [*Exhibition N° 09 — Form Follows Contrast*](https://yudawdev.github.io/platepress/themes/monochrome-vogue.html) |
| 12 | `thermal-receipt` | `light` | 740px 居中锯齿热敏凭条（`slip`）、1x / 100x / 缓存算力账单机 | [*Autonomous Refactor Cost Slip*](https://yudawdev.github.io/platepress/themes/thermal-receipt.html) |
| 13 | `nasa-telemetry` | `dark` | 深空遥测石板（`poster`）、25 Hz 主备总线切换脉冲计时器 | [*FLT-08 Guidance & Failover Trace*](https://yudawdev.github.io/platepress/themes/nasa-telemetry.html) |

*（省略 `--theme` 时回退无框编辑式 `default` 基准皮肤，支持 `--accent cobalt | indigo | emerald | slate`。）*

---

## 在交付前拦住 AI 劣质排版

PlatePress 通过**双层质检门禁**把控质量：

1. **第一层 · DOM 级静态 Lint（`--check` / `--strict` / `--json`）**：精确输出 `[L<line>:<col>]` 行列定位（并支持 `--check --json` 结构化输出），自动忽略 HTML 注释与 `<pre>` 转义示例代码。硬拦截内联 `<style>`/`<script>`、完整文档壳、`on*` 事件属性与 `javascript:`/`vbscript:` 危险协议；按视觉墨水单位加权（拉丁=1、汉字=2）校验密度，拦截外部 CDN 资源、SVG 未知 Token（覆盖 `tokens.css`/组件/主题）、已废弃的 `.inspector` 步进盒，以及去 AI 味规则 `#1–#14`（内联彩色左边框、嵌套弹窗、KPI 堆砌、徽章刷屏、图片缺宽高、标题 Emoji、无数字伪 KPI、卡片套卡片、多 `<h1>` 与 `doc` 静态卡片泛滥）。
2. **第二层 · 无头视觉与交互 QA（`--qa`）**：在 **桌面端 (1440px) × 移动端 (390px) × 亮/暗主题** 下实测渲染，校验 `.sec-num` 与 `.wf-bar` 的 WCAG 对比度，检测非默认 Tab、折叠 `<details>` 与 `deck` 全部幻灯片帧展开后的横向溢出，点遍交互控件并断言零报错、无按钮文字擦空，校验横向溢出在亚像素容差内（`≤2px`，全套展厅实测 `0px`），并拼出 4 格 Contact Sheet。

| 内置回归测试样本 — 被 QA 拦截 (`FAIL`) | 编译器等价输出 — 校验通过 (`PASS`) |
| :---: | :---: |
| ![QA 拦截前](./assets/qa-fail-before.png) | ![QA 修复后](./assets/qa-pass-after.png) |
| **FAIL（测试样本 `10-mobile-overflow-slop.html`）：** 移动端溢出 `+413px`、暗黑切换失效 | **PASS（编译版 `10-mobile-overflow-fixed`）：** 移动端 `0px` 溢出，亮/暗主题清晰 |

一键运行内置回归测试集（失败样本 + 去 AI 味/安全/解析/Tree-shaking 回归 + 案例严格编译 + 目录与 Skill 漂移校验）：

```bash
python3 tests/run_fixtures.py
# 如需连同无头视觉 QA 一并验收：
python3 tests/run_fixtures.py --with-qa
```

---

## 案例展厅（Showcase Gallery）

`docs-site/` 下的 5 篇旗舰案例（含全新 `16:10` 单文件杂志幻灯片）与 13 套独立体裁主题作品均由 `examples/showcase/` 直接编译，并通过 72 态 `--strict --qa` 全量验收。

| 文档案例 | 编译产物 | 主题与交互亮点 |
| :--- | :--- | :--- |
| **展厅首页 & 活体纸样展台** | [index.html](https://yudawdev.github.io/platepress/) | `obsidian-signal` · 四联展签海报、13 款材质实时试玩 `.specimen-box` 与 `tabs-line` 速装 |
| **Presentations Without PowerPoint** | [compiler-architecture-deck.html](https://yudawdev.github.io/platepress/compiler-architecture-deck.html) | `deck` + `swiss-grid` · `16:10` 六帧杂志幻灯片、`G` 键双栏分镜墙、片内活体账单机与步进滑块、`N` 键提词抽屉 |
| **The 2026 Open-Source AI Stack** | [open-source-ai-stack.html](https://yudawdev.github.io/platepress/open-source-ai-stack.html) | `map` + `ceramic-bento` · 滑动工作流预设、多维筛选、并排对比托盘 |
| **The Anatomy of an AI Coding Agent** | [coding-agent-anatomy.html](https://yudawdev.github.io/platepress/coding-agent-anatomy.html) | `doc` (`monograph`) + `editorial-paper` · 双栏联动页边眉批、图文交叉高亮柱状图、权限护栏 `matrix` |
| **What Happens When You Type google.com?** | [how-the-web-works.html](https://yudawdev.github.io/platepress/how-the-web-works.html) | `doc` (`folio`) + `obsidian-signal` · 冷热折叠变形**精密计时器 `waterfall`**、`▶ Trace` 慢放、12 栏 `.ed-poster` |

<details>
<summary>展开查看 3 篇旗舰案例的 4 格视觉审片图</summary>

| Open-Source AI Stack (`ceramic-bento`) | Coding Agent (`editorial-paper`) | Browser Waterfall (`obsidian-signal`) |
| :---: | :---: | :---: |
| ![Stack QA](./assets/showcase-stack-qa.png) | ![Agent QA](./assets/showcase-agent-qa.png) | ![Browser QA](./assets/showcase-web-qa.png) |

</details>

---

## 接入 Claude Code 与 Cursor

仓库根目录已内置完整的插件清单与 Agent Skill 工作流：

- **插件清单**：根目录直接提供 `.claude-plugin/plugin.json`（Claude Code）与 `.cursor-plugin/plugin.json`（Cursor）。
- **Agent Skill**：`skills/platepress/` 包含：
  - [`SKILL.md`](./skills/platepress/SKILL.md) — 极简省 Token 规范，指导 Agent 调用 `--catalog --genre <genre>` 按需切片加载组件，优先用扩展 Markdown（`*.md`）或语义片段出页，并执行 `--strict --qa` 审片。
  - [`CATALOG.md`](./skills/platepress/CATALOG.md) — 自动生成的全量目录，涵盖 3 套模板（`doc` / `map` / `deck`）、13 套视觉主题、19 个活跃组件（+ 1 个遗留兼容）与 5 份迁移契约（通过 `python3 scripts/build_page.py --gen-catalog` 同步）。

接入后，AI Coding Agent 会按体裁切片获取最小组件契约，以纯文本 Markdown 或受控语义片段直接编译 `--theme` 视觉皮肤，并在交付前跑通严格 Lint 与 4 格视觉 QA。

---

## 可配置主题同步与国际化

- **主题持久化键（`--theme-key`）**：默认使用 `localStorage` 键名 `platepress_theme` 保存亮/暗偏好。可按单次构建或环境变量自定义，实现多页面主题联动或隔离：
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --theme-key my_docs_theme
  # 或通过环境变量指定（同时向后兼容 HTML_DOC_THEME_KEY）：
  PLATEPRESS_THEME_KEY=my_docs_theme python3 scripts/build_page.py --in doc.frag.html --out doc.html
  ```
- **文档语言（`--lang`）**：默认根据片段内容自动识别，也支持显式指定 `en` 或 `zh-CN`（控制 `<html lang="...">` 及内置 UI 文案）：
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang en
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang zh-CN
  ```

---

## 刻意不做什么（Non-Goals）

为了保持小巧、克制与可预测，PlatePress 明确拒绝以下方向：

- **不做开放式主题市场与 CSS 膨胀** — 精选 13 套零撞车的高辨识度工作室级主题通过 `--theme` 确定性编译，拒绝无止境的样式微调旋钮。
- **不做所见即所得编辑器** — 源码就是纯文本扩展 Markdown（`*.md`）或语义 HTML（`*.frag.html`），天然适合人类与 AI Coding Agent 协作，并用 Git 进行版本管理。
- **不做 `.pptx` / `.docx` 二进制导出依赖** — 专注把交互式单文件网页文档与杂志幻灯片做到极致（原生支持浏览器 `@media print` 一页一帧矢量 PDF 讲义导出）。

---

## 开源协议

MIT — 详见 [LICENSE](./LICENSE)。
