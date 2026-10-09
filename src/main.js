const { invoke } = window.__TAURI__.core;

const inputArea = document.getElementById("input-area");
const outputArea = document.getElementById("output-area");
const treeView = document.getElementById("tree-view");
const formatBtn = document.getElementById("format-btn");
const minifyBtn = document.getElementById("minify-btn");
const validateBtn = document.getElementById("validate-btn");
const escapeBtn = document.getElementById("escape-btn");
const unescapeBtn = document.getElementById("unescape-btn");
const swapBtn = document.getElementById("swap-btn");
const clearBtn = document.getElementById("clear-btn");
const pasteBtn = document.getElementById("paste-btn");
const copyBtn = document.getElementById("copy-btn");
const saveBtn = document.getElementById("save-btn");
const openFileBtn = document.getElementById("open-file-btn");
const fileInput = document.getElementById("file-input");
const inputSourceSelect = document.getElementById("input-source-select");
const inputSourceField = document.getElementById("input-source-field");
const loadSourceBtn = document.getElementById("load-source-btn");
const indentSelect = document.getElementById("indent-select");
const statsDiv = document.getElementById("stats");
const messageDiv = document.getElementById("message");
const viewTreeBtn = document.getElementById("view-tree-btn");
const viewTextBtn = document.getElementById("view-text-btn");
const foldAllBtn = document.getElementById("fold-all-btn");
const expandAllBtn = document.getElementById("expand-all-btn");
const searchBar = document.getElementById("search-bar");
const searchInput = document.getElementById("search-input");
const searchCount = document.getElementById("search-count");
const searchPrev = document.getElementById("search-prev");
const searchNext = document.getElementById("search-next");
const filterMatchesBtn = document.getElementById("filter-matches-btn");
const deleteMatchesBtn = document.getElementById("delete-matches-btn");
const searchClose = document.getElementById("search-close");
const inputWrapToggle = document.getElementById("input-wrap-toggle");

const INPUT_CACHE_KEY = "json-format.input-cache";

function loadInputCache() {
  try {
    const cachedInput = localStorage.getItem(INPUT_CACHE_KEY);
    if (cachedInput !== null) {
      inputArea.value = cachedInput;
    }
  } catch (_) {}
}

function saveInputCache() {
  try {
    localStorage.setItem(INPUT_CACHE_KEY, inputArea.value);
  } catch (_) {}
}

inputArea.addEventListener("input", saveInputCache);

function setInputText(text) {
  inputArea.value = text;
  saveInputCache();
}

function updateInputSourceControls() {
  const source = inputSourceSelect.value;
  const isText = source === "text";
  inputSourceField.classList.toggle("hidden", isText);
  loadSourceBtn.classList.toggle("hidden", isText);
  if (source === "command") {
    inputSourceField.placeholder = "输入命令，例如：cat data.json";
    loadSourceBtn.textContent = "执行";
  } else if (source === "url") {
    inputSourceField.placeholder = "输入 http/https URL";
    loadSourceBtn.textContent = "请求";
  }
}

inputSourceSelect.addEventListener("change", updateInputSourceControls);

// --- View mode ---
let currentView = "tree";

function setViewMode(mode) {
  currentView = mode;
  if (mode === "tree") {
    viewTreeBtn.classList.add("active");
    viewTextBtn.classList.remove("active");
    treeView.classList.remove("hidden");
    outputArea.classList.add("hidden");
  } else {
    viewTextBtn.classList.add("active");
    viewTreeBtn.classList.remove("active");
    outputArea.classList.remove("hidden");
    treeView.classList.add("hidden");
  }
  // Re-run search on view switch
  if (!searchBar.classList.contains("hidden") && searchInput.value.trim()) {
    doSearch();
  }
}

viewTreeBtn.addEventListener("click", () => setViewMode("tree"));
viewTextBtn.addEventListener("click", () => setViewMode("text"));

// --- Config ---
let config = { indent: 2, auto_format: true };

