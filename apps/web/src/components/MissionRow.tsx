export function MissionRow() {
  return (
    <div className="flex items-center gap-3 px-3 py-3 bg-bg1 border border-line rounded-btn opacity-65">
      <div className="w-8 h-8 rounded bg-bg3" />
      <div className="flex-1">
        <p className="font-body text-sm">Missoes diarias (em breve)</p>
        <div className="h-1.5 bg-bg3 rounded-full mt-1 w-3/4" />
      </div>
      <span className="font-mono text-xs text-gold">---</span>
    </div>
  );
}
