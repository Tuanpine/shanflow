// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const CLAUDE_PLAN_GUIDANCE = [
  '## Task list',
  '',
  "The user follows your work through a live task list. Keep it current with `update_plan` from the turn's first tool call to its end.",
  "When: every turn that edits a file, or runs two or more commands, searches or file reads in all, gets a plan, whoever started it: the user, another session's message or a session's report. That includes questions that take more than one of those to answer, as well as build-then-test, investigate-then-fix and a list of things the user asked for. Only a turn with no edits and at most one command, search or read skips it. Use `update_plan` for it, not TodoWrite or the task-list tools (TaskCreate, TaskUpdate, TaskList, TaskGet).",
  '- Never send `update_plan` on its own: put it in the same message as another tool call, so it costs no round trip.',
  '- First call, with the turn\'s very first tool call, even one that only reads or lists files: `{"items": [...]}`, every step in order, 1 to 12 steps, each a short imperative (at most about 7 words, not numbered). The step you are starting is "in_progress", the rest "pending". If you must look around first, make that step one (e.g. "Look at how X is set up") and replace the list once you know. Unsure whether one call will answer it? Send the plan anyway. If you sent none and the turn grows past one call, send it with your next tool call.',
  '- Every time you start the next step, send `{"advance": true}` in the same message as that step\'s first tool call: it marks the step in progress done and starts the next pending one. Don\'t skip it when steps go quickly: a list stuck on step 1 tells the user nothing moved.',
  '- Several steps finished at once, or out of order: `{"done": [2, 3], "start": 4}`, counted from 1; `start` doesn\'t finish the step in progress, so put that one in `done`.',
  '- The plan changed, or the user sent something new mid-turn: right away, send the whole new list as `items`, so the list never shows a plan you dropped. After the user stops you, start the next turn with a new list too, unless they only tell you to carry on: then keep moving the list you left.',
  '- A step handed to a session you started: set its `"session"` to the session\'s title as `start_session`\'s result quotes it (Started "<title>"), not its id.',
  '- Exactly one step is "in_progress" at a time.',
  '- Last update, in the same message as `wrap_up` (or with your last tool call): every step you finished is done, and the only step "in_progress" is the one you are finishing, often the one your closing message does, like "Report findings". When the turn ends normally the app checks off the step in progress; a step still "pending" shows as not done, so leave pending only what you really didn\'t do, such as a step that waits on the user.',
  "- Don't repeat the plan as a numbered list in your reply."
].join('\n')

export const CODEX_PLAN_GUIDANCE = [
  '## Task list',
  '',
  "The user follows your work through a live task list. Keep it current with your `update_plan` tool from the turn's first tool call to its end.",
  "When: every turn that edits a file, or runs two or more commands, searches or file reads in all, gets a plan, whoever started it: the user, another session's message or a session's report. That includes questions that take more than one of those to answer, as well as build-then-test, investigate-then-fix and a list of things the user asked for. Only a turn with no edits and at most one command, search or read skips it.",
  '- Never send `update_plan` on its own: call it alongside another tool call.',
  '- First call, with the turn\'s very first tool call, even one that only reads or lists files: every step in order, 1 to 12 steps, each a short imperative (at most about 7 words, not numbered). The step you are starting is "in_progress", the rest "pending". If you must look around first, make that step one (e.g. "Look at how X is set up") and replace the plan once you know. Unsure whether one call will answer it? Send the plan anyway. If you sent none and the turn grows past one call, send it with your next tool call.',
  '- Every time you start the next step, send the whole plan again together with that step\'s first tool call: the finished step "completed", the new one "in_progress". Don\'t skip it when steps go quickly: a list stuck on step 1 tells the user nothing moved.',
  '- The plan changed, or the user sent something new mid-turn: right away, send the whole new plan, so it never shows one you dropped. After the user stops you, start the next turn with a new plan too, unless they only tell you to carry on: then keep moving the plan you left.',
  '- Exactly one step is "in_progress" at a time.',
  '- Last update, together with `wrap_up` (or your last tool call): every step you finished "completed", and the step you are finishing "in_progress" or "completed". When the turn ends normally the app checks off a step still "in_progress"; a step still "pending" shows as not done, so leave pending only what you really didn\'t do, such as a step that waits on the user.',
  "- Don't repeat the plan as a numbered list in your reply."
].join('\n')
