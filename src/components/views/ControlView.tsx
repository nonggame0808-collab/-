import React, { useState } from 'react';
import {
  AlertOctagon,
  CloudRain,
  Droplets,
  Pause,
  Play,
  Power,
  RotateCcw,
  ShieldCheck,
  Sun,
  Timer,
} from 'lucide-react';
import { WaterTankVisual } from '../Gauges';
import { ControlMode, FarmState, ZoneId } from '../../types/farm';
import { formatDuration, getMoistureMeta, getZoneAverageMoisture } from '../../utils/moisture';

interface ControlViewProps {
  state: FarmState;
  onSetMode: (mode: ControlMode) => void;
  onTogglePump: (force?: boolean) => void;
  onToggleZone: (zoneId: ZoneId, durationSec?: number) => void;
  onEmergencyStop: () => void;
  onResetEmergency: () => void;
  onSetDryRunProtection: (enabled: boolean, minTankPct?: number) => void;
  onSetEnvironment: (patch: { airTempC?: number; airHumidityPct?: number }) => void;
  onSetSimControls: (patch: { simSpeed?: 1 | 5 | 20; simPaused?: boolean }) => void;
  onRefillTank: () => void;
  onSimulateRain: () => void;
  onSimulateDrought: () => void;
}

export const ControlView: React.FC<ControlViewProps> = ({
  state,
  onSetMode,
  onTogglePump,
  onToggleZone,
  onEmergencyStop,
  onResetEmergency,
  onSetDryRunProtection,
  onSetEnvironment,
  onSetSimControls,
  onRefillTank,
  onSimulateRain,
  onSimulateDrought,
}) => {
  const [manualDuration, setManualDuration] = useState<number>(30);

  return (
    <div className="space-y-6">
      {/* Emergency Stop Control Strip */}
      <div
        className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${
          state.emergencyStop
            ? 'border-red-300 bg-red-50'
            : 'border-[#0F1F17]/10 bg-white'
        }`}
      >
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0F1F17]">
            {state.emergencyStop ? 'ระบบอยู่ในสถานะหยุดฉุกเฉิน (Emergency Stop)' : 'โหมดควบคุมและระบบความปลอดภัย'}
          </h3>
          <p className="mt-1 text-sm text-[#4A6054]">
            {state.emergencyStop
              ? 'ปั๊มน้ำและวาล์วทุกโซนถูกตัดการทำงานแล้ว กรุณาตรวจสอบก่อนปลดล็อก'
              : 'สลับระหว่างโหมดอัตโนมัติ (Automatic) และโหมดสั่งงานด้วยตนเอง (Manual)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {state.emergencyStop ? (
            <button
              type="button"
              onClick={onResetEmergency}
              className="flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              ปลดล็อกระบบฉุกเฉิน
            </button>
          ) : (
            <button
              type="button"
              onClick={onEmergencyStop}
              className="flex items-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
            >
              <AlertOctagon className="h-4 w-4" />
              หยุดระบบฉุกเฉิน
            </button>
          )}
        </div>
      </div>

      {/* Mode Switch + Master Pump + Dry-run Safety */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Operating Mode */}
        <div className="card-flat rounded-2xl p-5">
          <h4 className="font-display text-base font-semibold text-[#0F1F17]">
            เลือกรูปแบบการทำงาน
          </h4>
          <p className="mt-1 text-xs text-[#4A6054]">
            Automatic จะตรวจความชื้นและรดน้ำให้อัตโนมัติพร้อมหยุดเมื่อถึงเป้าหมาย
          </p>
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#EAF2EC] p-1">
            <button
              type="button"
              onClick={() => onSetMode('auto')}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                state.mode === 'auto'
                  ? 'bg-white text-[#15803D] shadow-xs'
                  : 'text-[#4A6054] hover:text-[#0F1F17]'
              }`}
            >
              Automatic
            </button>
            <button
              type="button"
              onClick={() => onSetMode('manual')}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                state.mode === 'manual'
                  ? 'bg-white text-[#0284C7] shadow-xs'
                  : 'text-[#4A6054] hover:text-[#0F1F17]'
              }`}
            >
              Manual
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#4A6054]">
            {state.mode === 'auto'
              ? 'กำลังทำงานอัตโนมัติ: ระบบจะเปิดปั๊มน้ำและวาล์วเฉพาะโซนที่ความชื้นต่ำกว่าเกณฑ์ขั้นต่ำ'
              : 'กำลังควบคุมด้วยตนเอง: ผู้ใช้สามารถเปิด/ปิดปั๊มน้ำและสปริงเกอร์แต่ละโซนได้โดยตรง'}
          </p>
        </div>

        {/* Master Pump Control */}
        <div className="card-flat rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base font-semibold text-[#0F1F17]">ปั๊มน้ำหลัก</h4>
            <span
              className={`text-xs font-semibold ${
                state.emergencyStop
                  ? 'text-[#DC2626]'
                  : state.pumpOn
                    ? 'text-[#15803D]'
                    : 'text-[#4A6054]'
              }`}
            >
              {state.emergencyStop ? 'ตัดไฟฉุกเฉิน' : state.pumpOn ? 'ON · กำลังทำงาน' : 'OFF · ปิดอยู่'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#4A6054]">
            ควบคุมรีเลย์จำลองของปั๊มน้ำหลัก (DC 12V · 16 ลิตร/นาที)
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => onTogglePump(true)}
              disabled={state.emergencyStop || state.pumpOn}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Power className="h-3.5 w-3.5" />
              เปิดปั๊มน้ำ
            </button>
            <button
              type="button"
              onClick={() => onTogglePump(false)}
              disabled={!state.pumpOn}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0F1F17] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#24392E] disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              ปิดปั๊มน้ำ
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[#0F1F17]/8 pt-3 text-xs text-[#4A6054]">
            <label className="flex items-center gap-2 font-medium text-[#0F1F17]">
              <input
                type="checkbox"
                checked={state.dryRunProtection}
                onChange={(e) => onSetDryRunProtection(e.target.checked)}
                className="h-4 w-4 accent-[#15803D]"
              />
              <ShieldCheck className="h-4 w-4 text-[#15803D]" />
              ป้องกันปั๊มไหม้เมื่อน้ำต่ำ
            </label>
            <span className="font-mono tabular-nums">&lt; {state.minTankLevelPct}%</span>
          </div>
        </div>

        {/* Water Tank Status */}
        <div className="card-flat rounded-2xl p-5">
          <h4 className="mb-3 font-display text-base font-semibold text-[#0F1F17]">
            ระดับน้ำในถังเก็บน้ำ
          </h4>
          <WaterTankVisual
            levelPct={state.tankLevelPct}
            capacityL={state.tankCapacityL}
            minSafePct={state.minTankLevelPct}
          />
          <button
            type="button"
            onClick={onRefillTank}
            className="mt-3 w-full rounded-xl bg-[#E0F2FE] py-2 text-xs font-semibold text-[#0369A1] transition-colors hover:bg-[#BAE6FD]"
          >
            เติมน้ำจำลองให้เต็ม 100%
          </button>
        </div>
      </div>

      {/* Per-Zone Sprinkler Manual Control + Timer */}
      <div className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="font-display text-base font-semibold text-[#0F1F17]">
              ควบคุมสปริงเกอร์รายโซน & ตั้งเวลารดน้ำด่วน
            </h4>
            <p className="text-xs text-[#4A6054]">
              เลือกเวลาที่ต้องการแล้วกดเปิดแบบตั้งเวลาได้ทันที
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Timer className="h-4 w-4 text-[#0284C7]" />
            <span className="text-[#4A6054]">ระยะเวลาตั้งรด:</span>
            <select
              value={manualDuration}
              onChange={(e) => setManualDuration(Number(e.target.value))}
              className="rounded-lg border border-[#0F1F17]/15 bg-[#F7FAF8] px-2.5 py-1.5 font-mono text-xs font-medium text-[#0F1F17]"
            >
              <option value={15}>15 วินาที</option>
              <option value={30}>30 วินาที</option>
              <option value={60}>1 นาที</option>
              <option value={120}>2 นาที</option>
              <option value={300}>5 นาที</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {state.zones.map((z) => {
            const avg = getZoneAverageMoisture(state, z.id);
            const meta = getMoistureMeta(avg);
            const isFlowing = state.pumpOn && z.sprinklerOn && !state.emergencyStop;
            return (
              <div
                key={z.id}
                className="flex flex-col justify-between rounded-xl border border-[#0F1F17]/10 bg-[#F9FCFA] p-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#4A6054]">{z.code}</span>
                    <span className="font-mono text-sm font-semibold tabular-nums" style={{ color: meta.color }}>
                      {avg.toFixed(1)}%
                    </span>
                  </div>
                  <h5 className="font-display text-base font-semibold text-[#0F1F17]">{z.name}</h5>
                  <p className="mt-1 text-xs text-[#4A6054]">
                    {isFlowing
                      ? z.manualTimerSec > 0
                        ? `กำลังรดน้ำ · เหลือ ${formatDuration(z.manualTimerSec)}`
                        : 'กำลังรดน้ำอยู่'
                      : `ปิดอยู่ · เป้าหมาย ${z.targetMoisture}%`}
                  </p>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleZone(z.id)}
                    disabled={state.emergencyStop}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold text-white transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 ${
                      z.sprinklerOn
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                        : 'bg-[#0284C7] hover:bg-[#0369A1]'
                    }`}
                  >
                    {z.sprinklerOn ? 'ปิดวาล์ว' : 'เปิดวาล์ว'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleZone(z.id, manualDuration)}
                    disabled={state.emergencyStop}
                    className="flex items-center justify-center gap-1 rounded-lg bg-[#EAF2EC] px-2.5 py-2 text-xs font-medium text-[#15803D] transition-colors hover:bg-[#DCFCE7] disabled:opacity-45 whitespace-nowrap shrink-0"
                    title={`รดน้ำตั้งเวลา ${manualDuration} วินาที`}
                  >
                    <Timer className="h-3.5 w-3.5" />
                    ตั้งเวลา
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Simulation Sandbox Environment Controls */}
      <div className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="font-display text-base font-semibold text-[#0F1F17]">
              ห้องทดลองจำลองสภาพแวดล้อม (Simulation Sandbox)
            </h4>
            <p className="text-xs text-[#4A6054]">
              ปรับอุณหภูมิ ความชื้นอากาศ ความเร็วการจำลอง หรือทดสอบสถานการณ์ฝนตก/อากาศแล้งเพื่อดูการตอบสนองของระบบ
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSetSimControls({ simPaused: !state.simPaused })}
              className="flex items-center gap-1.5 rounded-lg bg-[#EAF2EC] px-3 py-1.5 text-xs font-medium text-[#0F1F17] hover:bg-[#DCFCE7] whitespace-nowrap shrink-0"
            >
              {state.simPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {state.simPaused ? 'ดำเนินการต่อ' : 'หยุดชั่วคราว'}
            </button>
            <div className="flex items-center rounded-lg bg-[#EAF2EC] p-0.5 text-xs font-mono tabular-nums">
              {([1, 5, 20] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onSetSimControls({ simSpeed: spd })}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                    state.simSpeed === spd ? 'bg-white text-[#0F1F17] shadow-xs' : 'text-[#4A6054]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#0F1F17]">อุณหภูมิอากาศ</span>
              <span className="font-mono font-semibold text-[#D97706] tabular-nums">
                {state.airTempC.toFixed(1)} °C
              </span>
            </div>
            <input
              type="range"
              min={18}
              max={42}
              step={0.5}
              value={state.airTempC}
              onChange={(e) => onSetEnvironment({ airTempC: Number(e.target.value) })}
              className="farm-slider w-full"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-[#0F1F17]">ความชื้นสัมพัทธ์อากาศ</span>
              <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
                {state.airHumidityPct.toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={95}
              step={1}
              value={state.airHumidityPct}
              onChange={(e) => onSetEnvironment({ airHumidityPct: Number(e.target.value) })}
              className="farm-slider hydro-slider w-full"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <button
              type="button"
              onClick={onSimulateRain}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E0F2FE] px-3 py-2 text-xs font-semibold text-[#0369A1] hover:bg-[#BAE6FD] whitespace-nowrap shrink-0"
            >
              <CloudRain className="h-3.5 w-3.5" />
              จำลองฝนตก
            </button>
            <button
              type="button"
              onClick={onSimulateDrought}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FEF3C7] px-3 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FDE68A] whitespace-nowrap shrink-0"
            >
              <Sun className="h-3.5 w-3.5" />
              จำลองร้อนแล้ง
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#0F1F17]/8 pt-4 text-xs text-[#4A6054]">
          <div className="flex items-center gap-1.5">
            <Droplets className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>เกณฑ์ตัดปั๊มป้องกันน้ำแห้ง:</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={5}
              max={40}
              step={5}
              value={state.minTankLevelPct}
              onChange={(e) => onSetDryRunProtection(state.dryRunProtection, Number(e.target.value))}
              className="farm-slider hydro-slider w-36"
            />
            <span className="font-mono font-semibold text-[#0F1F17] tabular-nums">
              {state.minTankLevelPct}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
