interface WinProbBarProps {
  you: number;
  opp: number;
}

export function WinProbBar({ you, opp }: WinProbBarProps) {
  return (
    <div className="w-full">
      <div className="flex justify-between mb-1">
        <span className="font-display font-black text-teal">{you}%</span>
        <span className="font-display font-black text-red/80">{opp}%</span>
      </div>
      <div className="flex h-3 rounded-full overflow-hidden">
        <div
          className="bg-gradient-to-r from-[#2563EB] to-teal transition-all duration-500"
          style={{ width: `${you}%` }}
        />
        <div
          className="bg-red/50 transition-all duration-500"
          style={{ width: `${opp}%` }}
        />
      </div>
    </div>
  );
}
