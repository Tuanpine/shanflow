// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const CLAUDE_TERMINAL_GUIDANCE =
  "The mcp__shanflow-terminal tools use the terminals the user sees in the app's Terminal panel. When the user mentions the terminal or the terminal tool (\"run it in the terminal\", \"check my terminal\"), they mean these, not Bash. Use them also for what the user should watch or keep running (dev servers, watchers, long runs) and for interactive programs; use Bash for one-off commands whose output you just need."

export const CODEX_TERMINAL_GUIDANCE =
  "The tools in the mcp__shanflow_terminal namespace (find them with tool_search) use the terminals the user sees in the app's Terminal panel. When the user mentions the terminal or the terminal tool (\"run it in the terminal\", \"check my terminal\"), they mean these, not your own shell tool. Use them also for what the user should watch or keep running (dev servers, watchers, long runs) and for interactive programs; use your own shell tool for one-off commands whose output you just need."
