export default function TypingIndicator({ name }: { name: string }) {
  return (
    <div className="mb-3 flex items-center gap-2 pl-12 text-sm text-muted">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="inline-block h-1.5 w-1.5 rounded-full bg-muted"
            style={{ animation: 'typing 1.4s infinite ease-in-out both', animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
      {name} is typing...
    </div>
  );
}
