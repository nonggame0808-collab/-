import React, { useState } from 'react';
import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { FarmState, WateringSchedule, ZoneId } from '../../types/farm';
import { formatDuration, formatSimClock, getDayLabelShort } from '../../utils/moisture';

interface ScheduleViewProps {
  state: FarmState;
  onAddSchedule: (schedule: Omit<WateringSchedule, 'id'>) => void;
  onUpdateSchedule: (id: string, patch: Partial<WateringSchedule>) => void;
  onDeleteSchedule: (id: string) => void;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const QUICK_TIMES = ['06:00', '12:00', '16:00', '18:00'];

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  state,
  onAddSchedule,
  onUpdateSchedule,
  onDeleteSchedule,
}) => {
  const [label, setLabel] = useState('รดน้ำเสริมช่วงเย็น');
  const [time, setTime] = useState('17:30');
  const [zoneId, setZoneId] = useState<ZoneId | 'all'>('all');
  const [durationSec, setDurationSec] = useState(45);
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [formError, setFormError] = useState<string | null>(null);

  const toggleDay = (d: number) => {
    setSelectedDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setFormError('กรุณาระบุชื่อรายการรดน้ำ');
      return;
    }
    if (selectedDays.length === 0) {
      setFormError('กรุณาเลือกอย่างน้อย 1 วัน');
      return;
    }
    setFormError(null);
    onAddSchedule({
      label: label.trim(),
      time,
      days: selectedDays,
      zoneId,
      durationSec,
      enabled: true,
    });
    setLabel('ตารางรดน้ำใหม่');
  };

  const getZoneLabel = (zid: ZoneId | 'all') => {
    if (zid === 'all') return 'ทุกโซน (A–D)';
    const z = state.zones.find((item) => item.id === zid);
    return z ? `${z.code} · ${z.name}` : zid;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0F1F17]">
            ตารางเวลารดน้ำอัตโนมัติ
          </h3>
          <p className="text-sm text-[#4A6054]">
            กำหนดวัน เวลา และระยะเวลารดน้ำได้อย่างอิสระ ระบบจะทำงานอัตโนมัติเมื่อถึงเวลาในนาฬิกาจำลอง
          </p>
        </div>
        <div className="card-flat flex items-center gap-3 rounded-xl px-4 py-2 text-xs">
          <CalendarClock className="h-4 w-4 text-[#15803D]" />
          <span className="text-[#4A6054]">เวลาจำลองปัจจุบัน:</span>
          <span className="font-mono text-sm font-semibold text-[#0F1F17] tabular-nums">
            {getDayLabelShort(state.simDayOfWeek)} {formatSimClock(state.simClockMinutes)} น.
          </span>
        </div>
      </div>

      {/* Add Schedule Form */}
      <form onSubmit={handleSubmit} className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-display text-base font-semibold text-[#0F1F17]">
            เพิ่มตารางเวลารดน้ำใหม่
          </h4>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#4A6054]">เวลายอดนิยม:</span>
            {QUICK_TIMES.map((qt) => (
              <button
                key={qt}
                type="button"
                onClick={() => setTime(qt)}
                className={`rounded-lg px-2.5 py-1 font-mono font-medium transition-colors whitespace-nowrap shrink-0 ${
                  time === qt
                    ? 'bg-[#15803D] text-white'
                    : 'bg-[#EAF2EC] text-[#334B3E] hover:bg-[#DCFCE7]'
                }`}
              >
                {qt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-[#4A6054]">ชื่อตารางรดน้ำ</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="เช่น รดน้ำช่วงเช้า"
              className="w-full rounded-xl border border-[#0F1F17]/15 bg-[#F7FAF8] px-3 py-2 text-sm text-[#0F1F17] outline-none focus:border-[#15803D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#4A6054]">เวลา (น.)</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-xl border border-[#0F1F17]/15 bg-[#F7FAF8] px-3 py-2 font-mono text-sm text-[#0F1F17] outline-none focus:border-[#15803D]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#4A6054]">โซนเป้าหมาย</label>
            <select
              value={zoneId}
              onChange={(e) => setZoneId(e.target.value as ZoneId | 'all')}
              className="w-full rounded-xl border border-[#0F1F17]/15 bg-[#F7FAF8] px-3 py-2 text-sm text-[#0F1F17] outline-none focus:border-[#15803D]"
            >
              <option value="all">ทุกโซน (A–D)</option>
              {state.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.code} · {z.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#4A6054]">
              เลือกวันทำงาน
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_DAYS.map((d) => {
                const active = selectedDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0F1F17] text-white'
                        : 'bg-[#EAF2EC] text-[#4A6054] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    {getDayLabelShort(d)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4A6054]">
                ระยะเวลารดน้ำ (วินาที)
              </label>
              <input
                type="number"
                min={10}
                max={600}
                step={5}
                value={durationSec}
                onChange={(e) => setDurationSec(Math.max(10, Number(e.target.value) || 30))}
                className="w-28 rounded-xl border border-[#0F1F17]/15 bg-[#F7FAF8] px-3 py-2 font-mono text-sm text-[#0F1F17] outline-none focus:border-[#15803D]"
              />
            </div>

            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              บันทึกตารางเวลา
            </button>
          </div>
        </div>

        {formError && <p className="mt-2 text-xs font-medium text-[#DC2626]">{formError}</p>}
      </form>

      {/* Schedule List */}
      <div className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h4 className="font-display text-base font-semibold text-[#0F1F17]">
            รายการตารางรดน้ำทั้งหมด ({state.schedules.length})
          </h4>
          <span className="text-xs text-[#4A6054]">
            เปิดใช้งาน {state.schedules.filter((s) => s.enabled).length} รายการ
          </span>
        </div>

        {state.schedules.length === 0 ? (
          <div className="rounded-xl bg-[#F6FAF7] py-10 text-center text-sm text-[#4A6054]">
            ยังไม่มีตารางเวลารดน้ำ กรุณาเพิ่มรายการใหม่จากแบบฟอร์มด้านบน
          </div>
        ) : (
          <div className="divide-y divide-[#0F1F17]/8">
            {state.schedules.map((sch) => (
              <div
                key={sch.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <div className="min-w-[68px] font-mono text-xl font-semibold text-[#0F1F17] tabular-nums">
                    {sch.time}
                  </div>
                  <div>
                    <p className="font-display text-sm font-semibold text-[#0F1F17]">
                      {sch.label}
                    </p>
                    <p className="mt-0.5 text-xs text-[#4A6054]">
                      {getZoneLabel(sch.zoneId)} · นาน {formatDuration(sch.durationSec)} ·{' '}
                      {sch.days.length === 7
                        ? 'ทุกวัน'
                        : sch.days.map((d) => getDayLabelShort(d)).join(' ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateSchedule(sch.id, { enabled: !sch.enabled })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      sch.enabled
                        ? 'bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                        : 'bg-[#EEF2EF] text-[#4A6054] hover:bg-[#E2EAE4]'
                    }`}
                  >
                    {sch.enabled ? 'เปิดใช้งานอยู่' : 'ปิดชั่วคราว'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSchedule(sch.id)}
                    aria-label={`ลบตาราง ${sch.label}`}
                    className="rounded-lg p-2 text-[#4A6054] transition-colors hover:bg-red-50 hover:text-[#DC2626]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
