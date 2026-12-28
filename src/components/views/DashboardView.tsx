import React from 'react';
import {
  AlertTriangle,
  CloudRain,
  Droplets,
  Gauge,
  Power,
  Sprout,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { HourlyMoistureChart, WaterUsageBarChart } from '../Charts';
import { Garden3D } from '../Garden3D';
import { RadialGauge, WaterTankVisual } from '../Gauges';
import { FarmState, ZoneId } from '../../types/farm';
import {
  formatDuration,
  formatThaiDateTime,
  getEventTypeLabel,
  getMoistureMeta,
  getOverallAverageMoisture,
  getZoneAverageMoisture,
} from '../../utils/moisture';

interface DashboardViewProps {
  state: FarmState;
  onOpen3D: () => void;
  onOpenReports: () => void;
  onTogglePump: () => void;
  onToggleZone: (zoneId: ZoneId, durationSec?: number) => void;
  onSetPlantMoisture: (plantId: string, moisture: number) => void;
  onRefillTank: () => void;
  onSimulateRain: () => void;
  onSimulateDrought: () => void;
  onSetSimSpeed: (speed: 1 | 5 | 20) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onOpen3D,
  onOpenReports,
  onTogglePump,
  onToggleZone,
  onSetPlantMoisture,
  onRefillTank,
  onSimulateRain,
  onSimulateDrought,
  onSetSimSpeed,
}) => {
  const avgMoisture = getOverallAverageMoisture(state);
  const avgMeta = getMoistureMeta(avgMoisture);
  const wateringZoneIds = new Set(
    state.pumpOn && !state.emergencyStop
      ? state.zones.filter((z) => z.sprinklerOn).map((z) => z.id)
      : [],
  );
  const plantsReceivingWater = state.plants.filter((p) => wateringZoneIds.has(p.zoneId)).length;
  const dryPlantsCount = state.plants.filter((p) => p.moisture <= 30).length;

  return (
    <div className="space-y-6">
      {/* Safety alert banner if active */}
      {state.lastSafetyAlert && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="leading-relaxed">{state.lastSafetyAlert}</p>
        </div>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-flat rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#4A6054]">
            <span>จำนวนต้นไม้ทั้งหมด</span>
            <Sprout className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#0F1F17] tabular-nums">
            {state.plants.length}
            <span className="ml-1.5 font-sans text-sm font-normal text-[#4A6054]">ต้น</span>
          </p>
          <p className="mt-1.5 text-xs text-[#4A6054]">
            4 โซน · กำลังได้รับน้ำ{' '}
            <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
              {plantsReceivingWater}
            </span>{' '}
            ต้น
            {dryPlantsCount > 0 && (
              <>
                {' '}
                · ดินแห้ง <span className="font-mono font-semibold text-[#DC2626] tabular-nums">{dryPlantsCount}</span>
              </>
            )}
          </p>
        </div>

        <div className="card-flat rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#4A6054]">
            <span>ความชื้นในดินเฉลี่ย</span>
            <Gauge className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#0F1F17] tabular-nums">
            {avgMoisture.toFixed(1)}
            <span className="ml-1 font-sans text-sm font-normal text-[#4A6054]">%</span>
          </p>
          <p className="mt-1.5 text-xs font-medium" style={{ color: avgMeta.color }}>
            {avgMeta.label} · {avgMeta.range}
          </p>
        </div>

        <div className="card-flat rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#4A6054]">
            <span>อากาศ (DHT22 จำลอง)</span>
            <Thermometer className="h-4 w-4 text-[#D97706]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#0F1F17] tabular-nums">
            {state.airTempC.toFixed(1)}
            <span className="ml-0.5 font-sans text-sm font-normal text-[#4A6054]">°C</span>
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#4A6054] tabular-nums">
            <Wind className="h-3.5 w-3.5 text-[#0284C7]" />
            ความชื้นอากาศ {state.airHumidityPct.toFixed(0)}%
          </p>
        </div>

        <div className="card-flat rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-[#4A6054]">
            <span>การใช้น้ำวันนี้ & ปั๊มน้ำ</span>
            <Droplets className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="mt-2 font-mono text-3xl font-semibold text-[#0F1F17] tabular-nums">
            {state.dailyWaterUsedL.toFixed(1)}
            <span className="ml-1 font-sans text-sm font-normal text-[#4A6054]">ลิตร</span>
          </p>
          <p className="mt-1.5 text-xs text-[#4A6054]">
            ปั๊มน้ำ:{' '}
            <span
              className={`font-semibold ${
                state.emergencyStop
                  ? 'text-[#DC2626]'
                  : state.pumpOn
                    ? 'text-[#15803D]'
                    : 'text-[#4A6054]'
              }`}
            >
              {state.emergencyStop ? 'หยุดฉุกเฉิน' : state.pumpOn ? 'กำลังทำงาน' : 'ปิดอยู่'}
            </span>{' '}
            · โหมด {state.mode === 'auto' ? 'อัตโนมัติ' : 'กำหนดเอง'}
          </p>
        </div>
      </div>

      {/* Main Split: Live 3D Garden Preview + Gauges & Quick Controls */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <Garden3D
            state={state}
            compact
            onExpandFull={onOpen3D}
            onTogglePump={onTogglePump}
            onToggleZone={onToggleZone}
            onSetPlantMoisture={onSetPlantMoisture}
            onRefillTank={onRefillTank}
            onSetSimSpeed={onSetSimSpeed}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="card-flat flex-1 rounded-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#0F1F17]">
                ตัวชี้วัดหลัก & ถังเก็บน้ำ
              </h3>
              <span className="text-xs text-[#4A6054]">จำลองเรียลไทม์</span>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 items-center">
              <RadialGauge
                value={avgMoisture}
                label="ความชื้นเฉลี่ย"
                sublabel={avgMeta.shortLabel}
                color={avgMeta.color}
              />
              <WaterTankVisual
                levelPct={state.tankLevelPct}
                capacityL={state.tankCapacityL}
                minSafePct={state.minTankLevelPct}
              />
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-[#0F1F17]/8 pt-4">
              <button
                type="button"
                onClick={onTogglePump}
                disabled={state.emergencyStop}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  state.pumpOn
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {state.pumpOn ? 'ปิดปั๊มน้ำหลัก' : 'เปิดปั๊มน้ำหลัก'}
              </button>
              <button
                type="button"
                onClick={onSimulateRain}
                className="flex items-center gap-1.5 rounded-xl bg-[#E0F2FE] px-3 py-2 text-xs font-medium text-[#0369A1] transition-colors hover:bg-[#BAE6FD] whitespace-nowrap shrink-0"
              >
                <CloudRain className="h-3.5 w-3.5" />
                จำลองฝนตก
              </button>
              <button
                type="button"
                onClick={onSimulateDrought}
                className="flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] px-3 py-2 text-xs font-medium text-[#92400E] transition-colors hover:bg-[#FDE68A] whitespace-nowrap shrink-0"
              >
                <Sun className="h-3.5 w-3.5" />
                จำลองอากาศแล้ง
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Zones Moisture Progress Bar Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {state.zones.map((z) => {
          const avg = getZoneAverageMoisture(state, z.id);
          const meta = getMoistureMeta(avg);
          const isRunning = state.pumpOn && z.sprinklerOn && !state.emergencyStop;
          return (
            <div key={z.id} className="card-flat rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#4A6054]">{z.code}</p>
                  <h4 className="font-display text-base font-semibold text-[#0F1F17]">{z.name}</h4>
                </div>
                <span className="font-mono text-lg font-semibold tabular-nums" style={{ color: meta.color }}>
                  {avg.toFixed(0)}%
                </span>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EAF2EC]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${avg}%`, backgroundColor: meta.color }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs text-[#4A6054]">
                <span>เป้าหมาย {z.targetMoisture}% · {meta.shortLabel}</span>
                <button
                  type="button"
                  onClick={() => onToggleZone(z.id)}
                  className={`font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isRunning ? 'text-[#0284C7] hover:text-[#0369A1]' : 'text-[#15803D] hover:text-[#166534]'
                  }`}
                >
                  {isRunning ? 'กำลังรด · ปิด' : 'รดน้ำเลย'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card-flat rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F1F17]">
                แนวโน้มความชื้นในดินรายชั่วโมง
              </h3>
              <p className="text-xs text-[#4A6054]">เปรียบเทียบข้อมูลเซนเซอร์ทั้ง 4 โซน</p>
            </div>
          </div>
          <HourlyMoistureChart data={state.hourlyTrend} />
        </div>

        <div className="card-flat rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F1F17]">
                ปริมาณการใช้น้ำรายวัน (7 วันล่าสุด)
              </h3>
              <p className="text-xs text-[#4A6054]">หน่วยเป็นลิตร · อัปเดตจากระบบจำลอง</p>
            </div>
          </div>
          <WaterUsageBarChart data={state.dailyStats} />
        </div>
      </div>

      {/* Recent Watering History */}
      <div className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0F1F17]">
              ประวัติการรดน้ำและเหตุการณ์ล่าสุด
            </h3>
            <p className="text-xs text-[#4A6054]">บันทึกทุกคำสั่งอัตโนมัติ กำหนดเอง และระบบป้องกัน</p>
          </div>
          <button
            type="button"
            onClick={onOpenReports}
            className="rounded-lg bg-[#EAF2EC] px-3 py-1.5 text-xs font-medium text-[#15803D] transition-colors hover:bg-[#DCFCE7] whitespace-nowrap shrink-0"
          >
            ดูรายงานทั้งหมด
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#0F1F17]/10 text-xs font-medium text-[#4A6054]">
                <th className="pb-2.5 pr-4">เวลา</th>
                <th className="pb-2.5 pr-4">โซน / อุปกรณ์</th>
                <th className="pb-2.5 pr-4">เหตุการณ์</th>
                <th className="pb-2.5 pr-4">ระยะเวลา</th>
                <th className="pb-2.5 pr-4 text-right">น้ำที่ใช้</th>
                <th className="pb-2.5">หมายเหตุ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F1F17]/6 text-[13px]">
              {state.logs.slice(0, 6).map((log) => (
                <tr key={log.id} className="hover:bg-[#F7FAF8]">
                  <td className="py-2.5 pr-4 font-mono text-xs text-[#4A6054] whitespace-nowrap tabular-nums">
                    {formatThaiDateTime(log.timestamp)}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-[#0F1F17] whitespace-nowrap">
                    {log.zoneName}
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-[#334B3E]">
                    {getEventTypeLabel(log.eventType)} · {log.triggerSource}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-[#4A6054] whitespace-nowrap tabular-nums">
                    {log.durationSec > 0 ? formatDuration(log.durationSec) : '–'}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs text-[#0284C7] whitespace-nowrap tabular-nums">
                    {log.waterUsedL > 0 ? `${log.waterUsedL.toFixed(1)} L` : '–'}
                  </td>
                  <td className="py-2.5 text-xs text-[#4A6054]">{log.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
