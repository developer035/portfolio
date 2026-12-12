import type { ReactNode } from "react";

interface FormattedTextProps {
  text: string;
}

type Token =
  | { type: "text"; content: string }
  | { type: "bold"; content: string }
  | { type: "italic"; content: string }
  | { type: "code"; content: string }
  | { type: "link"; label: string; href: string };

const INLINE_PATTERN = /(\[[^\]]+\]\([^)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("/");
}

function tokenizeInline(input: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(INLINE_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      tokens.push({ type: "text", content: input.slice(lastIndex, index) });
    }

    const raw = match[0];
    if (raw.startsWith("[") && raw.endsWith(")")) {
      const splitIdx = raw.indexOf("](");
      const label = splitIdx !== -1 ? raw.slice(1, splitIdx) : raw;
      const href = splitIdx !== -1 ? raw.slice(splitIdx + 2, -1).trim() : "";
      if (label && href && isSafeHref(href)) {
        tokens.push({ type: "link", label, href });
      } else {
        tokens.push({ type: "text", content: raw });
      }
    } else if (raw.startsWith("**") && raw.endsWith("**") && raw.length > 4) {
      tokens.push({ type: "bold", content: raw.slice(2, -2) });
    } else if (raw.startsWith("*") && raw.endsWith("*") && raw.length > 2) {
      tokens.push({ type: "italic", content: raw.slice(1, -1) });
    } else if (raw.startsWith("`") && raw.endsWith("`") && raw.length > 2) {
      tokens.push({ type: "code", content: raw.slice(1, -1) });
    } else {
      tokens.push({ type: "text", content: raw });
    }

    lastIndex = index + raw.length;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", content: input.slice(lastIndex) });
  }

  return tokens;
}

export function FormattedText({ text }: FormattedTextProps) {
  const tokens = tokenizeInline(text);
  const nodes: ReactNode[] = tokens.map((token, idx) => {
    switch (token.type) {
      case "bold":
        return (
          <strong key={idx} className="font-semibold text-[var(--text)]">
            {token.content}
          </strong>
        );
      case "italic":
        return (
          <em key={idx} className="italic">
            {token.content}
          </em>
        );
      case "code":
        return (
          <code
            key={idx}
            className="rounded-none bg-[var(--chip)] px-1 py-0.5 font-chip text-[0.9em] text-[var(--text)]"
          >
            {token.content}
          </code>
        );
      case "link": {
        const external = token.href.startsWith("http://") || token.href.startsWith("https://");
        return (
          <a
            key={idx}
            href={token.href}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            className="relative z-10 text-[var(--link)] underline-offset-4 hover:underline"
          >
            {token.label}
          </a>
        );
      }
      case "text":
        return <span key={idx}>{token.content}</span>;
    }
  });

  return <>{nodes}</>;
}
