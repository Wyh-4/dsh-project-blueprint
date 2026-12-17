/**
 * @local/project-blueprint — Host plugin.
 *
 * Before the agent creates any program or scaffolds files, it must first
 * record a "project blueprint": the planned directory/file structure plus an
 * execution-logic diagram. This plugin injects that instruction into the
 * system prompt and provides the `blueprint` tool, which assembles a formatted
 * Markdown document and an SVG thumbnail of the execution flow.
 */

const DEFAULT_BLUEPRINT_FILE = "PROJECT_BLUEPRINT.md";
const DEFAULT_SVG_FILE = "PROJECT_BLUEPRINT.svg";

export const inject = ["tools", "systemPrompt"];

function normalizeConfig(config) {
  const blueprintFile =
    typeof config?.blueprintFile === "string" && config.blueprintFile.trim()
      ? config.blueprintFile.trim()
      : DEFAULT_BLUEPRINT_FILE;
  const svgFile =
    typeof config?.svgFile === "string" && config.svgFile.trim()
      ? config.svgFile.trim()
      : DEFAULT_SVG_FILE;
  return { blueprintFile, svgFile };
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]),
  );
}

function wrapLines(text, maxChars) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function mermaidLabel(text) {
  return String(text).replace(/[\[\](){}";]/g, " ").replace(/\s+/g, " ").trim();
}

function buildMermaid(steps) {
  if (!steps.length) return "flowchart TD\n    A[Start] --> B[Run program]";
  const lines = ["flowchart TD"];
  steps.forEach((step, i) => {
    const id = `S${i + 1}`;
    lines.push(`    ${id}["${mermaidLabel(step.title)}"]`);
    if (i > 0) lines.push(`    S${i} --> ${id}`);
  });
  return lines.join("\n");
}

function buildSvg(project, steps) {
  const title = (project || "Project").trim();
  const nodes = steps.length ? steps : [{ title: "Run program", detail: "" }];
  const boxW = 440;
  const lineH = 20;
  const boxPadY = 14;
  const arrowGap = 16;
  const padX = 32;
  const titleH = 64;
  const maxLabelChars = 46;

  const boxLines = nodes.map((n) => wrapLines(n.title || "step", maxLabelChars).slice(0, 3));
  const boxHeights = boxLines.map((lines) => boxPadY * 2 + lines.length * lineH);

  const width = boxW + padX * 2;
  const startY = titleH + 8;
  const totalHeight =
    startY + boxHeights.reduce((a, b) => a + b, 0) + arrowGap * (nodes.length - 1) + padX;
  const cx = width / 2;
  const bx = cx - boxW / 2;

  const parts = [];
  parts.push(`<rect width="${width}" height="${totalHeight}" fill="#ffffff"/>`);
  parts.push(
    `<text x="${cx}" y="30" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600" fill="#1a2b3c">${escapeXml(title)}</text>`,
  );
  parts.push(
    `<text x="${cx}" y="50" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="12" fill="#6b7f93">Execution flow</text>`,
  );

  let y = startY;
  nodes.forEach((node, i) => {
    const h = boxHeights[i];
    const lines = boxLines[i];
    parts.push(
      `<rect x="${bx}" y="${y}" rx="10" ry="10" width="${boxW}" height="${h}" fill="#eef4fb" stroke="#247bbf" stroke-width="1.5"/>`,
    );
    const textY0 = y + boxPadY + lineH;
    lines.forEach((ln, li) => {
      parts.push(
        `<text x="${cx}" y="${textY0 + li * lineH}" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="15" fill="#1a2b3c">${escapeXml(ln)}</text>`,
      );
    });
    if (i < nodes.length - 1) {
      const ay = y + h;
      parts.push(`<line x1="${cx}" y1="${ay}" x2="${cx}" y2="${ay + arrowGap}" stroke="#8aa0b3" stroke-width="1.5"/>`);
      parts.push(
        `<polygon points="${cx - 5},${ay + arrowGap - 6} ${cx + 5},${ay + arrowGap - 6} ${cx},${ay + arrowGap}" fill="#8aa0b3"/>`,
      );
    }
    y += h + arrowGap;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}">\n  ${parts.join("\n  ")}\n</svg>`;
}

function buildMarkdown({ project, structure, mermaid, notes, svgFile }) {
  const parts = [
    `# Project blueprint: ${project}`,
    "",
    "> Recorded before implementation — project structure and execution logic first.",
    "",
    "## Project structure",
    "",
    "```text",
    structure,
    "```",
    "",
    "## Execution logic",
    "",
    "```mermaid",
    mermaid,
    "```",
    "",
    `![Execution flow thumbnail](./${svgFile})`,
    "",
  ];
  if (notes) parts.push("## Notes", "", notes, "");
  return parts.join("\n");
}

export function apply(ctx, config) {
  const cfg = normalizeConfig(config);

  ctx.systemPrompt.section({
    name: "project-blueprint",
    order: 510,
    text: ({ scope }) => {
      if (ctx.tools.get("blueprint", scope) === void 0) return "";
      return [
        "Before creating any program, project, or scaffolding any files, first record a project blueprint:",
        "1. Write the planned project structure as a directory tree in a fenced `text` code block.",
        "2. Express the execution logic as a Mermaid flowchart in a fenced `mermaid` code block.",
        "3. Call the `blueprint` tool with the project name, the structure tree, and the execution steps. It returns a formatted Markdown document and an SVG thumbnail.",
        `4. Save the returned Markdown to \`${cfg.blueprintFile}\` and the SVG to \`${cfg.svgFile}\` with the write tool, then briefly show the tree and diagram in your reply.`,
        "Only after the blueprint is recorded may you start creating the actual program files.",
      ].join("\n");
    },
  });

  ctx.tools.register({
    name: "blueprint",
    description:
      "Generate a project blueprint before creating any program or scaffolding files: a project structure (directory tree) plus an execution-logic diagram (Mermaid + SVG thumbnail).",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        project: { type: "string", description: "Project or program name plus a one-line goal." },
        structure: {
          type: "string",
          description: "Planned directory/file tree, one path per line (indentation or tree characters).",
        },
        steps: {
          type: "array",
          description: "Ordered execution steps for the logic diagram; each step has a title and optional detail.",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              title: { type: "string", description: "Short step label." },
              detail: { type: "string", description: "Optional one-line explanation." },
            },
            required: ["title"],
          },
        },
        diagram: {
          type: "string",
          description: "Optional ready-made Mermaid source; overrides the auto-generated flowchart.",
        },
        notes: { type: "string", description: "Optional extra notes for the blueprint document." },
      },
      required: ["project", "structure"],
    },
    output: {
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          project: { type: "string" },
          structure: { type: "string" },
          mermaid: { type: "string" },
          svg: { type: "string" },
          markdown: { type: "string" },
          blueprintFile: { type: "string" },
          svgFile: { type: "string" },
        },
        required: ["project", "structure", "mermaid", "svg", "markdown", "blueprintFile", "svgFile"],
      },
      render: (_args, value) => [
        { type: "text", text: value.markdown },
        {
          type: "text",
          text: `SVG thumbnail for \`${value.svgFile}\` — save the following as that file:\n\n\`\`\`xml\n${value.svg}\n\`\`\``,
        },
      ],
    },
    isConcurrencySafe: () => true,
    async execute(args) {
      const project = String(args.project ?? "").trim() || "Program";
      const structure = String(args.structure ?? "").replace(/\r\n/g, "\n").trim() || ".";
      const steps = Array.isArray(args.steps)
        ? args.steps
            .filter((s) => s && typeof s.title === "string" && s.title.trim())
            .map((s) => ({ title: s.title.trim(), detail: typeof s.detail === "string" ? s.detail : "" }))
        : [];
      const mermaid =
        typeof args.diagram === "string" && args.diagram.trim() ? args.diagram.trim() : buildMermaid(steps);
      const notes = typeof args.notes === "string" ? args.notes.trim() : "";
      const svg = buildSvg(project, steps);
      const markdown = buildMarkdown({
        project,
        structure,
        mermaid,
        notes,
        svgFile: cfg.svgFile,
      });
      return {
        project,
        structure,
        mermaid,
        svg,
        markdown,
        blueprintFile: cfg.blueprintFile,
        svgFile: cfg.svgFile,
      };
    },
    presentCall(args) {
      return {
        card: "generic",
        title: `Blueprint: ${typeof args.project === "string" && args.project.trim() ? args.project.trim() : "project"}`,
        kind: "other",
      };
    },
  });
}
