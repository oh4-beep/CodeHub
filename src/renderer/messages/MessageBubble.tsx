import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import type { Message } from '../../types';

function time(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MessageBubble({
  message,
  userName,
}: {
  message: Message;
  userName: string;
}) {
  if (message.isUser) {
    return (
      <div className="mb-4 flex flex-col items-end">
        <span className="mb-1 text-xs text-muted">
          {userName} · {time(message.timestamp)}
        </span>
        <p className="max-w-xl text-right text-[15px] text-primary">{message.content}</p>
      </div>
    );
  }

  const accents: Record<string, string> = {
    work_update: 'border-l-[3px] border-primary pl-3',
    help_request: 'border-l-[3px] border-warning bg-surface pl-3 py-2 rounded-r-input',
    web_search: 'italic text-secondary',
    completion: 'border-l-[3px] border-success pl-3',
  };

  const icons: Record<string, string> = {
    work_update: '🔨 ',
    help_request: '⚠️ ',
    web_search: '🌐 ',
    completion: '✅ ',
    introduction: '👋 ',
  };

  return (
    <div className="mb-4 flex gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F0F0] text-xs font-bold text-primary">
        {message.agentMonogram}
      </div>
      <div className="min-w-0 flex-1 max-w-2xl">
        <div className="mb-1 text-xs text-muted">
          {message.agentName} · {time(message.timestamp)}
        </div>
        <div
          className={`rounded-card border border-border bg-surface px-4 py-3 text-[15px] text-primary ${
            accents[message.type] ?? ''
          }`}
        >
          {(icons[message.type] ?? '') && <span>{icons[message.type]}</span>}
          <Markdown content={message.content} />
          {message.codeSnippet && (
            <pre className="mt-3 overflow-x-auto rounded-code border border-code-border bg-code-bg p-3 font-mono text-sm">
              <code>{message.codeSnippet}</code>
            </pre>
          )}
          {message.type === 'help_request' && (
            <button className="mt-2 text-sm font-medium text-primary underline">
              Reply
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Markdown({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeHighlight]}
      components={{
        code({ className, children, ...props }) {
          const inline = !className;
          if (inline) {
            return (
              <code className="rounded border border-code-border bg-code-bg px-1 font-mono text-sm" {...props}>
                {children}
              </code>
            );
          }
          return <code className={className} {...props}>{children}</code>;
        },
        pre({ children }) {
          return (
            <pre className="my-2 overflow-x-auto rounded-code border border-code-border bg-code-bg p-3 font-mono text-sm">
              {children}
            </pre>
          );
        },
        p({ children }) {
          return <span className="block whitespace-pre-wrap">{children}</span>;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
