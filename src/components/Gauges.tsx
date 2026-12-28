import React from 'react';

interface RadialGaugeProps {
  value: number; // 0-100
  label: string;
  sublabel?: string;
  color: string;
  unit?: string;
  size?: number;
}

export const RadialGauge: React.FC<RadialGaugeProps> = ({
  value,
  label,
  sublabel,
  color,
  unit = '%',
  size = 132,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const strokeWidth = 11;
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const arcFraction = 0.75; // 270 deg gauge
  const arcLen = circ * arcFraction;
  const dashOffset = arcLen * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-[225deg]"
          aria-label={`${label}: ${clamped.toFixed(1)}${unit}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#E5EDE7"
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLen} ${circ}`}
            strokeLinecap="round"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${arcLen} ${circ}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.16,1,0.3,1), stroke 250ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className="font-mono text-2xl font-semibold text-[#0F1F17] tabular-nums">
            {clamped.toFixed(0)}
            <span className="text-sm font-normal text-[#4A6054]">{unit}</span>
          </span>
          <span className="text-[11px] font-medium text-[#4A6054]">{label}</span>
        </div>
      </div>
      {sublabel && <p className="mt-1 text-center text-xs font-medium text-[#4A6054]">{sublabel}</p>}
    </div>
  );
};

interface WaterTankVisualProps {
  levelPct: number;
  capacityL: number;
  minSafePct: number;
}

export const WaterTankVisual: React.FC<WaterTankVisualProps> = ({
  levelPct,
  capacityL,
  minSafePct,
}) => {
  const clamped = Math.max(0, Math.min(100, levelPct));
  const currentL = Math.round((clamped / 100) * capacityL);
  const isLow = clamped <= minSafePct;

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-28 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-[#334B3E]/25 bg-[#F0F7FA]">
        <div
          className={`absolute bottom-0 left-0 right-0 transition-all duration-500 ${
            isLow ? 'bg-[#DC2626]/80' : 'bg-gradient-to-t from-[#0369A1] to-[#38BDF8]'
          }`}
          style={{ height: `${clamped}%` }}
        />
        {/* Safety threshold marker line */}
        <div
          className="absolute left-0 right-0 border-t border-dashed border-[#DC2626]/80"
          style={{ bottom: `${minSafePct}%` }}
          title={`ระดับป้องกันน้ำแห้ง ${minSafePct}%`}
        />
        {/* Tick marks */}
        {[25, 50, 75].map((tick) => (
          <div
            key={tick}
            className="absolute right-0 h-px w-2 bg-[#0F1F17]/25"
            style={{ bottom: `${tick}%` }}
          />
        ))}
      </div>
      <div className="space-y-1">
        <p className="font-mono text-2xl font-semibold text-[#0F1F17] tabular-nums">
          {clamped.toFixed(1)}%
        </p>
        <p className="text-xs text-[#4A6054] tabular-nums">
          {currentL.toLocaleString()} / {capacityL.toLocaleString()} ลิตร
        </p>
        <p className={`text-xs font-medium ${isLow ? 'text-[#DC2626]' : 'text-[#0284C7]'}`}>
          {isLow ? `ต่ำกว่าเกณฑ์ปลอดภัย (${minSafePct}%)` : `พร้อมจ่ายน้ำ · เกณฑ์ตัดปั๊ม ${minSafePct}%`}
        </p>
      </div>
    </div>
  );
};
