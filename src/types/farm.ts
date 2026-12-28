export type ZoneId = 'zone-a' | 'zone-b' | 'zone-c' | 'zone-d';

export type PlantCategory = 'flower' | 'ornamental' | 'vegetable' | 'fruit';

export type ControlMode = 'auto' | 'manual';

export type NavTab =
  | 'dashboard'
  | 'garden3d'
  | 'control'
  | 'zones'
  | 'schedule'
  | 'reports'
  | 'iot';

export type MoistureLevelKey = 'dry' | 'low' | 'optimal' | 'high';

export interface MoistureMeta {
  key: MoistureLevelKey;
  label: string;
  shortLabel: string;
  range: string;
  color: string;
  softBg: string;
  textColor: string;
  actionHint: string;
}

export interface PlantData {
  id: string;
  name: string;
  species: string;
  zoneId: ZoneId;
  category: PlantCategory;
  moisture: number; // 0-100
  idealMin: number;
  idealMax: number;
  health: number; // 0-100
  evapRate: number; // % per simulated minute
  position: [number, number]; // local x, z offset inside zone bed
  scale: number;
  variant: number; // visual sub-variant index 0-3
  lastWateredAt: string;
  description: string;
}

export interface ZoneConfig {
  id: ZoneId;
  code: string; // Zone A, B, C, D
  name: string; // Thai name e.g. ไม้ดอก
  category: PlantCategory;
  description: string;
  targetMoisture: number; // Auto mode stop threshold (and start = target - hysteresis)
  minThreshold: number; // Auto start watering below this %
  wateringDurationSec: number; // Default duration for manual/schedule runs
  sprinklerOn: boolean;
  manualTimerSec: number; // Remaining countdown seconds when timed run active
  flowRateLpm: number; // Liters per minute
  waterUsedTodayL: number;
  color: string; // Accent hex for chart/zone marker
  bedCenter: [number, number]; // World x, z center of raised bed
  bedSize: [number, number]; // width (x), depth (z)
}

export interface WateringSchedule {
  id: string;
  time: string; // "HH:MM"
  days: number[]; // 0=Sun, 1=Mon ... 6=Sat
  zoneId: ZoneId | 'all';
  durationSec: number;
  enabled: boolean;
  label: string;
  lastTriggeredKey?: string;
}

export interface WateringLogEntry {
  id: string;
  timestamp: string; // ISO string
  zoneId: ZoneId | 'system';
  zoneName: string;
  eventType:
    | 'auto_start'
    | 'auto_stop'
    | 'manual_start'
    | 'manual_stop'
    | 'schedule_start'
    | 'pump_on'
    | 'pump_off'
    | 'emergency_stop'
    | 'low_tank_protect'
    | 'tank_refill'
    | 'rain_sim';
  triggerSource: 'Auto' | 'Manual' | 'Schedule' | 'Safety' | 'Simulation';
  durationSec: number;
  waterUsedL: number;
  moistureBefore?: number;
  moistureAfter?: number;
  note: string;
}

export interface DailyStatPoint {
  date: string; // "DD/MM"
  moistureA: number;
  moistureB: number;
  moistureC: number;
  moistureD: number;
  waterL: number;
}

export interface HourlyMoisturePoint {
  time: string; // "HH:MM"
  zoneA: number;
  zoneB: number;
  zoneC: number;
  zoneD: number;
  temp: number;
  humidity: number;
}

export type Selected3DEntity =
  | { kind: 'plant'; id: string }
  | { kind: 'zone'; id: ZoneId }
  | { kind: 'pump' }
  | { kind: 'tank' }
  | { kind: 'sprinkler'; zoneId: ZoneId }
  | { kind: 'sensor'; zoneId: ZoneId }
  | null;

export interface FarmState {
  mode: ControlMode;
  pumpOn: boolean;
  emergencyStop: boolean;
  dryRunProtection: boolean;
  minTankLevelPct: number; // Default 15%
  tankLevelPct: number; // 0-100
  tankCapacityL: number; // 1000L
  airTempC: number;
  airHumidityPct: number;
  dailyWaterUsedL: number;
  simSpeed: 1 | 5 | 20;
  simPaused: boolean;
  simClockMinutes: number; // 0 - 1439 (minutes from midnight)
  simDayOfWeek: number; // 0 = Sun ... 6 = Sat
  lastSafetyAlert: string | null;
  zones: ZoneConfig[];
  plants: PlantData[];
  schedules: WateringSchedule[];
  logs: WateringLogEntry[];
  dailyStats: DailyStatPoint[];
  hourlyTrend: HourlyMoisturePoint[];
}
