# html-doc-kit 长期升级、改造与新组件调研方案（EVOLUTION SOP）

> 本文档定义 `html-doc-kit` 作为长期资产仓的 **4 类标准变更流程**、**准入红线** 与 **回归验证清单**。
> 目标：让模板与组件库可以持续生长、迭代升级，同时绝不退回「样式漂移 / 存量页面炸裂 / Skill 过时」的老路。

---

## 1. 四类变更场景总览

| 变更类型 | 触发时机 | 是否破坏存量页面 | 核心入口 |
|---|---|---|---|
| **A. 调研并新增组件** | 某类视觉块在 ≥2 篇页面有复用价值，经原型评审后想长期沉淀 | 否（增量独立文件） | `components/<name>.css` |
| **B. 新增页面模板** | 页面**宏观布局骨架**变化（如周报 Deck、选型打分矩阵、Bento 看板） | 否（新增骨架） | `templates/<name>.html` |
| **C. 底座升级与改造** | 调优 `tokens.css` 配色/排版、增强 `core.js`、升级 `build_page.py` 能力 | 需回归存量 `_src/` | `tokens.css` / `core.js` / `scripts/build_page.py` |
| **D. 架构/重能力评估** | 需引入交互图表、复杂拓扑或新交互原语时 | 可能增大产物体积 | 先评估边界，守住轻量自包含基线 |

---

## 2. 场景 A：调研并新增组件（5 步标准流）

### 准入门槛（防组件池膨胀）
- **入库**：在 ≥2 篇文档中可复用，语义清晰、结构稳定（如 `timeline`、`bento`、`scorecard`、`bar-chart`、`changelog`）。
- **不入库**：只在一篇文章里出现的特例架构 SVG 或一次性排版，直接留在当篇 `*.frag.html` 内联 SVG 中。

### 执行步骤
1. **选品与调研（Human-in-the-Loop）**
   - 先在 `examples/` 做最小孤立原型并对比浅色/深色两态，由维护者肉眼拍板款式；
   - 借鉴外部设计系统或组件模式时，仅提取结构与交互范式，不直接粘贴带硬编码颜色或全局样式的代码。
2. **去冲突与 Token 标准化**
   - 删除所有硬编码 hex 颜色、字体栈、裸标签全局选择器（严禁 `button {}`、`table {}`、`body {}`）；
   - 全部替换为 `tokens.css` 变量（`--bg` / `--surface` / `--subtle` / `--ink*` / `--line` / `--accent*` / 语义四色）；
   - 过 L0 Anti-Slop 护栏：单视图限一主色、数字列用 `tabular-nums`、动画只动 `transform`/`opacity` 且 ≤200ms、遵守 `prefers-reduced-motion`。
3. **独立文件落盘**
   - 新建 `components/<name>.css`，顶部必填 4 项元数据注释（`build_page.py` 自动读取）：
     ```css
     /*
     @component <name>
     @summary 一句话说明用途与适用场景
     @triggers .<primary-class>, <optional-attr>
     @example <最小可复制 HTML 片段>
     */
     ```
   - 触发类名不得与已有组件冲突；如确需极简 JS 能力，统一收口到 `core.js`（必须做到目标 DOM 不存在时零报错、零副作用）。
4. **样板实测与自动刷新目录**
   - 在 `examples/` 补充演示片段并编译验收（检视浅色、深色、移动端窄屏三态）；
   - 运行目录刷新命令，自动同步 `skills/html-doc-kit/CATALOG.md`：
     ```bash
     python3 scripts/build_page.py --gen-catalog
     ```
5. **独立提交，全端热生效**
   - `git commit -m "feat(component): add <name> component"`；各 Agent 端通过软链或技能目录挂载 `skills/html-doc-kit`，提交后即可热生效。

---

## 3. 场景 B：新增页面模板（4 步标准流）

