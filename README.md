# dsh-project-blueprint

Before DeepSeek Harness creates any program or scaffolds files, this plugin makes it first record a **project blueprint**: the planned directory/file structure plus an execution-logic diagram.

## What it does

- Injects an instruction into the system prompt so the agent plans before it builds.
- Adds a `blueprint` tool that assembles a formatted Markdown document (structure tree + Mermaid diagram) and an SVG thumbnail of the execution flow.
- The agent saves `PROJECT_BLUEPRINT.md` and `PROJECT_BLUEPRINT.svg` into the project root before writing the real program files.

## Usage

Just ask DSH to create a program. Before writing code, the agent will:

1. Draw the project structure as a directory tree.
2. Express the execution logic as a Mermaid flowchart.
3. Call the `blueprint` tool to produce the Markdown document and the SVG thumbnail.
4. Save both files, then start the actual implementation.

## Configuration

Edit the plugin row in `cordis.patch.yml`:

| Key | Default | Meaning |
| --- | --- | --- |
| `blueprintFile` | `PROJECT_BLUEPRINT.md` | Where the Markdown blueprint is saved. |
| `svgFile` | `PROJECT_BLUEPRINT.svg` | Where the SVG thumbnail is saved. |

## Notes

- DSH chat does not bundle a Mermaid renderer, so the diagram appears as a code block in chat; the saved `.svg` is the visual thumbnail.
- The Mermaid source is portable: paste it into any Mermaid renderer to view the diagram.

## 简介

在 DeepSeek Harness 创建任何程序或脚手架文件之前，本插件会先让它记录一份「项目蓝图」：规划好的目录/文件结构，加上一张执行逻辑图。

## License

MIT