async function loadConfig() {
  try {
    config = await invoke("load_config");
    indentSelect.value = String(config.indent || 2);
    if (config.input_wrap !== false) {
      inputWrapToggle.checked = true;
    } else {
      inputWrapToggle.checked = false;
    }
    applyInputWrap();
  } catch (_) {}
}

async function saveConfig() {
  config.indent = parseInt(indentSelect.value) || 2;
  config.input_wrap = inputWrapToggle.checked;
  try {
    await invoke("save_config", { config });
  } catch (_) {}
}

function applyInputWrap() {
  inputArea.classList.toggle("no-wrap", !inputWrapToggle.checked);
}

indentSelect.addEventListener("change", saveConfig);

inputWrapToggle.addEventListener("change", () => {
  applyInputWrap();
  saveConfig();
});

// --- Message helpers ---
let messageTimer = null;
function showMessage(text, type = "info") {
  messageDiv.textContent = text;
  messageDiv.className = "message " + type;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    messageDiv.textContent = "";
    messageDiv.className = "message";
  }, 4000);
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

function renderStats(stats) {
  let html = "";
  if (stats.keys > 0) {
    html += `<span class="stat-item"><span class="stat-label">键</span><span class="stat-value">${stats.keys}</span></span>`;
  }
  if (stats.arrays > 0) {
    html += `<span class="stat-item"><span class="stat-label">数组</span><span class="stat-value">${stats.arrays}</span></span>`;
  }
  if (stats.objects > 0) {
    html += `<span class="stat-item"><span class="stat-label">对象</span><span class="stat-value">${stats.objects}</span></span>`;
  }
  if (stats.depth > 0) {
    html += `<span class="stat-item"><span class="stat-label">深度</span><span class="stat-value">${stats.depth}</span></span>`;
  }
  if (stats.size_original > 0) {
    html += `<span class="stat-item"><span class="stat-label">输入</span><span class="stat-value">${formatBytes(stats.size_original)}</span></span>`;
  }
  if (stats.size_output > 0 && stats.size_output !== stats.size_original) {
    const ratio = ((stats.size_output / stats.size_original) * 100).toFixed(1);
    const cls = stats.size_output < stats.size_original ? "shrink" : "grow";
    html += `<span class="stat-item"><span class="stat-label">输出</span><span class="stat-value">${formatBytes(stats.size_output)}</span></span>`;
    html += `<span class="size-bar"><span class="bar"><span class="bar-fill ${cls}" style="width:${Math.min(ratio, 100)}%"></span></span><span class="stat-value">${ratio}%</span></span>`;
  }
  statsDiv.innerHTML = html;
}

