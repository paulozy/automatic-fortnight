interface CoinsDisplayProps {
  amount: number;
}

export function CoinsDisplay({ amount }: CoinsDisplayProps) {
  return (
    <div className="flex items-center gap-2 bg-[rgba(240,192,64,0.15)] border border-gold/30 rounded-pill px-3 py-1">
      {/* Coin ball */}
      <div className="w-5 h-5 rounded-full bg-[radial-gradient(circle_at_35%_35%,#ffe08a,#c9920a)]" />
      <span className="font-display font-bold text-gold">{amount.toLocaleString()}</span>
    </div>
  );
}
