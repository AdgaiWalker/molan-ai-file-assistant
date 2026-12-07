# 墨览 AI 文件助手

跨手机与电脑的文件阅读、收集、转换和 AI 使用工具。手机端首先解决收到文件后的阅读问题，再把用户主动收集的文件同步到电脑，转换为 AI 可读内容，并让处理结果回到手机。完整产品与技术方向见 [PRD.md](PRD.md)。

## 快速开始：独立 CLI（`molan convert` 与 MCP）

如果只想在本地把文件转为 AI 可读 Markdown，或通过 CLI / MCP 把授权文件接入 AI Agent，**无需安装 Android SDK、Xcode、Electron 或 PostgreSQL**，只需 Node.js `>=22`。

```bash
cd desktop/cli
npm ci
npm run build

# 1. 检查运行环境与格式支持
node dist/index.js check

# 2. 直接转换（PDF / XLSX / CSV / JSON / MD 内置解析，无需安装 Pandoc）
node dist/index.js convert test-fixtures/sample.pdf --to md --out ./tmp-out --json
node dist/index.js convert test-fixtures/sample.xlsx --to md --out ./tmp-out --json
node dist/index.js convert test-fixtures/sample.csv --to md --out ./tmp-out --json
node dist/index.js convert test-fixtures/sample.json --to md --out ./tmp-out --json

# 3. 批量转换目录（自动跳过 --out 输出目录，单文件失败隔离）
node dist/index.js convert test-fixtures --batch --to md --out ./tmp-out --json
```

### 安装为全局 `molan` 命令

```bash
cd desktop/cli
npm run pack:dist
npm install -g ./dist/molan-cli-1.0.0.tgz

molan --help
molan convert ./report.pdf --to md --json
```

### DOCX / PPTX 转换（可选 Pandoc）

- **内置免依赖格式**：`pdf`、`xlsx`、`csv`、`json`、`md` 开箱即用。
- **Pandoc 增强格式**：`docx`、`pptx` 以及 `md → docx` 复用系统 PATH 中的 `pandoc`，或运行：

```bash
python3 scripts/download_pandoc.py
```

脚本会识别当前平台（Windows x64 / macOS ARM64 / macOS x64），校验官方 SHA256 后将可执行文件写入 `desktop/resources/`（桌面端与 CLI 自动优先检测该路径，也可通过环境变量 `PANDOC_PATH` 指定）。

### 本地收件箱与 MCP 服务器

```bash
# 离线本地 AI 文件收件箱（默认目录 ~/.molan/cloud，可通过 MOLAN_CLOUD_DIR 覆盖）
node dist/index.js push ./notes.md --json
node dist/index.js pull --json
node dist/index.js read <id或标题> --json

# 真实同步收件箱授权、读写与结果回流
node dist/index.js push ./notes.md --source synced --sync-root ./sync-inbox --json
node dist/index.js authorize <文档ID> --source synced --sync-root ./sync-inbox --json
node dist/index.js read <文档ID> --source synced --sync-root ./sync-inbox --json

# 启动 stdio MCP 服务器（提供 list_documents / read_document / search_documents / get_document_versions / write_result）
node dist/index.js mcp --sync-root ./sync-inbox
```

## 项目结构

- `contracts/`：跨 Android、iOS、桌面、CLI 与后端的版本化 JSON Schema、参考逻辑和契约测试（详见 [contracts/README.md](contracts/README.md)）。
- `desktop/cli/`：独立命令行工具（`molan convert` / 收件箱读写 / stdio MCP 服务器），支持一键打包分发。
- `desktop/`：Electron + Vite + React AI 文件工作台，提供跨端收件箱、阅读、转换和提示词快贴。
- `server/`：基于 Node.js + PostgreSQL（本地开发支持 PGlite）的跨端同步服务（详见 [server/README.md](server/README.md)）。
- `native/`：Android（Kotlin + Compose）与 iOS（Swift + SwiftUI）原生阅读与收集应用，以及共享契约核心。
- `fixtures/` 与 `desktop/cli/test-fixtures/`：跨端固定验收样例与 SHA256 清单（详见 [desktop/cli/test-fixtures/README.md](desktop/cli/test-fixtures/README.md)）。
- `scripts/`：Pandoc 下载、契约/TODO 一致性检查以及外部验收批次模板脚本。

## 产品与开发文档

- [PRD.md](PRD.md)：产品、业务流程、架构与技术栈的唯一事实源。
- [TODO.md](TODO.md)：本地可执行开发任务与阶段门记录。
- [CONTRIBUTING.md](CONTRIBUTING.md)：协作与提交流程说明。
- [docs/market-research.md](docs/market-research.md)：国内 AI 使用与产品机会调研。
- [docs/design/v2-validation-batches.md](docs/design/v2-validation-batches.md)：跨端外部验收批次与预检脚本说明。

## 常用模块命令

### 跨端核心契约（`contracts/`）

```bash
cd contracts
npm test
npm run check
```

### 独立 CLI（`desktop/cli/`）

```bash
cd desktop/cli
npm ci
npm run typecheck
npm run build
npm test
npm run pack:dist
```

### 桌面端 GUI（`desktop/`）

```bash
cd desktop
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

### 同步服务（`server/`）

```bash
cd server
corepack pnpm install --frozen-lockfile
corepack pnpm run typecheck
corepack pnpm test
```

### 原生 Android / iOS（`native/`）

```bash
# Android 与共享核心
cd native
./gradlew :shared:allTests :androidApp:assembleDebug :androidApp:testDebugUnitTest

# iOS 模拟器构建（macOS）
xcodebuild \
  -project native/iosApp/Molan.xcodeproj \
  -scheme Molan \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath native/iosApp/build/ios-simulator \
  CODE_SIGNING_ALLOWED=NO \
  build
```

### 仓库自检与外部验收脚本

```bash
node scripts/todo_consistency_check.mjs
node --test scripts/v2_validation_report.test.mjs
python3 -m unittest scripts/test_download_pandoc.py
# 外部批次预检（因官网已拆分为独立仓库，G-007 项会提示 evidence: site missing）
node scripts/v2_validation_preflight.mjs
```

更多外部批次模板、身份回写与演练脚本见 [docs/design/v2-validation-batches.md](docs/design/v2-validation-batches.md)。

## CI 验收

GitHub Actions（[.github/workflows/ci.yml](.github/workflows/ci.yml)）在推送到 `main` 及 PR 时自动运行：

- `contracts`：`contracts/` 的 `npm test` + `npm run check`，以及仓库脚本自检
- `desktop-cli`（Ubuntu + Windows）：`npm ci`、`npm run typecheck`、`npm run build`、`npm test`、`npm run pack:dist`
- `sync-server`（PostgreSQL 18.4）：`server/` 的 `typecheck` 与完整同步集成测试
- `desktop`（Windows）：`npm ci`、`npm run typecheck`、`npm test`、`npm run build`
- `native-android`：`./gradlew :shared:allTests :androidApp:assembleDebug :androidApp:testDebugUnitTest`
- `native-ios`：`xcodebuild ... build`（iOS Simulator 无签名构建）

## 边界

- 不读取或提交 `config.json`，其中含个人凭据。
- 不把 `school_sdk (1).exe`、`analyze_exe.py`、`hello_tool.py` 当作本项目功能。
- `build/`、`dist/`、`logs/`、`.expo/`、`out/`、`release/` 是生成产物，不手工编辑。
