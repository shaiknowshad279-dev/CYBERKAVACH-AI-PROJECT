// Builds the React app into frontend/dist using esbuild + Tailwind CSS.
//   npm run build        (one time)
//   npm run watch        (rebuild when files change)
import * as esbuild from "esbuild";
import { compile } from "tailwindcss";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const src = path.join(root, "src");
const dist = path.join(root, "dist");

function sources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sources(full) : [full];
  });
}

async function buildCss() {
  const compiler = await compile(fs.readFileSync(path.join(src, "styles.css"), "utf8"), {
    base: src,
    loadStylesheet: async (id) => {
      const file = require.resolve(id === "tailwindcss" ? "tailwindcss/index.css" : id);
      return { path: file, base: path.dirname(file), content: fs.readFileSync(file, "utf8") };
    },
  });
  // Every word in the source files is a possible Tailwind class name.
  const candidates = new Set();
  for (const file of sources(src).filter((f) => f.endsWith(".jsx"))) {
    for (const token of fs.readFileSync(file, "utf8").split(/[\s"'`{}<>=;,]+/)) candidates.add(token);
  }
  const css = compiler.build([...candidates]);
  const { code } = await esbuild.transform(css, { loader: "css", minify: true });
  fs.writeFileSync(path.join(dist, "app.css"), code);
}

const cssPlugin = {
  name: "tailwind",
  setup(build) {
    build.onEnd(async () => {
      await buildCss();
      console.log("Built frontend ->", dist);
    });
  },
};

fs.mkdirSync(dist, { recursive: true });
fs.copyFileSync(path.join(root, "index.html"), path.join(dist, "index.html"));
fs.copyFileSync(path.join(root, "favicon.svg"), path.join(dist, "favicon.svg"));

const options = {
  entryPoints: [path.join(src, "main.jsx")],
  outfile: path.join(dist, "app.js"),
  bundle: true,
  minify: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [cssPlugin],
};

if (process.argv.includes("--watch")) {
  const context = await esbuild.context(options);
  await context.watch();
} else {
  await esbuild.build(options);
}
