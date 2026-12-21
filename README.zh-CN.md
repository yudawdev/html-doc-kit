# HTML Doc Kit

**编译文档，而不是视觉抽盲盒。**

[English](./README.md) · [案例展厅](./docs-site/index.html) · [贡献指南](./CONTRIBUTING.md) · [更新日志](./CHANGELOG.md)

面向 AI Coding Agent 的确定性 HTML 文档编译器与双层视觉质检门禁。只写干净的语义片段，一键编译为零依赖、单文件自包含 HTML，自动保障亮暗主题与桌面/移动端响应式排版。

![4 格视觉 QA 审片图](./assets/showcase-stack-qa.png)

---

## 为什么做 HTML Doc Kit

AI Coding Agent 擅长梳理技术内容，但一旦把空白的 `<style>` 标签交给它，排版质量就会沦为「视觉抽盲盒」。HTML Doc Kit 主动收回无约束的 CSS 自由度，用确定性编译器、受控组件库与自动化视觉质检，稳稳托住每一次交付的下限。

| 方案 | 视觉一致性 | 移动端与暗黑模式 | 交付产物 |
| :--- | :--- | :--- | :--- |
| **AI 裸写 HTML** | 视觉抽盲盒——滥用渐变紫、卡片臃肿、大段文字墙 | 移动端频繁横向溢出；暗黑模式缺失或对比度崩坏 | 不可复用的一次性页面 |
| **静态模板** | 结构僵化，难以适配 RFC、事故复盘或交互式图谱 | 手改 CSS 极易破坏响应式布局 | 繁琐的样板代码 |
| **HTML Doc Kit** | **确定性编译器**——2 套布局模板、15 个语义组件、严格 Lint | **双层 QA 门禁**——静态 Lint + 4 格无头视觉审片 | **单文件自包含 ~60–80 KB HTML** |

---

## 30 秒快速上手

零运行时依赖，仅需 Python 3.9+（仅在启用 `--qa` 视觉审片时需要 Playwright）。

```bash
# 1. 生成一份可直接通过 --strict 校验的起手片段
python3 scripts/build_page.py --init /tmp/my-rfc.frag.html

# 2. 编译为单文件自包含 HTML，并开启严格模式 Lint
python3 scripts/build_page.py --in /tmp/my-rfc.frag.html --out /tmp/my-rfc.html --strict

# 可选：运行 4 格无头视觉 QA（桌面/手机 × 亮色/暗色）
python3 scripts/build_page.py --in /tmp/my-rfc.frag.html --out /tmp/my-rfc.html --strict --qa
```

编译产物按需内联 frontmatter 声明的组件 CSS/JS——无外部 CDN 依赖、无前端构建链，双击即可离线打开。

---

## 在交付前拦住 AI 劣质排版

HTML Doc Kit 通过**双层质检门禁**把控质量：

1. **第一层 · 静态 Lint（`--check` / `--strict`）**：拦截内联 `<style>` / `<script>`、完整文档壳、未注册组件、超长文字墙、臃肿卡片、外部 CDN 资源与硬编码 AI 紫。
2. **第二层 · 无头视觉 QA（`--qa`）**：在 **桌面端 (1440px) × 移动端 (390px) × 亮/暗主题** 四个视口下实测渲染，断言 `0px` 横向溢出与零控制台报错，并拼出 4 格 Contact Sheet 供人工一眼终审。

| 修复前 — 被 QA 拦截 (`FAIL`) | 修复后 — 校验通过 (`PASS`) |
| :---: | :---: |
| ![QA 拦截前](./assets/qa-fail-before.png) | ![QA 修复后](./assets/qa-pass-after.png) |
| **FAIL：** 移动端横向溢出 `+413px`，且暗黑模式对比度损坏 | **PASS：** 移动端 `0px` 溢出，亮/暗主题表面层级清晰 |

一键运行内置回归测试集（10 组失败样本 + 案例严格编译 + 组件目录漂移校验）：

```bash
python3 tests/run_fixtures.py
# 如需连同无头视觉 QA 一并验收：
python3 tests/run_fixtures.py --with-qa
```

---

## 案例展厅（Showcase Gallery）

`docs-site/` 下的所有案例均由 `examples/showcase/*.frag.html` 直接编译，并通过 `--strict --qa` 全量验收。

| 文档案例 | 编译产物 | 体积 | 模板与组件亮点 |
| :--- | :--- | :---: | :--- |
| **The 2026 Open-Source AI Stack** | [open-source-ai-stack.html](./docs-site/open-source-ai-stack.html) | 80.9 KB | 工作流预设、双维筛选、并排比较 |
| **The Anatomy of an AI Coding Agent** | [coding-agent-anatomy.html](./docs-site/coding-agent-anatomy.html) | 74.2 KB | 交互回放、成本明细、工具调用记录 |
| **What Happens When You Type google.com?** | [how-the-web-works.html](./docs-site/how-the-web-works.html) | 72.9 KB | 网络握手、渲染时序、延迟预算 |

<details>
<summary>展开查看 Agent 与浏览器案例的审片图</summary>

| Coding Agent | Browser |
| :---: | :---: |
| ![Agent QA](./assets/showcase-agent-qa.png) | ![Browser QA](./assets/showcase-web-qa.png) |

</details>

---

## 接入 Claude Code 与 Cursor

仓库根目录已内置完整的插件清单与 Agent Skill 工作流：

- **插件清单**：根目录直接提供 `.claude-plugin/plugin.json`（Claude Code）与 `.cursor-plugin/plugin.json`（Cursor）。
- **Agent Skill**：`skills/html-doc-kit/` 包含：
  - [`SKILL.md`](./skills/html-doc-kit/SKILL.md) — 指导 Agent 编写语义片段、执行 `--strict` 编译并人工复核 `--qa` 审片图的标准流程。
  - [`CATALOG.md`](./skills/html-doc-kit/CATALOG.md) — 自动生成的组件目录与用法契约（通过 `python3 scripts/build_page.py --gen-catalog` 同步）。

接入后，AI Coding Agent 会自动改写受控语义片段而非手写 CSS，并在交付前跑通严格 Lint 与 4 格视觉 QA。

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

## 刻意不做什么（v0.1 Non-Goals）

为了保持小巧、克制与可预测，HTML Doc Kit 明确拒绝以下方向：

- **不做主题市场** — 只维护一套高可读性设计系统（提供 `indigo`、`emerald`、`slate` 三种强调色），不提供无止境的换肤开关。
- **不做所见即所得编辑器** — 片段就是纯文本语义 HTML，天然适合人类与 AI Coding Agent 协作，并用 Git 进行版本管理。
- **不做 PDF / PPT / DOCX 导出地狱** — 专注把交互式单文件网页文档做到极致。

---

## 开源协议

MIT — 详见 [LICENSE](./LICENSE)。
