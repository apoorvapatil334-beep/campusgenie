import { Fragment } from 'react';

function renderInlineFormatting(line: string) {
  const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return segments.map((segment, index) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={index} className="font-semibold text-slate-900 dark:text-slate-100">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    if (segment.startsWith('`') && segment.endsWith('`') && segment.length > 2) {
      return (
        <code
          key={index}
          className="font-mono text-[0.85em] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-violet-700 dark:text-violet-300"
        >
          {segment.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={index}>{segment}</Fragment>;
  });
}

export function MarkdownContent({ content }: { content: string }) {
  const lines = content.split('\n');

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('### ')) {
          return (
            <h4
              key={idx}
              className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 pt-2"
            >
              {renderInlineFormatting(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3
              key={idx}
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 pt-2"
            >
              {renderInlineFormatting(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2
              key={idx}
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 pt-2"
            >
              {renderInlineFormatting(line.slice(2))}
            </h2>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
              <p className="flex-1">{renderInlineFormatting(line.slice(2))}</p>
            </div>
          );
        }
        const numberedMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="font-mono text-xs font-semibold text-violet-700 dark:text-violet-400 mt-0.5 tabular-nums shrink-0">
                {numberedMatch[1]}
              </span>
              <p className="flex-1">{renderInlineFormatting(numberedMatch[2])}</p>
            </div>
          );
        }
        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}
