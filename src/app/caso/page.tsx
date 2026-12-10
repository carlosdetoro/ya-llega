import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { marked } from "marked";

/**
 * Internal case study: CASO.md rendered as it is, at build time. The document is the source of
 * truth and is edited there; this page only shows it. Image paths "public/…" become site paths.
 */
// Read here, not from "@/lib/routes": that module is a client one, and on this server page its
// exports arrive as client references (the images got a function as their path).
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function render(): string {
  const md = readFileSync(join(process.cwd(), "CASO.md"), "utf8");
  const slug = (t: string) =>
    t
      .toLowerCase()
      .replace(/<[^>]+>/g, "")
      .replace(/[¿?¡!.,:;()«»"']/g, "")
      .trim()
      .replace(/\s+/g, "-");
  const renderer = new marked.Renderer();
  renderer.heading = ({ tokens, depth }) => {
    const text = marked.Parser.parseInline(tokens);
    return `<h${depth} id="${slug(text)}">${text}</h${depth}>`;
  };
  const html = marked.parse(md, { renderer, async: false }) as string;
  return html.replace(/src="public\//g, `src="${BASE_PATH}/`).replace(/href="(?:\.\/)?(README|DESIGN|USABILITY|docs\/NOTAS-TECNICAS)\.md/g, 'href="#')
    // Wide tables scroll sideways on a phone: focusable so the keyboard can scroll them too.
    .replace(/<table>/g, '<table tabindex="0">');
}

export default function CaseStudyPage() {
  return (
    <div className="mx-auto max-w-[860px] px-5 pb-16 pt-[calc(env(safe-area-inset-top)+12px)] md:px-10">
      <Link href="/ajustes" className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-ink-2">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        Volver a la app
      </Link>
      <div className="caso" dangerouslySetInnerHTML={{ __html: render() }} />
    </div>
  );
}
