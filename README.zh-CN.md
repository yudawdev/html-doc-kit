# HTML Doc Kit

**编译文档，而不是视觉抽盲盒。**

👉 **[在线案例展厅（10 套主题实时试看）](https://yudawdev.github.io/html-doc-kit/)** · [English](./README.md) · [主题路线图](./docs/THEME-ROADMAP.md) · [贡献指南](./CONTRIBUTING.md) · [更新日志](./CHANGELOG.md)

```bash
# 一行安装为 Agent Skill（支持 Claude Code / Codex / Cursor / Antigravity）
npx skills add yudawdev/html-doc-kit
```

面向 AI Coding Agent 的确定性 HTML 文档编译器、**10 套精选视觉主题**与双层视觉/交互质检门禁。只写干净的语义片段，一键编译为零依赖、单文件自包含 HTML，自动保障亮暗主题与桌面/移动端响应式排版。

![10 套视觉主题同题对比总览](./assets/themes-10-gallery.png)

---

## 为什么做 HTML Doc Kit

AI Coding Agent 擅长梳理技术内容，但一旦把空白的 `<style>` 标签交给它，排版质量就会沦为「视觉抽盲盒」。HTML Doc Kit 主动收回无约束的 CSS 自由度，用确定性编译器、**10 套零撞车工作室级主题**、**16 个活跃语义组件**（默认无框编辑阅读范式）与自动化视觉质检，稳稳托住每一次交付的下限。

| 方案 | 视觉一致性 | 移动端与暗黑模式 | 交付产物 |
| :--- | :--- | :--- | :--- |
| **AI 裸写 HTML** | 视觉抽盲盒——滥用渐变紫、卡片臃肿、大段文字墙 | 移动端频繁横向溢出；暗黑模式缺失或对比度崩坏 | 不可复用的一次性页面 |
| **静态模板** | 结构僵化，难以适配 RFC、事故复盘或交互式图谱 | 手改 CSS 极易破坏响应式布局 | 繁琐的样板代码 |
| **HTML Doc Kit** | **确定性编译器**——2 套模板、**10 套视觉主题**、**16 个活跃组件**、严格 Lint | **双层 QA 门禁**——DOM Lint（行号/`--json`）+ 4 格视觉、对比度与 14 页全量 E2E | **单文件自包含 ~34–93 KB HTML** |

---

## 30 秒快速上手

零运行时依赖，仅需 Python 3.9+（仅在启用 `--qa` 视觉审片时需要 Playwright）。

### 方式 A · 作为 Agent Skill 一键接入（Claude Code / Codex / Cursor / Antigravity）

安装自包含 Skill 后，直接在任意项目目录用自然语言让 Agent 出页（Skill 会自动定位其自带的 `scripts/build_page.py`，无需手敲命令）：

```bash
npx skills add yudawdev/html-doc-kit
```

随后在任意工作区直接对 Agent 说：

> *「用 `html-doc-kit`（`obsidian-signal` 主题）把 `docs/rfc.md` 编译成独立 HTML 单页，并跑 `--strict --qa` 验收。」*

### 方式 B · 克隆仓库直接运行独立 CLI

克隆本仓库（若已通过 `npx skills add` 安装，也可直接调用 `<SKILL_DIR>/scripts/build_page.py`）：

```bash
git clone https://github.com/yudawdev/html-doc-kit.git
cd html-doc-kit

# 1. 生成一份可直接通过 --strict 校验的起手片段
python3 scripts/build_page.py --init /tmp/my-rfc.frag.html

# 2. 任选 10 套视觉主题之一编译为单文件 HTML，并开启严格 Lint
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc.html \
  --theme obsidian-signal \
  --strict

# 3. 一键切换视觉风格——原语义片段一个字不用改
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc-paper.html \
  --theme editorial-paper \
  --strict

# 可选：运行 4 格无头视觉 + 全按钮点击回归 QA
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc.html \
  --theme blueprint-cad \
  --strict --qa

# 可选：嵌入全部 10 套主题并提供顶栏无刷新主题切换器
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc-switcher.html \
  --theme obsidian-signal \
  --theme-switcher --strict
```

### 方式 C · 零克隆分发（`uvx` / `pipx` / `npx`）与 GitHub Action

```bash
# Python 包入口（零运行时依赖）
uvx html-doc-kit --in docs/rfc.frag.html --out docs/rfc.html --theme editorial-paper --strict

# Node CLI 桥接入口
npx html-doc-kit --in docs/rfc.frag.html --out docs/rfc.html --theme obsidian-signal --strict
```

```yaml
# .github/workflows/docs.yml
- uses: yudawdev/html-doc-kit@v0
  with:
    src_dir: docs/fragments
    out_dir: docs-site
    theme_switcher: "true"
    strict: "true"
    qa: "true"
```

编译产物按需 Tree-shake 并内联片段实际用到的组件 CSS 与模块化 `core.js` 运行时——无外部 CDN 依赖、无前端构建链，双击即可离线打开且无暗色首屏闪白（FOWT）。`--theme-switcher` 为按需开关，不传时保持 `0` 额外字节开销。

---

## 10 套一等公民视觉主题（`--theme`）

每套主题均围绕独立的**材质、字型与排版节奏**设计（绝非简单换强调色），全部支持亮/暗双模式切换并通过 `0px` 移动端溢出 QA。后续 12 套候补主题规划详见 [docs/THEME-ROADMAP.md](./docs/THEME-ROADMAP.md)。

| # | 主题参数（`--theme`） | 默认模式 | 视觉调性与代表材质 | 同题交互 Demo |
| :---: | :--- | :---: | :--- | :---: |
| 01 | `editorial-paper` | `light` | 暖棉纸质底、衬线大标题与朱红斜体强调（Stripe Press × NYT） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/editorial-paper.html) |
| 02 | `swiss-grid` | `light` | 外露 2px 结构黑线、零圆角、超大粗黑数字与安全橙（Teenage Engineering） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/swiss-grid.html) |
| 03 | `obsidian-signal` | `dark` | 深黑石墨、薄荷绿环境光晕与斜体衬线关键词（Linear × Raycast） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/obsidian-signal.html) |
| 04 | `liquid-glass` | `dark` | 漫反射极光底、28px 毛玻璃折射面板与双层高光描边（iOS 26 / visionOS） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/liquid-glass.html) |
| 05 | `blueprint-cad` | `dark` | 普鲁士蓝底、双刻度毫米工程坐标网与十字准星（Aerospace CAD） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/blueprint-cad.html) |
| 06 | `phosphor-crt` | `dark` | 复古琥珀磷光终端、细腻扫描线与浅色绿条电脑纸（Hacker News 极客风） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/phosphor-crt.html) |
| 07 | `ceramic-bento` | `light` | 珍珠白陶瓷与哑光钛黑、22px 柔光圆角卡片与钴蓝点缀（Apple 规格页风） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/ceramic-bento.html) |
| 08 | `ft-salmon` | `light` | 标志性鲑鱼粉纸底、酒红/牛津青财经语义与账本表格（Financial Times） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/ft-salmon.html) |
| 09 | `risograph-zine` | `light` | 非涂布纸质感、钴蓝 × 荧光珊瑚红双色油墨与硬偏移阴影（孔版印刷风） | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/risograph-zine.html) |
| 10 | `kyoto-washi` | `light` | 京都和纸 × 墨韵明朝衬线与朱红印章，深色自动切换黑漆金缮风 | [在线试看](https://yudawdev.github.io/html-doc-kit/themes/kyoto-washi.html) |

*（省略 `--theme` 时回退无框编辑式 `default` 基准皮肤，支持 `--accent cobalt | indigo | emerald | slate`。）*

---

## 在交付前拦住 AI 劣质排版

HTML Doc Kit 通过**双层质检门禁**把控质量：

1. **第一层 · DOM 级静态 Lint（`--check` / `--strict` / `--json`）**：精确输出 `[L<line>:<col>]` 行列定位（并支持 `--check --json` 结构化输出），自动忽略 HTML 注释与 `<pre>` 转义示例代码。硬拦截内联 `<style>`/`<script>`、完整文档壳、`on*` 事件属性与 `javascript:`/`vbscript:` 危险协议；按视觉墨水单位加权（拉丁=1、汉字=2）校验密度，拦截外部 CDN 资源、SVG 未知 Token（覆盖 `tokens.css`/组件/主题）、已废弃的 `.inspector` 步进盒，以及去 AI 味规则 `#1–#14`（内联彩色左边框、嵌套弹窗、KPI 堆砌、徽章刷屏、图片缺宽高、标题 Emoji、无数字伪 KPI、卡片套卡片、多 `<h1>` 与 `doc` 静态卡片泛滥）。
2. **第二层 · 无头视觉与交互 QA（`--qa`）**：在 **桌面端 (1440px) × 移动端 (390px) × 亮/暗主题** 下实测渲染，校验 `.sec-num` 与 `.wf-bar` 的 WCAG 对比度，检测非默认 Tab 与折叠 `<details>` 展开后的横向溢出，点遍所有预设/筛选/Tab/瀑布流控件并断言零报错、无按钮文字擦空，校验横向溢出在亚像素容差内（`≤2px`，全套展厅实测 `0px`），并拼出 4 格 Contact Sheet（移动端审片图遵循页面默认明暗模式）。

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

`docs-site/` 下的旗舰案例与 10 套主题展示页均由 `examples/showcase/*.frag.html` 直接编译，并通过 `--strict --qa` 全量验收。

| 文档案例 | 编译产物 | 体积 | 主题与组件亮点 |
| :--- | :--- | :---: | :--- |
| **展厅首页 & 10 主题总览** | [index.html](https://yudawdev.github.io/html-doc-kit/) | 56.1 KB | `obsidian-signal` · 无框 `ed-rows`、整行可点 10 主题矩阵与 `tabs-line` 速装 |
| **The 2026 Open-Source AI Stack** | [open-source-ai-stack.html](https://yudawdev.github.io/html-doc-kit/open-source-ai-stack.html) | 92.6 KB | `map` + `ceramic-bento` · 工作流预设、双维筛选、并排对比托盘 |
| **The Anatomy of an AI Coding Agent** | [coding-agent-anatomy.html](https://yudawdev.github.io/html-doc-kit/coding-agent-anatomy.html) | 78.6 KB | `doc` + `editorial-paper` · 平铺 `ed-rows` 账本、护栏 `matrix`、增量 Token 图 |
| **What Happens When You Type google.com?** | [how-the-web-works.html](https://yudawdev.github.io/html-doc-kit/how-the-web-works.html) | 52.8 KB | `doc` + `obsidian-signal` · 交互式 **`waterfall` 瀑布流**、平铺 `ed-rows`、冷热访问对比 |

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
- **Agent Skill**：`skills/html-doc-kit/` 包含：
  - [`SKILL.md`](./skills/html-doc-kit/SKILL.md) — 指导 Agent 选择模板与主题、编写语义片段、执行 `--strict` 编译并复核 `--qa` 审片图的标准流程。
  - [`CATALOG.md`](./skills/html-doc-kit/CATALOG.md) — 自动生成的目录与契约，涵盖 2 套模板、10 套视觉主题、16 个活跃组件（+ 1 个遗留兼容）与 4 份迁移契约（通过 `python3 scripts/build_page.py --gen-catalog` 同步）。

接入后，AI Coding Agent 会自动改写受控语义片段而非手写 CSS，按需套用 `--theme` 视觉皮肤，并在交付前跑通严格 Lint 与 4 格视觉 QA。

---

## 可配置主题同步与国际化

- **主题持久化键（`--theme-key`）**：默认使用 `localStorage` 键名 `html_doc_theme` 保存亮/暗偏好。可按单次构建或环境变量自定义，实现多页面主题联动或隔离：
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --theme-key my_docs_theme
  # 或通过环境变量指定：
  HTML_DOC_THEME_KEY=my_docs_theme python3 scripts/build_page.py --in doc.frag.html --out doc.html
  ```
- **文档语言（`--lang`）**：默认根据片段内容自动识别，也支持显式指定 `en` 或 `zh-CN`（控制 `<html lang="...">` 及内置 UI 文案）：
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang en
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang zh-CN
  ```

---

## 刻意不做什么（v0.2 Non-Goals）

为了保持小巧、克制与可预测，HTML Doc Kit 明确拒绝以下方向：

- **不做开放式主题市场与 CSS 膨胀** — 仅精选 10 套零撞车的高辨识度工作室级主题通过 `--theme` 确定性编译，拒绝无止境的样式微调旋钮。
- **不做所见即所得编辑器** — 片段就是纯文本语义 HTML，天然适合人类与 AI Coding Agent 协作，并用 Git 进行版本管理。
- **不做 PDF / PPT / DOCX 导出地狱** — 专注把交互式单文件网页文档做到极致。

---

## 开源协议

MIT — 详见 [LICENSE](./LICENSE)。
