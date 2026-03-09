"use client";

interface HealthBarProps {
  healthFactor: number;
}

function getHealthColor(hf: number): string {
  if (hf >= 2.0) return "bg-green-500";
  if (hf >= 1.5) return "bg-green-400";
  if (hf >= 1.2) return "bg-yellow-500";
  if (hf >= 1.0) return "bg-orange-500";
  return "bg-red-500";
}

function getHealthLabel(hf: number): string {
  if (!isFinite(hf)) return "No Borrows";
  if (hf >= 2.0) return "Safe";
  if (hf >= 1.5) return "Good";
  if (hf >= 1.2) return "Moderate";
  if (hf >= 1.0) return "At Risk";
  return "Liquidatable";
}

export function HealthBar({ healthFactor }: HealthBarProps) {
  const displayHF = isFinite(healthFactor)
    ? healthFactor.toFixed(2)
    : "\u221E";
  const percentage = isFinite(healthFactor)
    ? Math.min((healthFactor / 3) * 100, 100)
    : 100;
  const color = getHealthColor(healthFactor);
  const label = getHealthLabel(healthFactor);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Health Factor</span>
        <span className="font-mono font-bold">{displayHF}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="text-xs text-muted-foreground text-right">{label}</div>
    </div>
  );
}
