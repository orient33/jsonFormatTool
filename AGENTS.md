# Repository Guidelines

## 项目结构与文件用途

这是一个用于 JSON 格式化的 Tauri 桌面应用，前端使用原生 HTML/CSS/JavaScript，桌面壳与系统能力由 Rust/Tauri 提供。

- `index.html`：应用主页面，定义左右面板、工具栏、搜索栏和按钮结构。
- `src/`：前端源码目录；`src/main.js` 负责 JSON 格式化、树形展示、搜索、过滤、删除、缓存等交互逻辑；`src/style.css` 负责界面样式。
- `src-tauri/`：Tauri 后端与打包配置目录；`src-tauri/src/main.rs` 是 Rust 入口；`src-tauri/tauri.conf.json` 配置窗口、构建和打包；`src-tauri/capabilities/` 配置权限；`src-tauri/icons/` 存放应用图标。
- `package.json`：定义开发、构建和复制前端资源的 npm 脚本。
- `build_deb.sh`：Linux Debian 包构建脚本。
- `dist/`：构建/运行前复制出的前端产物，属于生成目录，不应直接修改。
- `.gitignore`：声明依赖、构建产物、日志和编辑器文件的忽略规则。
- `AGENTS.md`：本文件，给贡献者和自动化代理提供仓库工作指南。

## 构建、测试与开发命令

- `npm run dev`：复制前端资源并启动 Tauri 开发应用。
- `npm run build`：构建生产版 Tauri 应用包。
- `npm run tauri -- <args>`：执行 Tauri CLI 命令，例如 `npm run tauri -- info`。
- `npm run copy-frontend`：将 `index.html` 和 `src/` 复制到 `dist/`。
- `./build_deb.sh`：构建 Debian 安装包。

默认在仓库根目录执行命令；Rust 检查可进入 `src-tauri/` 后执行 `cargo check`。

## 代码风格与命名约定

HTML、CSS、JavaScript 使用 2 空格缩进。JavaScript 优先使用 `const`/`let`，变量和函数使用 camelCase，函数名应描述具体行为。DOM 查询、事件绑定和相关业务逻辑尽量放在相近位置。Rust 代码遵循标准 `cargo fmt` 格式，函数和模块使用 snake_case。

## 测试与验证

当前 `package.json` 未定义自动化测试。修改前端交互后，请使用 `npm run dev` 手动验证 JSON 格式化、树形展开、搜索、过滤、删除、复制、粘贴和缓存行为。修改 Rust/Tauri 配置或后端逻辑后，至少运行 `cd src-tauri && cargo check`。

## 提交与 Pull Request 规范

提交信息使用简短祈使句，例如 `Add JSON filter action`。每个提交只包含一个逻辑变更。Pull Request 应包含变更摘要、验证步骤、关联 issue；涉及 UI 的改动请附截图或录屏。

## 代理工作注意事项

优先修改源码文件：`index.html`、`src/`、`src-tauri/`。不要直接修改 `dist/`、`src-tauri/target/` 或 `src-tauri/gen/`，除非任务明确要求处理生成产物。修改源码后如需运行应用或打包，可执行 `npm run copy-frontend` 同步生成目录。