// --- Tree view rendering ---
function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderTree(value, key, isLast) {
  const comma = isLast ? "" : '<span class="tree-comma">,</span>';

  if (value === null) {
    return `<div class="tree-leaf">${key ? `<span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span>` : ""}<span class="tree-null">null</span>${comma}</div>`;
  }

  if (typeof value === "boolean") {
    return `<div class="tree-leaf">${key ? `<span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span>` : ""}<span class="tree-boolean">${value}</span>${comma}</div>`;
  }

  if (typeof value === "number") {
    return `<div class="tree-leaf">${key ? `<span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span>` : ""}<span class="tree-number">${value}</span>${comma}</div>`;
  }

  if (typeof value === "string") {
    const display = value.length > 200 ? value.substring(0, 200) + "…" : value;
    return `<div class="tree-leaf">${key ? `<span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span>` : ""}<span class="tree-string">"${escapeHtml(display)}"</span>${comma}</div>`;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return `<div class="tree-leaf">${key ? `<span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span>` : ""}<span class="tree-bracket">[]</span>${comma}</div>`;
    }
    let children = "";
    for (let i = 0; i < value.length; i++) {
      children += renderTree(value[i], null, i === value.length - 1);
    }
    const summary = key
      ? `<summary><span class="tree-toggle">▶</span><span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span><span class="tree-bracket">[</span><span class="tree-ellipsis"> … </span><span class="tree-count">${value.length} items</span><span class="tree-bracket">]</span></summary>`
      : `<summary><span class="tree-toggle">▶</span><span class="tree-bracket">[</span><span class="tree-ellipsis"> … </span><span class="tree-count">${value.length} items</span><span class="tree-bracket">]</span></summary>`;
    return `<details open>${summary}<div class="tree-content">${children}</div><div><span class="tree-bracket">]</span>${comma}</div></details>`;
  }

  if (typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      return `<div class="tree-leaf">${key ? `<span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span>` : ""}<span class="tree-bracket">{}</span>${comma}</div>`;
    }
    let children = "";
    for (let i = 0; i < entries.length; i++) {
      children += renderTree(entries[i][1], entries[i][0], i === entries.length - 1);
    }
    const summary = key
      ? `<summary><span class="tree-toggle">▶</span><span class="tree-key">"${escapeHtml(key)}"</span><span class="tree-colon">: </span><span class="tree-bracket">{</span><span class="tree-ellipsis"> … </span><span class="tree-count">${entries.length} keys</span><span class="tree-bracket">}</span></summary>`
      : `<summary><span class="tree-toggle">▶</span><span class="tree-bracket">{</span><span class="tree-ellipsis"> … </span><span class="tree-count">${entries.length} keys</span><span class="tree-bracket">}</span></summary>`;
    return `<details open>${summary}<div class="tree-content">${children}</div><div><span class="tree-bracket">}</span>${comma}</div></details>`;
  }

  return `<div class="tree-leaf">${escapeHtml(String(value))}${comma}</div>`;
}

function renderTreeFromOutput(jsonStr) {
  try {
    const value = JSON.parse(jsonStr);
    treeView.innerHTML = renderTree(value, null, true);
  } catch (_) {
    treeView.innerHTML = `<div style="color:#f38ba8">无法解析为树形视图</div>`;
  }
}

// Fold / Expand all
foldAllBtn.addEventListener("click", () => {
  treeView.querySelectorAll("details").forEach(d => d.removeAttribute("open"));
});

expandAllBtn.addEventListener("click", () => {
  treeView.querySelectorAll("details").forEach(d => d.setAttribute("open", ""));
});

// ============================================================
// --- Search ---
// ============================================================
let searchMatches = [];     // tree: array of <mark> elements; text: array of {start, end}
let searchCurrentIdx = -1;

// Open search bar
function openSearch() {
  searchBar.classList.remove("hidden");
  searchInput.focus();
  searchInput.select();
}

// Close search bar
function closeSearch() {
  searchBar.classList.add("hidden");
  clearHighlights();
  searchInput.value = "";
  searchCount.textContent = "";
  searchMatches = [];
  searchCurrentIdx = -1;
}

searchClose.addEventListener("click", closeSearch);

// Ctrl+F opens search
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "f") {
    // Only intercept if focus is in the output panel area
    e.preventDefault();
    openSearch();
  }
  if (e.key === "Escape" && !searchBar.classList.contains("hidden")) {
    closeSearch();
  }
});

// Debounce search
let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(doSearch, 150);
});

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (e.shiftKey) {
      goToPrev();
    } else {
      goToNext();
    }
  }
});

searchNext.addEventListener("click", goToNext);
searchPrev.addEventListener("click", goToPrev);
filterMatchesBtn.addEventListener("click", filterMatchedKeyNodes);
deleteMatchesBtn.addEventListener("click", deleteMatchedKeyNodes);

function getActiveJsonText() {
  return outputArea.value || inputArea.value;
}

function getSearchJsonText() {
  return outputArea.value || inputArea.value;
}

function stringifyWithCurrentIndent(value) {
  const indent = parseInt(indentSelect.value) || 2;
  return JSON.stringify(value, null, indent);
}

