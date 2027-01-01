import React from 'react';

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches: **bold**, *italic*, `code`, [label](url)
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900 dark:text-slate-100">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.85em] font-mono text-slate-800 dark:text-slate-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#3B5BDB] dark:text-[#7B96FF] underline underline-offset-2 hover:opacity-80"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface MarkdownPreviewProps {
  content: string;
  onToggleCheckbox?: (lineIndex: number) => void;
}

export function MarkdownPreview({ content, onToggleCheckbox }: MarkdownPreviewProps) {
  if (!content.trim()) {
    return (
      <p className="text-sm text-slate-400 dark:text-slate-500 italic">
        Nenhuma anotação registrada ainda. Clique em Editar para escrever resumos, links ou dúvidas.
      </p>
    );
  }

  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBuffer: string[] = [];

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeBuffer = [];
      } else {
        inCodeBlock = false;
        elements.push(
          <pre
            key={`code-${index}`}
            className="my-2 p-3 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 overflow-x-auto text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed"
          >
            <code>{codeBuffer.join('\n')}</code>
          </pre>
        );
      }
      return;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      return;
    }

    if (!trimmed) {
      elements.push(<div key={`sp-${index}`} className="h-2" />);
      return;
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4
          key={`h3-${index}`}
          className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-3 mb-1"
        >
          {renderInline(trimmed.slice(4), `h3-${index}`)}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      elements.push(
        <h3
          key={`h2-${index}`}
          className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-3 mb-1.5"
        >
          {renderInline(trimmed.slice(3), `h2-${index}`)}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      elements.push(
        <h2
          key={`h1-${index}`}
          className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-3 mb-1.5"
        >
          {renderInline(trimmed.slice(2), `h1-${index}`)}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('> ')) {
      elements.push(
        <blockquote
          key={`bq-${index}`}
          className="my-2 px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
        >
          {renderInline(trimmed.slice(2), `bq-${index}`)}
        </blockquote>
      );
      return;
    }

    // Task checklist: - [ ] or - [x]
    const checkMatch = /^[-*]\s\[( |x|X)\]\s(.*)$/.exec(trimmed);
    if (checkMatch) {
      const checked = checkMatch[1].toLowerCase() === 'x';
      elements.push(
        <button
          key={`chk-${index}`}
          type="button"
          onClick={() => onToggleCheckbox?.(index)}
          className="w-full flex items-start gap-2.5 py-1 text-left group rounded hover:bg-slate-50 dark:hover:bg-slate-800/50 px-1 -mx-1 transition-colors"
        >
          <span
            className={`mt-0.5 w-3.5 h-3.5 shrink-0 rounded-[4px] border flex items-center justify-center transition-colors ${
              checked
                ? 'bg-[#3B5BDB] border-[#3B5BDB] dark:bg-[#6382FF] dark:border-[#6382FF] text-white'
                : 'border-slate-300 dark:border-slate-600 group-hover:border-[#3B5BDB] dark:group-hover:border-[#6382FF]'
            }`}
          >
            {checked && (
              <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
                <path
                  d="M2.5 6.2L5 8.7L9.5 3.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </span>
          <span
            className={`text-[13px] leading-relaxed ${
              checked
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {renderInline(checkMatch[2], `chk-${index}`)}
          </span>
        </button>
      );
      return;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      elements.push(
        <div
          key={`li-${index}`}
          className="flex items-start gap-2 py-0.5 text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed"
        >
          <span className="mt-2 w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
          <span>{renderInline(trimmed.replace(/^[-*]\s+/, ''), `li-${index}`)}</span>
        </div>
      );
      return;
    }

    const numMatch = /^(\d+)\.\s+(.*)$/.exec(trimmed);
    if (numMatch) {
      elements.push(
        <div
          key={`ol-${index}`}
          className="flex items-start gap-2 py-0.5 text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed"
        >
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5 w-4 shrink-0 tabular-nums">
            {numMatch[1]}.
          </span>
          <span>{renderInline(numMatch[2], `ol-${index}`)}</span>
        </div>
      );
      return;
    }

    elements.push(
      <p
        key={`p-${index}`}
        className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed my-1"
      >
        {renderInline(line, `p-${index}`)}
      </p>
    );
  });

  if (inCodeBlock && codeBuffer.length > 0) {
    elements.push(
      <pre
        key="code-unclosed"
        className="my-2 p-3 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 overflow-x-auto text-xs font-mono text-slate-800 dark:text-slate-200"
      >
        <code>{codeBuffer.join('\n')}</code>
      </pre>
    );
  }

  return <div className="space-y-0.5 break-words">{elements}</div>;
}
