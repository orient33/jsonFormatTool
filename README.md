# JSON 格式化工具

一个面向 Ubuntu 桌面的 JSON 格式化工具，基于 Tauri v2 构建，前端使用原生 HTML/CSS/JavaScript，后端使用 Rust。应用支持 JSON 格式化、压缩、校验、转义、树形查看、折叠展开和关键词搜索，并可打包为 Debian `.deb` 安装包。

## 功能特性

- JSON 格式化：支持 1、2、4、8 空格缩进。
- JSON 压缩：去除多余空白，生成紧凑 JSON。
- JSON 校验：检测输入内容是否为合法 JSON。
- 转义与反转义：支持字符串 JSON 转义和反转义。
- 树形视图：对象和数组支持单节点折叠/展开，也支持全部折叠/全部展开。
- 输出搜索：支持按 key 或 value 搜索，高亮关键词，显示 `当前/总数`，并可跳转上一个/下一个。
- 文本视图：保留格式化后的原始文本输出，便于复制和保存。
- 文件操作：支持打开本地 `.json/.txt` 文件、复制输出、保存格式化结果。

## 快捷键

- `Ctrl+Enter`：格式化当前输入内容。
- `Ctrl+F`：打开右侧输出搜索栏。
- `Enter`：跳转到下一个搜索结果。
- `Shift+Enter`：跳转到上一个搜索结果。
- `Esc`：关闭搜索栏。

## 项目结构

```text
.
├── index.html                 # 应用主页面
├── src/
│   ├── main.js                # 前端交互逻辑：格式化、树形展示、搜索、文件操作等
│   └── style.css              # 应用样式
├── src-tauri/
│   ├── src/main.rs            # Rust/Tauri 后端入口和 JSON 处理命令
│   ├── tauri.conf.json        # Tauri 窗口、构建、打包配置
│   ├── capabilities/          # Tauri 权限配置
│   └── icons/                 # 应用图标
├── dist/                      # 前端构建产物目录，由脚本生成
├── package.json               # npm 脚本
├── build_deb.sh               # Debian 包构建脚本
└── AGENTS.md                  # 仓库贡献与代理工作指南
```

## 环境要求

- Ubuntu 或兼容 Debian 系 Linux。
- Node.js / npm。
- Rust 工具链。
- Tauri v2 CLI：`cargo install tauri-cli --version '^2'`。
- Tauri Linux 依赖，例如 WebKitGTK、GTK、AppIndicator 等。具体依赖可参考 Tauri 官方 Linux 环境说明。

## 开发运行

在仓库根目录执行：

```bash
npm run dev
```

该命令会先执行 `npm run copy-frontend`，将 `index.html` 和 `src/` 同步到 `dist/`，然后启动 Tauri 开发窗口。

## 构建 deb 安装包

推荐直接执行：

```bash
./build_deb.sh
```

也可以手动执行：

```bash
npm run copy-frontend
cargo tauri build --bundles deb
```

构建完成后，`.deb` 文件位于：

```text
src-tauri/target/release/bundle/deb/
```

安装示例：

```bash
sudo dpkg -i src-tauri/target/release/bundle/deb/JSON-Format-Tool_*.deb
```

## 常用命令

- `npm run copy-frontend`：同步前端资源到 `dist/`。
- `npm run dev`：启动 Tauri 开发模式。
- `npm run build`：构建生产版本。
- `npm run tauri -- info`：查看 Tauri 环境信息。
- `cd src-tauri && cargo check`：检查 Rust 后端代码。

## 开发说明

- 优先修改源码文件：`index.html`、`src/`、`src-tauri/`。
- 不建议直接修改 `dist/` 或 `src-tauri/target/`，它们属于生成产物。
- 修改前端源码后，如需运行或打包，请执行 `npm run copy-frontend` 同步到 `dist/`。
- 当前项目没有自动化测试脚本，UI 交互变更建议通过 `npm run dev` 手动验证。

## License

本项目使用 MIT License，详见 `LICENSE`。
