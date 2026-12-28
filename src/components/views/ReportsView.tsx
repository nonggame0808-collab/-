import React, { useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import {
  DailyMoistureChart,
  WaterUsageBarChart,
  ZoneEfficiencyChart,
  ZoneUsageDoughnutChart,
} from '../Charts';
import { FarmState } from '../../types/farm';
import {
  exportLogsToCSV,
  exportSummaryToCSV,
  formatDuration,
  formatThaiDateTime,
  getEventTypeLabel,
  getZoneAverageMoisture,
} from '../../utils/moisture';

interface ReportsViewProps {
  state: FarmState;
  onResetAllData: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ state, onResetAllData }) => {
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [zoneFilter, setZoneFilter] = useState<string>('all');

  const filteredLogs = useMemo(() => {
    return state.logs.filter((log) => {
      if (sourceFilter !== 'all' && log.triggerSource !== sourceFilter) return false;
      if (zoneFilter !== 'all' && log.zoneId !== zoneFilter) return false;
      return true;
    });
  }, [state.logs, sourceFilter, zoneFilter]);

  const totalWater7d = state.dailyStats.reduce((sum, d) => sum + d.waterL, 0);
  const avgDailyWater = totalWater7d / Math.max(1, state.dailyStats.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0F1F17]">
            รายงานและสถิติการใช้น้ำ
          </h3>
          <p className="text-sm text-[#4A6054]">
            วิเคราะห์แนวโน้มความชื้น ประสิทธิภาพการรดน้ำแยกตามโซน และส่งออกไฟล์ CSV (รองรับภาษาไทยใน Excel)
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportSummaryToCSV(state)}
            className="flex items-center gap-1.5 rounded-xl bg-[#EAF2EC] px-3.5 py-2 text-xs font-semibold text-[#15803D] transition-colors hover:bg-[#DCFCE7] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            ส่งออกสถิติ 7 วัน (CSV)
          </button>
          <button
            type="button"
            onClick={() => exportLogsToCSV(filteredLogs)}
            className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            ส่งออกประวัติรดน้ำ (CSV)
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card-flat rounded-2xl p-4">
          <p className="text-xs text-[#4A6054]">การใช้น้ำรวม 7 วันล่าสุด</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0284C7] tabular-nums">
            {totalWater7d.toFixed(0)} ลิตร
          </p>
          <p className="text-xs text-[#4A6054] tabular-nums">เฉลี่ย {avgDailyWater.toFixed(1)} ลิตร/วัน</p>
        </div>
        <div className="card-flat rounded-2xl p-4">
          <p className="text-xs text-[#4A6054]">จำนวนครั้งที่บันทึกเหตุการณ์</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F1F17] tabular-nums">
            {state.logs.length} รายการ
          </p>
          <p className="text-xs text-[#4A6054]">
            อัตโนมัติ {state.logs.filter((l) => l.triggerSource === 'Auto').length} · ตารางเวลา{' '}
            {state.logs.filter((l) => l.triggerSource === 'Schedule').length}
          </p>
        </div>
        <div className="card-flat rounded-2xl p-4">
          <p className="text-xs text-[#4A6054]">ประสิทธิภาพการควบคุมความชื้น</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {Math.round(
              (state.plants.filter((p) => p.moisture >= p.idealMin && p.moisture <= p.idealMax).length /
                Math.max(1, state.plants.length)) *
                100,
            )}
            %
          </p>
          <p className="text-xs text-[#4A6054]">สัดส่วนต้นไม้ที่อยู่ในช่วงความชื้นเหมาะสม</p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card-flat rounded-2xl p-5">
          <h4 className="mb-3 font-display text-base font-semibold text-[#0F1F17]">
            กราฟความชื้นในดินรายวัน (7 วัน)
          </h4>
          <DailyMoistureChart data={state.dailyStats} />
        </div>

        <div className="card-flat rounded-2xl p-5">
          <h4 className="mb-3 font-display text-base font-semibold text-[#0F1F17]">
            ปริมาณการใช้น้ำรายวัน (ลิตร)
          </h4>
          <WaterUsageBarChart data={state.dailyStats} />
        </div>

        <div className="card-flat rounded-2xl p-5">
          <h4 className="mb-3 font-display text-base font-semibold text-[#0F1F17]">
            สัดส่วนการใช้น้ำแยกตามโซน (วันนี้)
          </h4>
          <ZoneUsageDoughnutChart state={state} />
        </div>

        <div className="card-flat rounded-2xl p-5">
          <h4 className="mb-3 font-display text-base font-semibold text-[#0F1F17]">
            เปรียบเทียบความชื้นปัจจุบัน vs เป้าหมาย
          </h4>
          <ZoneEfficiencyChart state={state} />
        </div>
      </div>

      {/* Zone Efficiency Table */}
      <div className="card-flat rounded-2xl p-5">
        <h4 className="mb-3 font-display text-base font-semibold text-[#0F1F17]">
          สรุปรายงานประสิทธิภาพแยกตามโซน
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#0F1F17]/10 text-xs font-medium text-[#4A6054]">
                <th className="pb-2.5 pr-4">โซน</th>
                <th className="pb-2.5 pr-4 text-right">ความชื้นเฉลี่ย</th>
                <th className="pb-2.5 pr-4 text-right">เป้าหมาย</th>
                <th className="pb-2.5 pr-4 text-right">อัตราไหล</th>
                <th className="pb-2.5 pr-4 text-right">น้ำที่ใช้วันนี้</th>
                <th className="pb-2.5 text-right">ส่วนต่างเป้าหมาย</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F1F17]/6 text-[13px]">
              {state.zones.map((z) => {
                const avg = getZoneAverageMoisture(state, z.id);
                const diff = avg - z.targetMoisture;
                return (
                  <tr key={z.id} className="hover:bg-[#F7FAF8]">
                    <td className="py-2.5 pr-4 font-semibold text-[#0F1F17]">
                      {z.code} · {z.name}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                      {avg.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-[#4A6054] tabular-nums">
                      {z.targetMoisture}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-[#4A6054] tabular-nums">
                      {z.flowRateLpm} L/min
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-[#0284C7] tabular-nums">
                      {z.waterUsedTodayL.toFixed(1)} L
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono font-semibold tabular-nums ${
                        Math.abs(diff) <= 8 ? 'text-[#15803D]' : diff < 0 ? 'text-[#D97706]' : 'text-[#0284C7]'
                      }`}
                    >
                      {diff >= 0 ? `+${diff.toFixed(1)}%` : `${diff.toFixed(1)}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Filterable Full Watering & Pump History */}
      <div className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="font-display text-base font-semibold text-[#0F1F17]">
              ประวัติการเปิดปั๊มน้ำและการรดน้ำทั้งหมด
            </h4>
            <p className="text-xs text-[#4A6054]">แสดง {filteredLogs.length} จาก {state.logs.length} รายการ</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="rounded-lg border border-[#0F1F17]/15 bg-[#F7FAF8] px-2.5 py-1.5 text-[#0F1F17]"
            >
              <option value="all">ทุกโซน</option>
              {state.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.code} · {z.name}
                </option>
              ))}
              <option value="system">ระบบหลัก</option>
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="rounded-lg border border-[#0F1F17]/15 bg-[#F7FAF8] px-2.5 py-1.5 text-[#0F1F17]"
            >
              <option value="all">ทุกแหล่งสั่งงาน</option>
              <option value="Auto">Auto</option>
              <option value="Manual">Manual</option>
              <option value="Schedule">Schedule</option>
              <option value="Safety">Safety</option>
              <option value="Simulation">Simulation</option>
            </select>
            <button
              type="button"
              onClick={onResetAllData}
              className="flex items-center gap-1 rounded-lg bg-[#FEF2F2] px-2.5 py-1.5 font-medium text-[#DC2626] hover:bg-[#FEE2E2] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              รีเซ็ตข้อมูลตัวอย่าง
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#0F1F17]/10 text-xs font-medium text-[#4A6054]">
                <th className="pb-2.5 pr-4">เวลา</th>
                <th className="pb-2.5 pr-4">โซน</th>
                <th className="pb-2.5 pr-4">เหตุการณ์</th>
                <th className="pb-2.5 pr-4">ระยะเวลา</th>
                <th className="pb-2.5 pr-4 text-right">น้ำที่ใช้</th>
                <th className="pb-2.5 pr-4 text-right">ก่อน / หลัง</th>
                <th className="pb-2.5">หมายเหตุ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F1F17]/6 text-[13px]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#4A6054]">
                    ไม่พบประวัติที่ตรงกับเงื่อนไขการกรอง
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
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
                    <td className="py-2.5 pr-4 text-right font-mono text-xs text-[#4A6054] whitespace-nowrap tabular-nums">
                      {log.moistureBefore !== undefined ? `${log.moistureBefore.toFixed(0)}%` : '–'}
                      {log.moistureAfter !== undefined ? ` → ${log.moistureAfter.toFixed(0)}%` : ''}
                    </td>
                    <td className="py-2.5 text-xs text-[#4A6054]">{log.note}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
