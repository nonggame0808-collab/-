import React from 'react';
import { Droplets, SlidersHorizontal } from 'lucide-react';
import { FarmState, ZoneConfig, ZoneId } from '../../types/farm';
import { getMoistureMeta, getZoneAverageMoisture } from '../../utils/moisture';

interface ZonesViewProps {
  state: FarmState;
  onUpdateZoneConfig: (
    zoneId: ZoneId,
    patch: Partial<Pick<ZoneConfig, 'targetMoisture' | 'minThreshold' | 'wateringDurationSec'>>,
  ) => void;
  onToggleZone: (zoneId: ZoneId) => void;
  onSetPlantMoisture: (plantId: string, moisture: number) => void;
}

export const ZonesView: React.FC<ZonesViewProps> = ({
  state,
  onUpdateZoneConfig,
  onToggleZone,
  onSetPlantMoisture,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-lg font-semibold text-[#0F1F17]">
          จัดการโซนสวนทั้ง 4 แปลง
        </h3>
        <p className="text-sm text-[#4A6054]">
          กำหนดค่าความชื้นเป้าหมาย เกณฑ์เริ่มรดน้ำอัตโนมัติ ระยะเวลารดน้ำ และทดสอบปรับค่าเซนเซอร์รายต้น
        </p>
      </div>

      {/* Soil Moisture Reference Guide */}
      <div className="card-flat grid grid-cols-2 gap-3 rounded-2xl p-4 sm:grid-cols-4 text-xs">
        {[
          { range: '0–30%', label: 'ดินแห้ง ต้องรดน้ำ', color: '#DC2626' },
          { range: '31–50%', label: 'ความชื้นต่ำ', color: '#D97706' },
          { range: '51–80%', label: 'ความชื้นเหมาะสม', color: '#15803D' },
          { range: '81–100%', label: 'ความชื้นสูง', color: '#0284C7' },
        ].map((band) => (
          <div key={band.range} className="flex items-center gap-2.5">
            <span
              className="h-3 w-3 shrink-0 rounded-sm"
              style={{ backgroundColor: band.color }}
              aria-hidden="true"
            />
            <div>
              <p className="font-mono font-semibold text-[#0F1F17] tabular-nums">{band.range}</p>
              <p className="text-[#4A6054]">{band.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {state.zones.map((zone) => {
          const avg = getZoneAverageMoisture(state, zone.id);
          const avgMeta = getMoistureMeta(avg);
          const zonePlants = state.plants.filter((p) => p.zoneId === zone.id);
          const isRunning = state.pumpOn && zone.sprinklerOn && !state.emergencyStop;

          return (
            <div key={zone.id} className="card-flat flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#4A6054]">
                      {zone.code} · อัตราไหล {zone.flowRateLpm} ลิตร/นาที · ใช้น้ำวันนี้{' '}
                      <span className="font-mono tabular-nums">{zone.waterUsedTodayL.toFixed(1)} L</span>
                    </p>
                    <h4 className="font-display text-xl font-semibold text-[#0F1F17]">
                      {zone.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleZone(zone.id)}
                    disabled={state.emergencyStop}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 ${
                      isRunning
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                        : 'bg-[#0284C7] hover:bg-[#0369A1]'
                    }`}
                  >
                    <Droplets className="h-3.5 w-3.5" />
                    {isRunning ? 'หยุดรดน้ำ' : 'เปิดสปริงเกอร์'}
                  </button>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#4A6054]">{zone.description}</p>

                {/* Zone average bar */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F1F17]">ความชื้นเฉลี่ยของโซน</span>
                    <span className="font-mono font-semibold tabular-nums" style={{ color: avgMeta.color }}>
                      {avg.toFixed(1)}% · {avgMeta.shortLabel}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAF2EC]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${avg}%`, backgroundColor: avgMeta.color }}
                    />
                  </div>
                </div>

                {/* Threshold Sliders */}
                <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl bg-[#F6FAF7] p-3.5 sm:grid-cols-3 text-xs">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[#4A6054]">
                        <SlidersHorizontal className="h-3 w-3" />
                        เริ่มรดต่ำกว่า
                      </span>
                      <span className="font-mono font-semibold text-[#D97706] tabular-nums">
                        {zone.minThreshold}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={65}
                      value={zone.minThreshold}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateZoneConfig(zone.id, {
                          minThreshold: val,
                          targetMoisture: Math.max(val + 10, zone.targetMoisture),
                        });
                      }}
                      className="farm-slider w-full"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#4A6054]">หยุดที่เป้าหมาย</span>
                      <span className="font-mono font-semibold text-[#15803D] tabular-nums">
                        {zone.targetMoisture}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={45}
                      max={95}
                      value={zone.targetMoisture}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateZoneConfig(zone.id, {
                          targetMoisture: val,
                          minThreshold: Math.min(val - 10, zone.minThreshold),
                        });
                      }}
                      className="farm-slider w-full"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#4A6054]">เวลารดต่อรอบ</span>
                      <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
                        {zone.wateringDurationSec} วิ.
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={180}
                      step={5}
                      value={zone.wateringDurationSec}
                      onChange={(e) =>
                        onUpdateZoneConfig(zone.id, {
                          wateringDurationSec: Number(e.target.value),
                        })
                      }
                      className="farm-slider hydro-slider w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Plant Roster Table */}
              <div className="mt-4 divide-y divide-[#0F1F17]/7 border-t border-[#0F1F17]/8">
                {zonePlants.map((plant) => {
                  const meta = getMoistureMeta(plant.moisture);
                  return (
                    <div
                      key={plant.id}
                      className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F1F17]">{plant.name}</p>
                        <p className="text-[11px] text-[#4A6054]">
                          {plant.species} · เหมาะสม {plant.idealMin}–{plant.idealMax}%
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={5}
                          max={98}
                          value={Math.round(plant.moisture)}
                          onChange={(e) => onSetPlantMoisture(plant.id, Number(e.target.value))}
                          aria-label={`ปรับความชื้นจำลอง ${plant.name}`}
                          className="farm-slider hydro-slider w-28"
                        />
                        <div className="w-24 text-right text-xs tabular-nums">
                          <span className="font-mono font-semibold" style={{ color: meta.color }}>
                            {plant.moisture.toFixed(0)}%
                          </span>
                          <span className="ml-1 text-[11px] text-[#4A6054]">{meta.shortLabel}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
