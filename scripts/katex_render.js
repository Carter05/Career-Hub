// Pre-renders LaTeX to HTML with KaTeX at build time (so pages need no JavaScript to show formulas).
// stdin: JSON array of {tex, display}; stdout: JSON array of HTML strings.
const katex = require("katex");
let buf = "";
process.stdin.on("data", d => (buf += d));
process.stdin.on("end", () => {
  const items = JSON.parse(buf);
  const out = items.map(({ tex, display }) =>
    katex.renderToString(tex, { displayMode: !!display, throwOnError: true }));
  process.stdout.write(JSON.stringify(out));
});
