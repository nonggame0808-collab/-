import { FarmState, MoistureMeta, WateringLogEntry, ZoneId } from '../types/farm';

export function getMoistureMeta(value: number): MoistureMeta {
  const clamped = Math.max(0, Math.min(100, value));
  if (clamped <= 30) {
    return {
      key: 'dry',
      label: 'ดินแห้ง ต้องรดน้ำ',
      shortLabel: 'ดินแห้ง',
      range: '0–30%',
      color: '#DC2626',
      softBg: 'bg-red-50',
      textColor: 'text-red-700',
      actionHint: 'ควรเปิดสปริงเกอร์ทันที',
    };
  }
  if (clamped <= 50) {
    return {
      key: 'low',
      label: 'ความชื้นต่ำ',
      shortLabel: 'ความชื้นต่ำ',
      range: '31–50%',
      color: '#D97706',
      softBg: 'bg-amber-50',
      textColor: 'text-amber-700',
      actionHint: 'ใกล้ถึงเกณฑ์ต้องรดน้ำ',
    };
  }
  if (clamped <= 80) {
    return {
      key: 'optimal',
      label: 'ความชื้นเหมาะสม',
      shortLabel: 'เหมาะสม',
      range: '51–80%',
      color: '#15803D',
      softBg: 'bg-emerald-50',
      textColor: 'text-emerald-700',
      actionHint: 'สภาพดินสมดุลดีเยี่ยม',
    };
  }
  return {
    key: 'high',
    label: 'ความชื้นสูง',
    shortLabel: 'ความชื้นสูง',
    range: '81–100%',
    color: '#0284C7',
    softBg: 'bg-sky-50',
    textColor: 'text-sky-700',
    actionHint: 'งดรดน้ำชั่วคราว',
  };
}

export function formatSimClock(totalMinutes: number): string {
  const wrapped = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem} วินาที`;
  if (rem === 0) return `${mins} นาที`;
  return `${mins} น. ${rem} วิ.`;
}

export function formatThaiDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getDayLabelShort(dayIndex: number): string {
  const days = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  return days[((dayIndex % 7) + 7) % 7];
}

export function getZoneAverageMoisture(state: FarmState, zoneId: ZoneId): number {
  const zonePlants = state.plants.filter((p) => p.zoneId === zoneId);
  if (zonePlants.length === 0) return 0;
  const sum = zonePlants.reduce((acc, p) => acc + p.moisture, 0);
  return Math.round((sum / zonePlants.length) * 10) / 10;
}

export function getOverallAverageMoisture(state: FarmState): number {
  if (state.plants.length === 0) return 0;
  const sum = state.plants.reduce((acc, p) => acc + p.moisture, 0);
  return Math.round((sum / state.plants.length) * 10) / 10;
}

export function getEventTypeLabel(eventType: WateringLogEntry['eventType']): string {
  switch (eventType) {
    case 'auto_start':
      return 'เริ่มรดน้ำอัตโนมัติ';
    case 'auto_stop':
      return 'หยุดรดน้ำอัตโนมัติ';
    case 'manual_start':
      return 'เปิดสปริงเกอร์ (Manual)';
    case 'manual_stop':
      return 'ปิดสปริงเกอร์ (Manual)';
    case 'schedule_start':
      return 'เริ่มรดน้ำตามตารางเวลา';
    case 'pump_on':
      return 'เปิดปั๊มน้ำหลัก';
    case 'pump_off':
      return 'ปิดปั๊มน้ำหลัก';
    case 'emergency_stop':
      return 'หยุดระบบฉุกเฉิน';
    case 'low_tank_protect':
      return 'ตัดปั๊มป้องกันน้ำแห้ง';
    case 'tank_refill':
      return 'เติมน้ำเข้าถังเก็บน้ำ';
    case 'rain_sim':
      return 'จำลองฝนตก';
    default:
      return eventType;
  }
}

export function exportLogsToCSV(logs: WateringLogEntry[], filename = 'smart-garden-logs.csv'): void {
  const headers = [
    'เวลา (ISO)',
    'โซน',
    'เหตุการณ์',
    'แหล่งสั่งงาน',
    'ระยะเวลา (วินาที)',
    'ปริมาณน้ำ (ลิตร)',
    'ความชื้นก่อน (%)',
    'ความชื้นหลัง (%)',
    'หมายเหตุ',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const str = val === undefined || val === null ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = logs.map((log) =>
    [
      log.timestamp,
      log.zoneName,
      getEventTypeLabel(log.eventType),
      log.triggerSource,
      log.durationSec,
      log.waterUsedL.toFixed(2),
      log.moistureBefore !== undefined ? log.moistureBefore.toFixed(1) : '',
      log.moistureAfter !== undefined ? log.moistureAfter.toFixed(1) : '',
      log.note,
    ]
      .map(escapeCsv)
      .join(','),
  );

  // Add UTF-8 BOM so Microsoft Excel reads Thai characters cleanly
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSummaryToCSV(state: FarmState): void {
  const headers = [
    'วันที่',
    'ความชื้น Zone A (%)',
    'ความชื้น Zone B (%)',
    'ความชื้น Zone C (%)',
    'ความชื้น Zone D (%)',
    'ปริมาณน้ำที่ใช้รวม (ลิตร)',
  ];
  const rows = state.dailyStats.map((d) =>
    [d.date, d.moistureA, d.moistureB, d.moistureC, d.moistureD, d.waterL].join(','),
  );
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'smart-garden-daily-report.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