1. **确认是“骨架级”变化**：只有宏观布局变化（如 `deck.html` 演示卡片、`compare.html` 横向打分、`dashboard.html` Bento 看板）才建新模板；局部样式调整请走场景 A。
2. **基于规范创建骨架**：
   - 复制 `templates/doc.html` 为起点，保留标准占位符（`{{title}}`、`{{lang}}`、`{{accent}}`、`{{theme_key}}`、`{{eyebrow_meta}}`、`{{toc_heading}}`、`{{theme_label}}`、`{{theme_toggle_aria}}`、`{{css}}`、`{{body}}`、`{{js}}`）；
   - 保留 `data-theme-toggle` 亮暗切换按钮；
   - 模板专属样式统一加 `.tpl-<name>-*` 命名空间前缀，避免污染组件类名；
   - 顶部写清 `name` / `summary` / `best_for` 注释。
3. **配最小演示片段**：新建 `examples/<name>-demo.frag.html`，运行 `build_page.py` 编译验收。
4. **刷新目录并提交**：跑 `--gen-catalog` → `git commit -m "feat(template): add <name> template"`。

---

## 4. 场景 C：底座升级与存量改造（兼容性铁律）

### 4.1 非破坏性升级（视觉微调 / 增强 `core.js` / 新增可选 CLI 参数）
1. 修改 `tokens.css` / `core.js` / `scripts/build_page.py`；
2. 跑全量样例 + 存量页面回归：
   ```bash
   python3 scripts/build_page.py --gen-catalog
   python3 scripts/build_page.py --in examples/doc-demo.frag.html --out examples/doc-demo.html --qa
   python3 scripts/build_page.py --in examples/map-demo.frag.html --out examples/map-demo.html --qa
   python3 scripts/build_page.py --rebuild-all --src-dir <your-src-dir> --out-dir <your-out-dir>
   ```
3. 抽查 `--qa` 产出的四格审片图（浅色 / 滚动中段 / 深色 / 移动端 390px），确认零样式回归后提交。

### 4.2 破坏性改造（重命名已有类名 / 废弃旧组件 / 改动元数据契约）
1. **先开分支**：`git checkout -b refactor/<topic>`，不要在 `main` 上直接硬改；
2. **保留一个周期的别名兼容层**（如 `.old-card, .new-card { ... }`）或在 `build_page.py` 给出明确弃用告警；
3. 同步迁移 `examples/` 与存量片段目录并跑 `--rebuild-all` 全绿；
4. 合并 `main` 前打版本 tag（如 `git tag v0.2.0`），确保任意时刻可秒级回滚。

---

## 5. 场景 D：进阶能力与外部灵感评估红线

- **守住两条核心底线**：
  1. 产出的 `.html` 必须保持 **100% 离线自包含单文件**（不依赖易挂的外部 CDN，外发同事双击即看）；
  2. 常规 `doc` / `map` 页面保持轻量（典型含内联 `core.js` 与主题皮肤约 75~98 KB，零外链），不为极少数重页面拖累全部常规页面。
- **图表需求分级处理**：
  - 简单对比/占比/进度 → 优先沉淀纯 CSS 或轻量 SVG 组件（零额外依赖）；
  - 真正高频需要复杂交互折线/散点图时 → 单独做新模板或可插拔本地脚本组件，仅在片段显式声明时才按需内联。

---

## 6. 每次提交前的 5 项必检清单（Release Checklist）

- [ ] 所有组件/模板/主题/脚本均只修改唯一数据源 `skills/html-doc-kit/`，已运行 `python3 scripts/build_page.py --gen-catalog` 并确认 `CATALOG.md` 零漂移（`v0.4.0` 起已取消双份镜像）
- [ ] `examples/*.frag.html` 全部编译通过且 `python3 tests/run_fixtures.py --with-qa` 全绿（含 14 页动态构建展厅 E2E 与在线主题切换器验证）
- [ ] 负例校验有效（片段含 `<style>` / `<script>` / `onclick=` 时 `--check` 返回非 0）
- [ ] 存量片段 `--rebuild-all` 全绿，亮暗切换与 `localStorage` 持久化正常
- [ ] 提交信息使用规范前缀（`feat(component):` / `feat(template):` / `refactor(core):` / `docs:`）
