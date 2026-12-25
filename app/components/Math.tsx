// KaTeX, rendered on the server (CLAUDE.md: formulas use KaTeX). Styles: /assets/katex/katex.min.css.
import katex from "katex";
export function TeX({ children, block = false }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { displayMode: block, throwOnError: true, output: "html" });
  return block ? <div className="my-4 overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}
