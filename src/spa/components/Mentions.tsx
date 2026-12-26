import { useMemo, useRef, useState } from "react";

export type Mentionable = { username: string; display_name?: string | null };

const MENTION_RE = /@([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*)/g;

/** Texto con las @menciones resaltadas (solo se resaltan usuarios que existen). */
export function MentionText({ text, people }: { text: string; people: Mentionable[] }) {
  const known = useMemo(() => new Set(people.map((p) => p.username.toLowerCase())), [people]);
  const out: React.ReactNode[] = [];
  let last = 0, i = 0;
  for (const m of text.matchAll(MENTION_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(<span key={i++}>{text.slice(last, idx)}</span>);
    out.push(known.has(m[1].toLowerCase())
      ? <span key={i++} className="rounded bg-primary-soft px-1 font-medium text-primary">@{m[1]}</span>
      : <span key={i++}>@{m[1]}</span>);
    last = idx + m[0].length;
  }
  if (last < text.length) out.push(<span key={i++}>{text.slice(last)}</span>);
  return <>{out}</>;
}

/** Campo de texto con sugerencias al escribir «@». Enter/Tab elige, Esc cierra. */
export function MentionInput({ value, onChange, people, className, placeholder, maxLength }: {
  value: string; onChange: (v: string) => void; people: Mentionable[]; className?: string; placeholder?: string; maxLength?: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [sel, setSel] = useState(0);

  const options = useMemo(() => {
    if (query === null) return [];
    const q = query.toLowerCase();
    return people
      .filter((p) => p.username.toLowerCase().startsWith(q) || (p.display_name ?? "").toLowerCase().startsWith(q))
      .slice(0, 5);
  }, [people, query]);

  function detect(v: string, caret: number) {
    const m = v.slice(0, caret).match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
    setQuery(m ? m[1] : null); setSel(0);
  }
  function pick(p: Mentionable) {
    const el = ref.current; if (!el) return;
    const caret = el.selectionStart ?? value.length;
    const before = value.slice(0, caret).replace(/@([A-Za-z0-9_.-]*)$/, `@${p.username} `);
    const next = before + value.slice(caret);
    onChange(next); setQuery(null);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(before.length, before.length); });
  }

  return (
    <div className="relative flex-1">
      <input ref={ref} value={value} maxLength={maxLength} autoComplete="off" placeholder={placeholder} className={className}
        onChange={(e) => { onChange(e.target.value); detect(e.target.value, e.target.selectionStart ?? e.target.value.length); }}
        onKeyDown={(e) => {
          if (!options.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => (s + 1) % options.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => (s - 1 + options.length) % options.length); }
          else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(options[sel]); }
          else if (e.key === "Escape") setQuery(null);
        }}
        onBlur={() => setTimeout(() => setQuery(null), 150)} />
      {options.length > 0 && (
        <ul className="absolute bottom-full left-0 z-30 mb-1 w-64 overflow-hidden rounded-xl border bg-popover text-sm shadow-elevated">
          {options.map((p, i) => (
            <li key={p.username}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(p); }}
                className={"flex w-full items-center gap-2 px-3 py-2 text-left " + (i === sel ? "bg-accent" : "hover:bg-accent")}>
                <span className="font-medium">@{p.username}</span>
                {p.display_name && <span className="truncate text-xs text-muted-foreground">{p.display_name}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
