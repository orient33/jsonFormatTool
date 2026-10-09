#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Debug, Serialize, Deserialize, Clone)]
struct Config {
    indent: u32,
    auto_format: bool,
    input_wrap: bool,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            indent: 2,
            auto_format: true,
            input_wrap: true,
        }
    }
}

#[derive(Debug, Serialize)]
struct FormatResult {
    success: bool,
    output: String,
    error: String,
    stats: JsonStats,
}

#[derive(Debug, Serialize, Default)]
struct JsonStats {
    keys: usize,
    arrays: usize,
    objects: usize,
    depth: usize,
    size_original: usize,
    size_output: usize,
}

fn count_json_stats(value: &serde_json::Value, current_depth: usize) -> (usize, usize, usize, usize) {
    let mut keys = 0;
    let mut arrays = 0;
    let mut objects = 0;
    let mut max_depth = current_depth;

    match value {
        serde_json::Value::Object(map) => {
            objects += 1;
            keys += map.len();
            for v in map.values() {
                let (k, a, o, d) = count_json_stats(v, current_depth + 1);
                keys += k;
                arrays += a;
                objects += o;
                if d > max_depth { max_depth = d; }
            }
        }
        serde_json::Value::Array(arr) => {
            arrays += 1;
            for v in arr {
                let (k, a, o, d) = count_json_stats(v, current_depth + 1);
                keys += k;
                arrays += a;
                objects += o;
                if d > max_depth { max_depth = d; }
            }
        }
        _ => {}
    }

    (keys, arrays, objects, max_depth)
}

fn config_path() -> std::path::PathBuf {
    let home = std::env::var("HOME").unwrap_or_else(|_| "/root".to_string());
    let dir = std::path::PathBuf::from(&home).join(".config").join("json-format-tool");
    std::fs::create_dir_all(&dir).ok();
    dir.join("config.json")
}

