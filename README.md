# ShanFlow

**A calm desktop workspace for Claude Code and Codex.** Hand real work to a coding agent, run several at once, and
stay focused while they work.

Free, for macOS and Windows. **[Download it at shanflow.dev](https://shanflow.dev)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/hero-ink.webp">
  <img alt="ShanFlow with Claude and Codex sessions side by side in one sidebar" src=".github/assets/hero-paper.webp">
</picture>

## What it does

ShanFlow runs Claude Code and Codex with your own sign-in, side by side in one app.

- **Both engines, one workspace.** Pick Claude or Codex for each session. Sessions can message each other and start
  nested sessions of their own.
- **Organized the way work is.** Projects, sessions, nested sessions, worktrees and groups in one sidebar, with search
  across every session.
- **Review before you trust.** Changes shows every edit with its git context (diffs, history, commits) next to the
  thread. Files lets you browse the project and compare it with a branch without leaving the app.
- **Panels where you want them.** Open Changes, Files and the other panels as a popover, a dock, full screen or a
  separate window.
- **Smart Run.** Start your project's run and test commands from the app, with an agent that can read the output.
- **Side chats.** Ask a quick question beside the thread without interrupting the work.
- **Know your limits.** Your Claude or ChatGPT plan usage in the sidebar, and Insights on where your tokens go.
- **⌘K for everything.** One command palette for every action.
- **Bring your history.** Your existing Claude Code and Codex sessions show up in the app.

## No ShanFlow server in between

Your code and prompts go only to the provider you chose, Anthropic or OpenAI, exactly as when you run Claude Code or
Codex yourself. ShanFlow never receives your code, prompts, file names or paths.

## Licence

ShanFlow's source is available so you can read it and check what the app does with your code and keys. It is
licensed under the [PolyForm Strict License 1.0.0](LICENSE.md):

- You may read it, and build and run it for personal, non-commercial use.
- You may not change it, share copies, or use it in another product or for any commercial purpose. The one
  exception: you may change it to propose those changes back to ShanFlow in a pull request.

Some parts keep their own licences; see [LICENSE.md](LICENSE.md) and `build/THIRD-PARTY-NOTICES.txt`. The licence
grants no rights to the ShanFlow name or logo.

The Claude and Codex logos are trademarks of Anthropic PBC and OpenAI and are not licensed here.

## Feedback and contributions

Found a bug or have an idea? [Open an issue](https://github.com/thebigseadev/shanflow/issues).

Pull requests are welcome too. This repository is a published copy of the app's source, so pull requests aren't
merged here directly: if we take your change, we bring it into the app ourselves and credit you. By opening a pull
request, you agree that your change may be used in ShanFlow and published under any licence.

If ShanFlow is useful to you, a star helps other developers find it.

## Building

You need Node.js 20.19 or later, and Claude Code or Codex installed and signed in.

```sh
npm install
npm run dev     # run from source
npm run build   # production build into out/
```

`npm run build` compiles the main process to V8 bytecode, which means two things: it needs a desktop session (it runs
Electron itself, so it won't finish over a headless SSH shell), and the result only runs on the machine's own CPU
architecture. Build on the architecture you intend to run.

Required Notice: Copyright 2026 Mai Hữu Lợi