function countJsonStats(value) {
  const stats = { keys: 0, arrays: 0, objects: 0, depth: 0 };

  function walk(node, depth) {
    if (Array.isArray(node)) {
      stats.arrays += 1;
      stats.depth = Math.max(stats.depth, depth);
      node.forEach(item => walk(item, depth + 1));
      return;
    }

    if (node && typeof node === "object") {
      const keys = Object.keys(node);
      stats.objects += 1;
      stats.keys += keys.length;
      stats.depth = Math.max(stats.depth, depth);
      keys.forEach(key => walk(node[key], depth + 1));
    }
  }

  walk(value, 1);
  return stats;
}

function applyJsonOutput(value, originalSize) {
  const output = stringifyWithCurrentIndent(value);
  inputArea.value = output;
  outputArea.value = output;
  saveInputCache();
  renderTreeFromOutput(output);
  renderStats({
    ...countJsonStats(value),
    size_original: originalSize,
    size_output: new Blob([output]).size,
  });
  if (!searchBar.classList.contains("hidden") && searchInput.value.trim()) {
    doSearch();
  }
}

function valueContainsQuery(value, normalizedQuery) {
  if (value === null || value === undefined) return false;
  if (typeof value === "object") return false;
  return String(value).toLowerCase().includes(normalizedQuery);
}

function objectHasMatchingEntry(obj, normalizedQuery) {
  return Object.entries(obj).some(([key, value]) => {
    return key.toLowerCase().includes(normalizedQuery) || valueContainsQuery(value, normalizedQuery);
  });
}

function removeObjectsContainingKey(value, query) {
  let removed = 0;
  const normalizedQuery = query.toLowerCase();

  function walk(node, isRoot = false) {
    if (Array.isArray(node)) {
      const next = [];
      for (const item of node) {
        const result = walk(item);
        if (result.keep) next.push(result.value);
      }
      return { keep: true, value: next };
    }

    if (node && typeof node === "object") {
      if (objectHasMatchingEntry(node, normalizedQuery)) {
        removed += 1;
        return isRoot ? { keep: true, value: {} } : { keep: false };
      }

      const next = {};
      for (const [key, child] of Object.entries(node)) {
        const result = walk(child);
        if (result.keep) next[key] = result.value;
      }
      return { keep: true, value: next };
    }

    return { keep: true, value: node };
  }

  const result = walk(value, true);
  return { value: result.value, removed };
}

function filterObjectsContainingKey(value, query) {
  let matched = 0;
  const normalizedQuery = query.toLowerCase();

  function walk(node, isRoot = false) {
    if (Array.isArray(node)) {
      const next = [];
      for (const item of node) {
        const result = walk(item);
        if (result.keep) next.push(result.value);
      }
      return { keep: isRoot || next.length > 0, value: next };
    }

    if (node && typeof node === "object") {
      if (objectHasMatchingEntry(node, normalizedQuery)) {
        matched += 1;
        return { keep: true, value: node };
      }

      const next = {};
      for (const [key, child] of Object.entries(node)) {
        const result = walk(child);
        if (result.keep) next[key] = result.value;
      }
      return { keep: isRoot || Object.keys(next).length > 0, value: next };
    }

    return { keep: false };
  }

  const result = walk(value, true);
  return { value: result.value, matched };
}

function applyFilteredOutput(value, originalSize) {
  const output = stringifyWithCurrentIndent(value);
  outputArea.value = output;
  renderTreeFromOutput(output);
  renderStats({
    ...countJsonStats(value),
    size_original: originalSize,
    size_output: new Blob([output]).size,
  });
  setViewMode("tree");
  if (!searchBar.classList.contains("hidden") && searchInput.value.trim()) {
    doSearch();
  }
}

function filterMatchedKeyNodes() {
  const query = searchInput.value.trim();
  if (!query) {
    showMessage("请输入要过滤的字段名关键词", "error");
    return;
  }

  const source = getSearchJsonText();
  if (!source.trim()) {
    showMessage("没有可过滤的 JSON 内容", "error");
    return;
  }

  let value;
  try {
    value = JSON.parse(source);
  } catch (e) {
    showMessage("当前内容不是有效 JSON，无法过滤", "error");
    return;
  }

  const originalSize = new Blob([source]).size;
  const result = filterObjectsContainingKey(value, query);
  if (result.matched === 0) {
    showMessage("搜索命中了文本，但没有字段名或字段值包含该关键词的对象节点", "info");
    return;
  }

  applyFilteredOutput(result.value, originalSize);
  showMessage(`已过滤显示 ${result.matched} 个匹配节点`, "success");
}

