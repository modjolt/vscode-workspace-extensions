# VS Code, with extensions on or off per project in the settings

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by Microsoft or the VS Code project.

![The Extensions view with extensions.disabledInWorkspace naming the demo extension modjolt-test.alpha: Demo Linter is greyed out, off in this workspace, while Demo Formatter runs](images/ext-workspace.png)

Turn extensions off or on per project in [VS Code](https://github.com/microsoft/vscode) **1.151.0**, from the workspace's settings: list them in `.vscode/settings.json`, commit it, and everyone who opens the project gets the same set.

[846 people asked for this](https://github.com/microsoft/vscode/issues/40239), and the request has been open since December 2017 (counted on 2026-12-18).

**Get it.** Code - OSS 1.151.0 with this mod, next to your VS Code (your settings and extensions are not touched). On Linux x64:

```bash
curl -fsSL https://github.com/modjolt/vscode-workspace-extensions/releases/download/v1/code-oss-workspace-extensions-linux-x64.tar.gz | tar xz && ./VSCode-linux-x64/code-oss
```

Then list extension ids in `extensions.disabledInWorkspace` or `extensions.enabledInWorkspace` in a project's `.vscode/settings.json`. [All downloads](https://github.com/modjolt/vscode-workspace-extensions/releases/latest): Linux x64, macOS (Intel; on Apple silicon it runs through Rosetta 2) and Windows x64. It is Code - OSS, not Microsoft's build: no Microsoft branding, telemetry or extension marketplace.

**Asked for in** [vscode #40239](https://github.com/microsoft/vscode/issues/40239).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me microsoft/vscode with this exact mod: https://github.com/modjolt/vscode-workspace-extensions/tree/f5afe5a220c1c2aabbba65c76eb93d7be26dd781/ext-workspace and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the VS Code version the mod names. VS Code needs Node.js 24.22.3 and pnpm (corepack enable) on PATH before the install. After the install and before the import, run pnpm run build-fast once in that copy: it builds plain VS Code with VS Code's own command, outside ModJolt's isolation, and without it the import fails, because a first build writes files the isolation refuses. Then set the build command with modjolt config build 'mkdir -p .build/bin && corepack enable --install-directory .build/bin pnpm && PATH="$PWD/.build/bin:$PATH" node build/next/build-fast.ts'. Ask me to approve in a terminal where node -v prints v24.22.3. If the approval says the build folder could not be brought up to date, run pnpm run build-fast once more, with that Node.js, before the import. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `f5afe5a220c1c2aabbba65c76eb93d7be26dd781`.

## What it does and does not do

Two settings, in the workspace's settings (`.vscode/settings.json`, or the `settings` of a `.code-workspace` file):

```json
{
  "extensions.disabledInWorkspace": ["ms-python.python", "ms-toolsai.jupyter"],
  "extensions.enabledInWorkspace": ["golang.go"]
}
```

**Off in this project.** `extensions.disabledInWorkspace` takes extension ids. They are turned off in this workspace, the same as Disable (Workspace) in the Extensions view, but written down where you can commit it and share it with the team.

**On in this project.** `extensions.enabledInWorkspace` turns on an extension that you disabled everywhere else, the same as Enable (Workspace). Keep heavy language tools off by default and on only where you need them.

**Live.** Take an id out of `disabledInWorkspace` and the extension starts without a reload. After adding one, reload the window.

**Trusted workspaces only.** In Restricted Mode the settings do nothing, so a repository you just cloned cannot turn your extensions off or on until you trust it.

**The settings decide.** While an extension is in a list, the Extensions view does not change it: edit the list instead. Only the workspace's own settings count; the same keys in your user settings are ignored. An extension in both lists is off.

**Ids.** `publisher.name`, as in the Extensions view, for example `esbenp.prettier-vscode`. The settings do not install anything; that is what `extensions.json` recommendations are for.

**Limits.** Turning off an extension that is already running needs a reload of the window. It is a change to the source, so it works in a VS Code you build yourself (Code - OSS), not in the one downloaded from Microsoft. Code - OSS does not come set up for Microsoft's extension marketplace.

**Without ModJolt.** It is an ordinary patch. With Node.js 24.22.3 and pnpm:

```bash
git clone --depth 1 -b 1.151.0 https://github.com/microsoft/vscode.git vscode-workspace-extensions-app
cd vscode-workspace-extensions-app
curl -fsSL https://raw.githubusercontent.com/modjolt/vscode-workspace-extensions/main/ext-workspace/patch.diff | git apply
pnpm install --frozen-lockfile
pnpm run build-fast
./scripts/code.sh
```

**Until now** the ways around it were Disable (Workspace) by hand in every project and on every machine, a profile per stack, or a separate `--user-data-dir` per project, as people in the thread describe. This patch puts the choice in the project's settings.

**Tests.** The checks install two small demo extensions into VS Code's own server, open a workspace in Chrome and look at which extensions really started. Without the patch the two settings do nothing; with it, both work, and two guards pass: no settings changes nothing, and an untrusted workspace cannot turn extensions off. The same checks also passed once with `.vscode/settings.json` in a plain folder. VS Code's own unit tests for extension management and the Extensions view: 856 passed, none failed, 6 of them new.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-18, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-18. Code: VS Code 1.151.0, mod tree `f5afe5a220c1c2aabbba65c76eb93d7be26dd781`. Evidence: `ext-workspace/images/ext-workspace.png` in that tree. Checks: `disable`, `enable`, `stock-unchanged` and `untrusted-unchanged`. |
| Linux | The app can run on Linux. | Not recorded. |

Checked with Node.js 24. Node.js 24.22.3 and pnpm. VS Code is large: about 5 GB on disk, and about 5 minutes to install and build on the Mac it was tested on. The download at the top needs neither Node.js nor ModJolt.

## Licence

Independent mod, not endorsed by Microsoft or the VS Code project; the code change follows VS Code's MIT licence ([UPSTREAM-LICENSE](ext-workspace/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
