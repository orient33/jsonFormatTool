# Repository Guidelines

## Project Structure & Module Organization

This repository is a small Tauri desktop app for JSON formatting. The frontend lives at the root and in `src/`: `index.html` is the entry page, `src/main.js` contains browser behavior, and `src/style.css` contains styling. The Tauri/Rust shell lives in `src-tauri/`, with Rust code in `src-tauri/src/main.rs`, configuration in `src-tauri/tauri.conf.json`, permissions in `src-tauri/capabilities/`, and icons in `src-tauri/icons/`. Generated files are placed in `dist/`; do not edit them unless the change is release-related.

## Build, Test, and Development Commands

- `npm run dev`: starts the Tauri development app with live local iteration.
- `npm run build`: builds the production Tauri application bundle.
- `npm run tauri -- <args>`: runs arbitrary Tauri CLI commands through Cargo, for example `npm run tauri -- info`.
- `npm run copy-frontend`: copies `index.html` and `src/` into `dist/` for packaging workflows.
- `./build_deb.sh`: runs the project’s Debian package build script when preparing Linux packages.

Run commands from the repository root unless a tool specifically requires `src-tauri/` as the working directory.

## Coding Style & Naming Conventions

Use dependency-light JavaScript and CSS. Prefer `const` and `let`, descriptive function names, and camelCase JavaScript identifiers. Keep DOM selectors and event handlers close to related behavior in `src/main.js`. Use 2-space indentation for HTML, CSS, and JavaScript. For Rust under `src-tauri/`, run `cargo fmt` and use snake_case for functions and modules.

## Testing Guidelines

No automated test suite is currently defined in `package.json`. Validate changes manually with `npm run dev`, especially JSON parsing, formatting, error display, and copy/paste behavior. For Rust-side changes, run `cd src-tauri && cargo check` before building. If tests are added later, place frontend tests near `src/` and Rust tests beside the relevant Rust modules or in `src-tauri/tests/`.

## Commit & Pull Request Guidelines

This working tree does not include Git history, so use concise, imperative commit messages such as `Add JSON validation error state`. Keep commits focused on one logical change. Pull requests should include a summary, verification steps, linked issues when applicable, and screenshots or recordings for UI changes.

## Agent-Specific Instructions

Make minimal, targeted edits. Do not modify `dist/` or `src-tauri/target/` unless packaging output is part of the requested task. Prefer fixing the source files in `index.html`, `src/`, or `src-tauri/` and then rebuilding generated artifacts when needed.