function deleteMatchedKeyNodes() {
  const query = searchInput.value.trim();
  if (!query) {
    showMessage("请输入要删除的字段名关键词", "error");
    return;
  }

  const source = getSearchJsonText();
  if (!source.trim()) {
    showMessage("没有可删除的 JSON 内容", "error");
    return;
  }

  let value;
  try {
    value = JSON.parse(source);
  } catch (e) {
    showMessage("当前内容不是有效 JSON，无法删除", "error");
    return;
  }

  const originalSize = new Blob([source]).size;
  const result = removeObjectsContainingKey(value, query);
  if (result.removed === 0) {
    showMessage("搜索命中了文本，但没有字段名或字段值包含该关键词的对象节点", "info");
    return;
  }

  applyJsonOutput(result.value, originalSize);
  showMessage(`已删除 ${result.removed} 个匹配节点`, "success");
}

// --- Clear all highlights ---
function clearHighlights() {
  // Tree view: remove <mark> wrappers
  treeView.querySelectorAll("mark.search-highlight, mark.search-highlight-current").forEach(mark => {
    const parent = mark.parentNode;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  });
  // Text view: clear selection
  if (currentView === "text") {
    outputArea.setSelectionRange(0, 0);
  }
}

// --- Main search function ---
function doSearch() {
  clearHighlights();
  searchMatches = [];
  searchCurrentIdx = -1;

  const query = searchInput.value.trim().toLowerCase();
  if (!query) {
    searchCount.textContent = "";
    return;
  }

  if (currentView === "tree") {
    searchInTree(query);
  } else {
    searchInText(query);
  }

  if (searchMatches.length > 0) {
    searchCurrentIdx = 0;
    highlightCurrent();
  } else {
    searchCount.textContent = "无匹配";
  }
}

// --- Search in tree view ---
function searchInTree(query) {
  // Walk all text nodes inside treeView
  const walker = document.createTreeWalker(treeView, NodeFilter.SHOW_TEXT, null);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  for (const node of textNodes) {
    const text = node.textContent;
    const lower = text.toLowerCase();
    let idx = 0;
    const parts = [];

    while (true) {
      const pos = lower.indexOf(query, idx);
      if (pos === -1) break;
      parts.push({ start: pos, end: pos + query.length });
      idx = pos + 1;
    }

    if (parts.length === 0) continue;

    // Replace text node with highlighted spans
    const parent = node.parentNode;
    const frag = document.createDocumentFragment();
    let lastIdx = 0;

    for (const p of parts) {
      // Text before match
      if (p.start > lastIdx) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx, p.start)));
      }
      // The match
      const mark = document.createElement("mark");
      mark.className = "search-highlight";
      mark.textContent = text.slice(p.start, p.end);
      frag.appendChild(mark);
      searchMatches.push(mark);
      lastIdx = p.end;
    }

    // Text after last match
    if (lastIdx < text.length) {
      frag.appendChild(document.createTextNode(text.slice(lastIdx)));
    }

    parent.replaceChild(frag, node);
  }

  updateCount();
  // Auto-expand all details that contain matches
  for (const mark of searchMatches) {
    let el = mark.parentElement;
    while (el && el !== treeView) {
      if (el.tagName === "DETAILS" && !el.open) el.open = true;
      el = el.parentElement;
    }
  }
}

// --- Search in text view (textarea) ---
function searchInText(query) {
  const text = outputArea.value.toLowerCase();
  let idx = 0;
  while (true) {
    const pos = text.indexOf(query, idx);
    if (pos === -1) break;
    searchMatches.push({ start: pos, end: pos + query.length });
    idx = pos + 1;
  }
  updateCount();
}

