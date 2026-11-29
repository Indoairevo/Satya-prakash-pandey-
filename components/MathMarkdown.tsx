import React, { useState } from 'react';
import 'katex/dist/katex.min.css';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, Terminal } from 'lucide-react';

/**
 * Normalizes common AI LaTeX delimiters (\[...\] and \(...\)) into
 * standard remark-math syntax ($$...$$ and $...$) while leaving code fences untouched.
 */
function normalizeMathDelimiters(raw: string): string {
  if (!raw) return '';
  const parts = raw.split(/(```[\s\S]*?```)/g);
  return parts
    .map((segment) => {
      if (segment.startsWith('```')) return segment;
      return segment
        .replace(/\\\[([\s\S]*?)\\\]/g, (_m, expr) => `\n$$\n${expr.trim()}\n$$\n`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_m, expr) => `$${expr.trim()}$`);
    })
    .join('');
}

const CodeBlock: React.FC<{ language: string; value: string }> = ({ language, value }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="relative my-4 rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950 text-slate-100 shadow-md">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400 font-mono">
        <span className="flex items-center gap-1.5 font-bold text-indigo-400 uppercase tracking-wider">
          <Terminal className="w-3.5 h-3.5" />
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <SyntaxHighlighter
        style={atomDark}
        language={language || 'text'}
        PreTag="div"
        customStyle={{ margin: 0, padding: '1rem', background: 'transparent', fontSize: '0.85rem' }}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
};

interface MathMarkdownProps {
  content: string;
  className?: string;
}

/**
 * Shared Markdown + KaTeX Physics/Maths Formula Renderer
 */
export const MathMarkdown: React.FC<MathMarkdownProps> = ({ content, className = '' }) => {
  const processed = normalizeMathDelimiters(content);

  return (
    <div className={`prose prose-slate max-w-none text-slate-800 text-[15px] leading-relaxed ${className}`}>
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          code({ inline, className: codeClassName, children, ...props }: any) {
            const match = /language-(\w+)/.exec(codeClassName || '');
            if (!inline && match) {
              return <CodeBlock language={match[1]} value={String(children).replace(/\n$/, '')} />;
            }
            return (
              <code
                className="bg-slate-100 text-indigo-700 px-1.5 py-0.5 rounded font-mono text-xs font-semibold"
                {...props}
              >
                {children}
              </code>
            );
          },
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 my-2 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 my-2 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="text-slate-700">{children}</li>,
          h1: ({ children }) => <h1 className="text-xl font-black text-slate-900 mt-4 mb-2 tracking-tight">{children}</h1>,
          h2: ({ children }) => <h2 className="text-lg font-bold text-slate-900 mt-3 mb-1.5">{children}</h2>,
          h3: ({ children }) => <h3 className="text-base font-bold text-slate-900 mt-2 mb-1">{children}</h3>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-indigo-500 pl-4 py-1 italic bg-indigo-50/40 rounded-r-lg text-slate-700 my-2">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="bg-slate-50 px-3 py-2 font-bold text-slate-700 text-left">{children}</th>,
          td: ({ children }) => <td className="px-3 py-2 border-t border-slate-100 text-slate-600">{children}</td>,
        }}
      >
        {processed}
      </Markdown>
    </div>
  );
};
