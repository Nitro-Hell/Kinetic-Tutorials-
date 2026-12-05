'use client';

import React, { useRef, useState } from 'react';
import { Bold, Italic, List, ListOrdered, Eye, Edit3, MessageSquareText } from 'lucide-react';

/**
 * Parses inline **bold** and *italic* formatting into pure React elements
 * without ever using dangerouslySetInnerHTML.
 */
function renderInlineTokens(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={`b-${keyCounter++}`} className="font-bold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={`i-${keyCounter++}`} className="italic text-[#00D4FF]">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface ParsedBlock {
  type: 'paragraph' | 'ul' | 'ol';
  lines: string[];
}

function parseFormattedBlocks(content: string): ParsedBlock[] {
  const rawLines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ParsedBlock[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      continue;
    }

    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'ul') {
        prev.lines.push(bulletMatch[1]);
      } else {
        blocks.push({ type: 'ul', lines: [bulletMatch[1]] });
      }
      continue;
    }

    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (orderedMatch) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === 'ol') {
        prev.lines.push(orderedMatch[1]);
      } else {
        blocks.push({ type: 'ol', lines: [orderedMatch[1]] });
      }
      continue;
    }

    blocks.push({ type: 'paragraph', lines: [trimmed] });
  }

  return blocks;
}

export function FormattedTeacherNotes({
  content,
  label = "Teacher's Message & Instructions",
  compact = false,
}: {
  content: string | null | undefined;
  label?: string;
  compact?: boolean;
}) {
  if (!content || !content.trim()) return null;
  const blocks = parseFormattedBlocks(content);
  if (blocks.length === 0) return null;

  return (
    <div
      className={`rounded-xl bg-[#060B18] border border-[#39FF14]/25 ${
        compact ? 'p-3 space-y-1.5' : 'p-4 space-y-2'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#39FF14]">
        <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </div>
      <div className="space-y-1.5 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
        {blocks.map((block, bIdx) => {
          if (block.type === 'ul') {
            return (
              <ul key={bIdx} className="list-disc pl-5 space-y-1 text-slate-200">
                {block.lines.map((line, lIdx) => (
                  <li key={lIdx}>{renderInlineTokens(line)}</li>
                ))}
              </ul>
            );
          }
          if (block.type === 'ol') {
            return (
              <ol key={bIdx} className="list-decimal pl-5 space-y-1 text-slate-200">
                {block.lines.map((line, lIdx) => (
                  <li key={lIdx}>{renderInlineTokens(line)}</li>
                ))}
              </ol>
            );
          }
          return <p key={bIdx}>{renderInlineTokens(block.lines[0])}</p>;
        })}
      </div>
    </div>
  );
}

const QUICK_PROMPTS = [
  'Complete these notes before the next class.',
  'Bring your notebook tomorrow.',
  'Revise Exercise 3 before the next lecture.',
  'These questions are important for your upcoming examination.',
];

export function RichNotesEditor({
  value,
  onChange,
  label = "Teacher's Message / Instructions (Optional)",
  placeholder = 'Write optional guidance for students (e.g., Complete these notes before the next class, important exam topics, revision instructions)...',
  rows = 4,
}: {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  placeholder?: string;
  rows?: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const applyWrap = (prefix: string, suffix: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${prefix}${fallbackText}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallbackText;
    const next = `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`;
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + selected.length + suffix.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const applyListPrefix = (kind: 'ul' | 'ol') => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const selected = value.slice(start, end);

    if (selected.trim()) {
      const formatted = selected
        .split('\n')
        .map((line, i) => {
          const clean = line.replace(/^([-*•]|\d+[.)])\s+/, '').trim();
          if (!clean) return '';
          return kind === 'ul' ? `- ${clean}` : `${i + 1}. ${clean}`;
        })
        .filter(Boolean)
        .join('\n');
      const next = `${value.slice(0, start)}${formatted}${value.slice(end)}`;
      onChange(next);
      return;
    }

    const needsNewline = value.length > 0 && !value.endsWith('\n');
    const insertion = `${needsNewline ? '\n' : ''}${kind === 'ul' ? '- ' : '1. '}`;
    onChange(`${value.slice(0, start)}${insertion}${value.slice(end)}`);
    requestAnimationFrame(() => {
      el?.focus();
    });
  };

  const appendSuggestion = (sentence: string) => {
    const trimmed = value.trim();
    const next = trimmed ? `${trimmed}\n- ${sentence}` : `- ${sentence}`;
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-200">{label}</label>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              applyWrap('**', '**', 'important note');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#060B18] border border-slate-700 text-[11px] font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
            title="Bold (**text**)"
          >
            <Bold className="w-3.5 h-3.5" />
            Bold
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              applyWrap('*', '*', 'emphasis');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#060B18] border border-slate-700 text-[11px] font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
            title="Italic (*text*)"
          >
            <Italic className="w-3.5 h-3.5" />
            Italic
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              applyListPrefix('ul');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#060B18] border border-slate-700 text-[11px] font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
            title="Bullet List"
          >
            <List className="w-3.5 h-3.5" />
            Bullets
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              applyListPrefix('ol');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#060B18] border border-slate-700 text-[11px] font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
            title="Numbered List"
          >
            <ListOrdered className="w-3.5 h-3.5" />
            Numbered
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors ${
              previewMode
                ? 'bg-[#39FF14]/15 border-[#39FF14]/60 text-[#39FF14]'
                : 'bg-[#060B18] border-slate-700 text-slate-300 hover:border-[#39FF14]'
            }`}
          >
            {previewMode ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {previewMode ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>

      {previewMode ? (
        value.trim() ? (
          <FormattedTeacherNotes content={value} label={label} />
        ) : (
          <div className="rounded-lg bg-[#060B18] border border-slate-800 p-4 text-xs text-slate-500">
            Nothing written yet. Switch back to Edit to add optional instructions for students.
          </div>
        )
      ) : (
        <textarea
          ref={textareaRef}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg bg-[#060B18] border border-slate-800 focus:border-[#00D4FF] focus:outline-none px-3.5 py-2.5 text-xs text-white leading-relaxed"
        />
      )}

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-slate-500 mr-1">Quick insert:</span>
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => appendSuggestion(prompt)}
            className="px-2 py-1 rounded bg-[#060B18] border border-slate-800 text-slate-400 hover:border-[#00D4FF] hover:text-slate-200 transition-colors text-left"
          >
            + {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
