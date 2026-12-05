# ShanFlow

A calm desktop workspace for handing real work to a coding agent and staying focused while it works.
ShanFlow runs Claude Code and Codex with your own sign-in. It is free; download it at
[shanflow.dev](https://shanflow.dev).

## Source-available, not open source

This code is published so you can read it and check what the app does with your code and keys.
It is licensed under the [PolyForm Strict License 1.0.0](LICENSE.md):

- You may read it, and build and run it for personal, non-commercial use.
- You may not change it, share copies, or use it in another product or for any commercial purpose.

Some parts keep their own licences; see [LICENSE.md](LICENSE.md) and `build/THIRD-PARTY-NOTICES.txt`.
The licence grants no rights to the ShanFlow name or logo.

Some prompt text is withheld from this copy, so a build from this source may behave slightly differently from
the released app.

## Contributions

ShanFlow doesn't accept outside contributions. Issues and pull requests are closed.

## Building

You need Node.js 20.19 or later, and Claude Code or Codex installed and signed in.

```sh
npm install
npm run dev     # run from source
npm run build   # production build into out/
```

`npm run build` compiles the main process to V8 bytecode, which means two things: it needs a desktop
session (it runs Electron itself, so it won't finish over a headless SSH shell), and the result only
runs on the machine's own CPU architecture. Build on the architecture you intend to run.

## Not affiliated

ShanFlow is an independent app. It is not made, endorsed or sponsored by Anthropic or OpenAI. Claude Code and
Codex are their products, run here with your own account. Claude and Anthropic are trademarks of Anthropic PBC;
Codex and OpenAI are trademarks of OpenAI.

Required Notice: Copyright 2026 Mai Hữu Lợi