// --- Update count display ---
function updateCount() {
  if (searchMatches.length === 0) {
    searchCount.textContent = "无匹配";
  } else {
    searchCount.textContent = `${searchCurrentIdx + 1} / ${searchMatches.length}`;
  }
}

// --- Highlight current match and scroll ---
function highlightCurrent() {
  if (searchMatches.length === 0) return;

  if (currentView === "tree") {
    // Remove previous current highlight
    treeView.querySelectorAll("mark.search-highlight-current").forEach(m => {
      m.className = "search-highlight";
    });
    const current = searchMatches[searchCurrentIdx];
    if (current) {
      current.className = "search-highlight-current";
      // Ensure parent details are open
      let el = current.parentElement;
      while (el && el !== treeView) {
        if (el.tagName === "DETAILS" && !el.open) el.open = true;
        el = el.parentElement;
      }
      current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  } else {
    // Text view: use textarea selection
    const match = searchMatches[searchCurrentIdx];
    if (match) {
      outputArea.focus();
      outputArea.setSelectionRange(match.start, match.end);
      // Scroll to selection: set selection then scroll
      // Use a trick: set scrollTop based on line number
      const textBefore = outputArea.value.substring(0, match.start);
      const lineNumber = textBefore.split("\n").length - 1;
      const lineHeight = parseFloat(getComputedStyle(outputArea).lineHeight) || 20;
      outputArea.scrollTop = lineNumber * lineHeight - outputArea.clientHeight / 3;
    }
  }
  updateCount();
}

function goToNext() {
  if (searchMatches.length === 0) return;
  searchCurrentIdx = (searchCurrentIdx + 1) % searchMatches.length;
  highlightCurrent();
}

function goToPrev() {
  if (searchMatches.length === 0) return;
  searchCurrentIdx = (searchCurrentIdx - 1 + searchMatches.length) % searchMatches.length;
  highlightCurrent();
}

// --- Result handling ---
function setResult(result) {
  if (result.success) {
    outputArea.value = result.output;
    renderStats(result.stats);
    renderTreeFromOutput(result.output);
    // Re-run search if search bar is open
    if (!searchBar.classList.contains("hidden") && searchInput.value.trim()) {
      doSearch();
    }
    if (result.output === "JSON 格式有效 ✓") {
      showMessage(result.output, "success");
    } else {
      showMessage("操作成功", "success");
    }
  } else {
    outputArea.value = "";
    treeView.innerHTML = "";
    statsDiv.innerHTML = "";
    showMessage(result.error, "error");
  }
}

// --- Actions ---
formatBtn.addEventListener("click", async () => {
  const input = inputArea.value.trim();
  if (!input) { showMessage("请输入 JSON", "error"); return; }
  const indent = parseInt(indentSelect.value) || 2;
  try {
    const result = await invoke("format_json", { input, indent });
    setResult(result);
  } catch (e) {
    showMessage("格式化失败: " + e, "error");
  }
});

minifyBtn.addEventListener("click", async () => {
  const input = inputArea.value.trim();
  if (!input) { showMessage("请输入 JSON", "error"); return; }
  try {
    const result = await invoke("minify_json", { input });
    setResult(result);
  } catch (e) {
    showMessage("压缩失败: " + e, "error");
  }
});

validateBtn.addEventListener("click", async () => {
  const input = inputArea.value.trim();
  if (!input) { showMessage("请输入 JSON", "error"); return; }
  try {
    const result = await invoke("validate_json", { input });
    setResult(result);
  } catch (e) {
    showMessage("验证失败: " + e, "error");
  }
});

escapeBtn.addEventListener("click", async () => {
  const input = inputArea.value;
  if (!input) { showMessage("请输入内容", "error"); return; }
  try {
    const result = await invoke("escape_json", { input });
    setResult(result);
  } catch (e) {
    showMessage("转义失败: " + e, "error");
  }
});

unescapeBtn.addEventListener("click", async () => {
  const input = inputArea.value;
  if (!input) { showMessage("请输入内容", "error"); return; }
  try {
    const result = await invoke("unescape_json", { input });
    setResult(result);
  } catch (e) {
    showMessage("反转义失败: " + e, "error");
  }
});

swapBtn.addEventListener("click", () => {
  const tmp = inputArea.value;
  inputArea.value = outputArea.value;
  outputArea.value = tmp;
  saveInputCache();
  statsDiv.innerHTML = "";
  showMessage("已交换输入输出", "info");
});

clearBtn.addEventListener("click", () => {
  inputArea.value = "";
  outputArea.value = "";
  treeView.innerHTML = "";
  statsDiv.innerHTML = "";
  saveInputCache();
});

copyBtn.addEventListener("click", async () => {
  const text = outputArea.value;
  if (!text) { showMessage("没有可复制的内容", "error"); return; }
  try {
    await navigator.clipboard.writeText(text);
    showMessage("已复制到剪贴板", "success");
  } catch (_) {
    outputArea.select();
    document.execCommand("copy");
    showMessage("已复制到剪贴板", "success");
  }
});

pasteBtn.addEventListener("click", async () => {
  try {
    const text = await navigator.clipboard.readText();
    setInputText(text);
    showMessage("已粘贴", "info");
  } catch (_) {
    showMessage("无法读取剪贴板", "error");
  }
});

loadSourceBtn.addEventListener("click", async () => {
  const source = inputSourceSelect.value;
  const value = inputSourceField.value.trim();
  if (!value) {
    showMessage(source === "command" ? "请输入命令" : "请输入 URL", "error");
    return;
  }

  loadSourceBtn.disabled = true;
  const originalText = loadSourceBtn.textContent;
  loadSourceBtn.textContent = "加载中…";
  try {
    const text = await invoke(source === "command" ? "load_from_command" : "load_from_url", {
      [source === "command" ? "command" : "url"]: value,
    });
    setInputText(text);
    showMessage(source === "command" ? "命令输出已加载" : "URL 响应已加载", "success");
  } catch (e) {
    showMessage((source === "command" ? "命令执行失败: " : "URL 请求失败: ") + e, "error");
  } finally {
    loadSourceBtn.disabled = false;
    loadSourceBtn.textContent = originalText;
  }
});

inputSourceField.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    loadSourceBtn.click();
  }
});