#[tauri::command]
fn load_from_command(command: String) -> Result<String, String> {
    let command = command.trim();
    if command.is_empty() {
        return Err("请输入要执行的命令".to_string());
    }

    let output = Command::new("sh")
        .arg("-c")
        .arg(command)
        .output()
        .map_err(|e| format!("命令执行失败: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let message = if stderr.is_empty() {
            format!("命令退出状态: {}", output.status)
        } else {
            stderr
        };
        return Err(message);
    }

    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

#[tauri::command]
fn load_from_url(url: String) -> Result<String, String> {
    let url = url.trim();
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Err("仅支持 http:// 或 https:// URL".to_string());
    }

    let output = Command::new("curl")
        .args(["--fail", "--silent", "--show-error", "--location", "--max-time", "30", url])
        .output()
        .map_err(|e| format!("URL 请求失败，请确认已安装 curl: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let message = if stderr.is_empty() {
            format!("请求失败，退出状态: {}", output.status)
        } else {
            stderr
        };
        return Err(message);
    }

    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

#[tauri::command]
fn load_config() -> Config {
    let path = config_path();
    std::fs::read_to_string(&path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

#[tauri::command]
fn save_config(config: Config) -> Result<(), String> {
    let path = config_path();
    let json = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    std::fs::write(&path, json).map_err(|e| e.to_string())
}

#[tauri::command]
fn format_json(input: String, indent: u32) -> FormatResult {
    let size_original = input.len();

    match serde_json::from_str::<serde_json::Value>(&input) {
        Ok(value) => {
            let (keys, arrays, objects, depth) = count_json_stats(&value, 0);
            let mut output = serde_json::to_string_pretty(&value).unwrap();

            // Use custom indent (serde_json default is 2)
            if indent != 2 {
                output = reindent_json(&value, indent as usize);
            }

            let size_output = output.len();
            FormatResult {
                success: true,
                output,
                error: String::new(),
                stats: JsonStats { keys, arrays, objects, depth, size_original, size_output },
            }
        }
        Err(e) => {
            FormatResult {
                success: false,
                output: String::new(),
                error: format!("JSON 解析错误: {}", e),
                stats: JsonStats { size_original, ..Default::default() },
            }
        }
    }
}

fn reindent_json(value: &serde_json::Value, indent: usize) -> String {
    let mut output = String::new();
    write_json(value, &mut output, 0, indent);
    output
}

fn write_json(value: &serde_json::Value, out: &mut String, level: usize, indent: usize) {
    let pad = " ".repeat(level * indent);
    let pad_inner = " ".repeat((level + 1) * indent);

    match value {
        serde_json::Value::Object(map) => {
            if map.is_empty() {
                out.push_str("{}");
                return;
            }
            out.push_str("{\n");
            let items: Vec<_> = map.iter().collect();
            for (i, (k, v)) in items.iter().enumerate() {
                out.push_str(&pad_inner);
                out.push('"');
                out.push_str(&k.replace('\\', "\\\\").replace('"', "\\\""));
                out.push_str("\": ");
                write_json(v, out, level + 1, indent);
                if i < items.len() - 1 {
                    out.push(',');
                }
                out.push('\n');
            }
            out.push_str(&pad);
            out.push('}');
        }
        serde_json::Value::Array(arr) => {
            if arr.is_empty() {
                out.push_str("[]");
                return;
            }
            out.push_str("[\n");
            for (i, v) in arr.iter().enumerate() {
                out.push_str(&pad_inner);
                write_json(v, out, level + 1, indent);
                if i < arr.len() - 1 {
                    out.push(',');
                }
                out.push('\n');
            }
            out.push_str(&pad);
            out.push(']');
        }
        serde_json::Value::String(s) => {
            let escaped = serde_json::to_string(s).unwrap();
            out.push_str(&escaped);
        }
        serde_json::Value::Number(n) => {
            out.push_str(&n.to_string());
        }
        serde_json::Value::Bool(b) => {
            out.push_str(if *b { "true" } else { "false" });
        }
        serde_json::Value::Null => {
            out.push_str("null");
        }
    }
}

#[tauri::command]
fn minify_json(input: String) -> FormatResult {
    let size_original = input.len();

    match serde_json::from_str::<serde_json::Value>(&input) {
        Ok(value) => {
            let (keys, arrays, objects, depth) = count_json_stats(&value, 0);
            let output = serde_json::to_string(&value).unwrap();
            let size_output = output.len();
            FormatResult {
                success: true,
                output,
                error: String::new(),
                stats: JsonStats { keys, arrays, objects, depth, size_original, size_output },
            }
        }
        Err(e) => {
            FormatResult {
                success: false,
                output: String::new(),
                error: format!("JSON 解析错误: {}", e),
                stats: JsonStats { size_original, ..Default::default() },
            }
        }
    }
}

#[tauri::command]
fn validate_json(input: String) -> FormatResult {
    let size_original = input.len();

    match serde_json::from_str::<serde_json::Value>(&input) {
        Ok(value) => {
            let (keys, arrays, objects, depth) = count_json_stats(&value, 0);
            FormatResult {
                success: true,
                output: "JSON 格式有效 ✓".to_string(),
                error: String::new(),
                stats: JsonStats { keys, arrays, objects, depth, size_original, size_output: size_original },
            }
        }
        Err(e) => {
            FormatResult {
                success: false,
                output: String::new(),
                error: format!("JSON 格式无效: {}", e),
                stats: JsonStats { size_original, ..Default::default() },
            }
        }
    }
}

#[tauri::command]
fn escape_json(input: String) -> FormatResult {
    let size_original = input.len();
    let output = serde_json::to_string(&input).unwrap_or_else(|_| input.clone());
    let size_output = output.len();
    FormatResult {
        success: true,
        output,
        error: String::new(),
        stats: JsonStats { size_original, size_output, ..Default::default() },
    }
}

#[tauri::command]
fn unescape_json(input: String) -> FormatResult {
    let size_original = input.len();
    // Try to parse as a JSON string to unescape
    match serde_json::from_str::<String>(&input) {
        Ok(unescaped) => {
            let size_output = unescaped.len();
            FormatResult {
                success: true,
                output: unescaped,
                error: String::new(),
                stats: JsonStats { size_original, size_output, ..Default::default() },
            }
        }
        Err(e) => {
            FormatResult {
                success: false,
                output: String::new(),
                error: format!("无法反转义: {}", e),
                stats: JsonStats { size_original, ..Default::default() },
            }
        }
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            load_config,
            save_config,
            load_from_command,
            load_from_url,
            format_json,
            minify_json,
            validate_json,
            escape_json,
            unescape_json,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod order_tests {
    #[test]
    fn keeps_key_order() {
        let input = r#"{"version":"v0.9","updateDataModel":{"surfaceId":"m1","path":"/","value":{"date":"d","weather":"w"}}}"#;
        let value: serde_json::Value = serde_json::from_str(input).unwrap();
        assert_eq!(serde_json::to_string(&value).unwrap(), input);
        let pretty = super::reindent_json(&value, 4);
        let expected = "{\n    \"version\": \"v0.9\",\n    \"updateDataModel\"";
        assert!(pretty.starts_with(expected));
    }
}
