export function StreakDay() {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="w-10 h-10 rounded-btn bg-bg2 border border-line flex items-center justify-center">
          <span className="font-mono text-xs text-white/80">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}