saveBtn.addEventListener("click", () => {
  const text = outputArea.value;
  if (!text) { showMessage("没有可保存的内容", "error"); return; }
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "formatted.json";
  a.click();
  URL.revokeObjectURL(url);
  showMessage("已保存为 formatted.json", "success");
});

openFileBtn.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    setInputText(reader.result);
    showMessage("已加载: " + file.name, "info");
  };
  reader.readAsText(file);
  fileInput.value = "";
});

// --- Keyboard shortcuts ---
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "Enter") {
    e.preventDefault();
    formatBtn.click();
  }
});

// --- Surrounding splitter resizing ---
const leftPanel = document.querySelector(".main-area .panel:nth-of-type(1)");
const rightPanel = document.querySelector(".main-area .panel:nth-of-type(2)");
const leftSplitter = document.getElementById("left-splitter");
const rightSplitter = document.getElementById("right-splitter");

function setupSplitter(splitter, targetPanel) {
  let startX = 0;
  let startWidth = 0;

  splitter.addEventListener("mousedown", (e) => {
    e.preventDefault();
    startX = e.clientX;
    startWidth = targetPanel.getBoundingClientRect().width;
    splitter.classList.add("active");
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  });

  function onMove(e) {
    const delta = e.clientX - startX;
    const newWidth = Math.max(120, startWidth + delta);
    targetPanel.style.flex = "0 0 " + newWidth + "px";
  }

  function onUp() {
    splitter.classList.remove("active");
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  }
}

setupSplitter(leftSplitter, leftPanel);
setupSplitter(rightSplitter, rightPanel);

// --- Init ---
loadConfig();
loadInputCache();
updateInputSourceControls();
setViewMode("tree");
