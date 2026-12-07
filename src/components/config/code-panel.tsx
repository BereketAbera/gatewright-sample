// A source file, shown as it is on disk: line numbers, comments dimmed, long lines scroll inside the panel.

export type CommentStyle = "hash" | "slash";

const FULL: Record<CommentStyle, RegExp> = { hash: /^\s*#/, slash: /^\s*\/\// };
// A comment after code on the same line: the marker with a space on both sides.
const TRAILING: Record<CommentStyle, RegExp> = { hash: /\s+#\s/, slash: /\s+\/\/\s/ };

function split(line: string, style: CommentStyle): [code: string, comment: string] {
  if (FULL[style].test(line)) return ["", line];
  const at = line.search(TRAILING[style]);
  return at < 0 ? [line, ""] : [line.slice(0, at), line.slice(at)];
}

export function toLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n");
}

export function CodePanel({ id, name, lines, style, marked = [] }: { id: string; name: string; lines: string[]; style: CommentStyle; marked?: number[] }) {
  const digits = String(lines.length).length;
  return (
    <div className="codepanel" role="region" aria-label={`${name}, source`} tabIndex={0}>
      <pre className="w-max min-w-full py-3">
        <code className="block">
          {lines.map((line, i) => {
            const n = i + 1;
            const [code, comment] = split(line, style);
            const isMarked = marked.includes(n);
            return (
              <span
                key={n}
                id={`${id}-L${n}`}
                className={`block scroll-mt-6 pr-5 target:bg-white/15 ${isMarked ? "bg-white/[.07] shadow-[inset_3px_0_0_var(--code-ink)]" : ""}`}
              >
                <span aria-hidden="true" className="inline-block select-none pl-4 pr-4 text-right text-code-muted" style={{ width: `calc(${digits}ch + 2rem)` }}>
                  {n}
                </span>
                {code}
                {comment && <span className="text-code-muted">{comment}</span>}
              </span>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
