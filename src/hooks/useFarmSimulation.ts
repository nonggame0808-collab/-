import { useCallback, useEffect, useRef, useState } from 'react';
import { INITIAL_FARM_STATE, STORAGE_KEY } from '../data/initialData';
import {
  ControlMode,
  FarmState,
  WateringLogEntry,
  WateringSchedule,
  ZoneConfig,
  ZoneId,
} from '../types/farm';
import { formatSimClock } from '../utils/moisture';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

function loadSavedState(): FarmState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_FARM_STATE;
    const parsed = JSON.parse(raw) as Partial<FarmState>;
    if (!parsed || !Array.isArray(parsed.zones) || !Array.isArray(parsed.plants)) {
      return INITIAL_FARM_STATE;
    }
    return {
      ...INITIAL_FARM_STATE,
      ...parsed,
      zones: parsed.zones,
      plants: parsed.plants,
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules : INITIAL_FARM_STATE.schedules,
      logs: Array.isArray(parsed.logs) ? parsed.logs : INITIAL_FARM_STATE.logs,
      dailyStats: Array.isArray(parsed.dailyStats)
        ? parsed.dailyStats
        : INITIAL_FARM_STATE.dailyStats,
      hourlyTrend: Array.isArray(parsed.hourlyTrend)
        ? parsed.hourlyTrend
        : INITIAL_FARM_STATE.hourlyTrend,
    };
  } catch {
    return INITIAL_FARM_STATE;
  }
}

function appendLog(
  logs: WateringLogEntry[],
  entry: Omit<WateringLogEntry, 'id' | 'timestamp'>,
): WateringLogEntry[] {
  const full: WateringLogEntry = {
    ...entry,
    id: makeId('log'),
    timestamp: new Date().toISOString(),
  };
  return [full, ...logs].slice(0, 120);
}

export function useFarmSimulation() {
  const [state, setState] = useState<FarmState>(() => loadSavedState());
  const lastHourBucketRef = useRef<number>(-1);
  const saveTimerRef = useRef<number | null>(null);

  // Throttled LocalStorage persistence
  useEffect(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    }, 350);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [state]);

  // Real-time simulation loop (1 Hz tick scaled by simSpeed)
  useEffect(() => {
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (prev.simPaused) return prev;

        const dtRealSec = 1;
        const dtSimSec = dtRealSec * prev.simSpeed;
        const dtSimMin = dtSimSec / 60;

        // Advance simulation clock (~1 sim minute every 6 real seconds at 1x)
        const clockStepMin = (dtRealSec * prev.simSpeed) / 6;
        const nextClock = (prev.simClockMinutes + clockStepMin) % 1440;
        const wrappedDay = prev.simClockMinutes + clockStepMin >= 1440;
        const nextDay = wrappedDay ? (prev.simDayOfWeek + 1) % 7 : prev.simDayOfWeek;

        let nextTankPct = prev.tankLevelPct;
        let nextPumpOn = prev.pumpOn;
        let nextEmergency = prev.emergencyStop;
        let nextSafetyAlert = prev.lastSafetyAlert;
        let nextDailyWater = prev.dailyWaterUsedL;
        let nextLogs = prev.logs;

        const nextZones = prev.zones.map((z) => ({ ...z }));
        const nextPlants = prev.plants.map((p) => ({ ...p }));
        const nextSchedules = prev.schedules.map((s) => ({ ...s }));

        // Check schedules when enabled and not emergency stopped
        if (!nextEmergency) {
          const clockStr = formatSimClock(nextClock);
          const dayKey = `${nextDay}-${clockStr}`;
          for (const sch of nextSchedules) {
            if (!sch.enabled) continue;
            if (!sch.days.includes(nextDay)) continue;
            if (sch.time !== clockStr) continue;
            if (sch.lastTriggeredKey === dayKey) continue;

            // Low-water tank safety check before triggering schedule
            if (prev.dryRunProtection && nextTankPct <= prev.minTankLevelPct) {
              sch.lastTriggeredKey = dayKey;
              nextSafetyAlert = `ไม่สามารถรดน้ำตามตาราง "${sch.label}" ได้ เนื่องจากน้ำในถังต่ำกว่า ${prev.minTankLevelPct}%`;
              nextLogs = appendLog(nextLogs, {
                zoneId: 'system',
                zoneName: 'ระบบป้องกันน้ำแห้ง',
                eventType: 'low_tank_protect',
                triggerSource: 'Safety',
                durationSec: 0,
                waterUsedL: 0,
                note: nextSafetyAlert,
              });
              continue;
            }

            sch.lastTriggeredKey = dayKey;
            const targets =
              sch.zoneId === 'all'
                ? nextZones
                : nextZones.filter((z) => z.id === sch.zoneId);
            for (const tz of targets) {
              tz.sprinklerOn = true;
              tz.manualTimerSec = sch.durationSec;
              const avgBefore =
                nextPlants
                  .filter((p) => p.zoneId === tz.id)
                  .reduce((a, b) => a + b.moisture, 0) /
                Math.max(1, nextPlants.filter((p) => p.zoneId === tz.id).length);
              nextLogs = appendLog(nextLogs, {
                zoneId: tz.id,
                zoneName: `${tz.code} · ${tz.name}`,
                eventType: 'schedule_start',
                triggerSource: 'Schedule',
                durationSec: sch.durationSec,
                waterUsedL: 0,
                moistureBefore: avgBefore,
                note: `เริ่มทำงานตามตาราง ${sch.time} น. (${sch.label})`,
              });
            }
            nextPumpOn = true;
            nextSafetyAlert = null;
          }
        }

        // Ambient temperature/humidity subtle natural fluctuation tied to simulated hour
        const hourFloat = nextClock / 60;
        const solarFactor = Math.sin(((hourFloat - 6) / 14) * Math.PI); // Peak ~13:00
        const evapTempFactor = 0.8 + Math.max(0, (prev.airTempC - 22) / 18);

        // Process manual timers & automatic mode control
        for (const z of nextZones) {
          const zPlants = nextPlants.filter((p) => p.zoneId === z.id);
          const avgMoisture =
            zPlants.reduce((acc, p) => acc + p.moisture, 0) / Math.max(1, zPlants.length);

          if (nextEmergency) {
            z.sprinklerOn = false;
            z.manualTimerSec = 0;
            continue;
          }

          if (z.manualTimerSec > 0) {
            const nextTimer = Math.max(0, z.manualTimerSec - dtRealSec);
            z.manualTimerSec = nextTimer;
            if (nextTimer === 0 && z.sprinklerOn) {
              z.sprinklerOn = false;
              const waterEst = (z.flowRateLpm * z.wateringDurationSec) / 60;
              nextLogs = appendLog(nextLogs, {
                zoneId: z.id,
                zoneName: `${z.code} · ${z.name}`,
                eventType: 'manual_stop',
                triggerSource: prev.mode === 'auto' ? 'Schedule' : 'Manual',
                durationSec: z.wateringDurationSec,
                waterUsedL: waterEst,
                moistureAfter: avgMoisture,
                note: 'ครบระยะเวลาการรดน้ำที่ตั้งไว้ ปิดสปริงเกอร์อัตโนมัติ',
              });
            }
          }

          // Automatic Mode logic (only if not overridden by active manual timer)
          if (prev.mode === 'auto' && z.manualTimerSec === 0) {
            if (!z.sprinklerOn && avgMoisture < z.minThreshold) {
              if (prev.dryRunProtection && nextTankPct <= prev.minTankLevelPct) {
                nextSafetyAlert = `ป้องกันปั๊มเสียหาย: ระดับน้ำในถัง ${nextTankPct.toFixed(1)}% ต่ำกว่าเกณฑ์ขั้นต่ำ ${prev.minTankLevelPct}%`;
              } else {
                z.sprinklerOn = true;
                nextPumpOn = true;
                nextSafetyAlert = null;
                nextLogs = appendLog(nextLogs, {
                  zoneId: z.id,
                  zoneName: `${z.code} · ${z.name}`,
                  eventType: 'auto_start',
                  triggerSource: 'Auto',
                  durationSec: 0,
                  waterUsedL: 0,
                  moistureBefore: avgMoisture,
                  note: `ความชื้นเฉลี่ย ${avgMoisture.toFixed(1)}% ต่ำกว่าเกณฑ์ ${z.minThreshold}% เปิดสปริงเกอร์อัตโนมัติ`,
                });
              }
            } else if (z.sprinklerOn && avgMoisture >= z.targetMoisture) {
              z.sprinklerOn = false;
              nextLogs = appendLog(nextLogs, {
                zoneId: z.id,
                zoneName: `${z.code} · ${z.name}`,
                eventType: 'auto_stop',
                triggerSource: 'Auto',
                durationSec: z.wateringDurationSec,
                waterUsedL: (z.flowRateLpm * z.wateringDurationSec) / 60,
                moistureAfter: avgMoisture,
                note: `ความชื้นถึงเป้าหมาย ${z.targetMoisture}% ปิดสปริงเกอร์เรียบร้อย`,
              });
            }
          }
        }

        // Check if any sprinkler is open
        const anySprinklerOpen = nextZones.some((z) => z.sprinklerOn);
        if (prev.mode === 'auto' && !nextEmergency) {
          nextPumpOn = anySprinklerOpen;
        }

        // Dry-run pump protection
        if (nextPumpOn && prev.dryRunProtection && nextTankPct <= prev.minTankLevelPct) {
          nextPumpOn = false;
          for (const z of nextZones) {
            z.sprinklerOn = false;
            z.manualTimerSec = 0;
          }
          nextSafetyAlert = `ระบบป้องกันปั๊มน้ำทำงาน: ระดับน้ำในถังเหลือ ${nextTankPct.toFixed(1)}% (ต่ำกว่า ${prev.minTankLevelPct}%)`;
          nextLogs = appendLog(nextLogs, {
            zoneId: 'system',
            zoneName: 'ระบบป้องกันน้ำแห้ง',
            eventType: 'low_tank_protect',
            triggerSource: 'Safety',
            durationSec: 0,
            waterUsedL: 0,
            note: 'ตัดการทำงานปั๊มน้ำและปิดวาล์วทุกโซนเพื่อป้องกันปั๊มน้ำไหม้',
          });
        }

        // Flow water & update soil moisture for each plant
        let totalWaterTickL = 0;
        const zoneMap = new Map<ZoneId, ZoneConfig>(nextZones.map((z) => [z.id, z]));

        for (const z of nextZones) {
          if (nextPumpOn && z.sprinklerOn) {
            const litersThisTick = (z.flowRateLpm / 60) * dtRealSec * (prev.simSpeed === 1 ? 1 : prev.simSpeed * 0.4);
            totalWaterTickL += litersThisTick;
            z.waterUsedTodayL = Math.round((z.waterUsedTodayL + litersThisTick) * 100) / 100;
          }
        }

        if (totalWaterTickL > 0) {
          nextDailyWater = Math.round((nextDailyWater + totalWaterTickL) * 100) / 100;
          const pctDrop = (totalWaterTickL / prev.tankCapacityL) * 100;
          nextTankPct = Math.max(0, Math.round((nextTankPct - pctDrop) * 100) / 100);
        }

        const nowStamp = new Date().toISOString();
        for (const p of nextPlants) {
          const z = zoneMap.get(p.zoneId);
          const receivingWater = Boolean(nextPumpOn && z?.sprinklerOn);
          if (receivingWater) {
            // Moisture rises visibly in simulation (~2.2% per real second at 1x)
            const gain = 2.2 * dtRealSec * (prev.simSpeed === 1 ? 1 : 1.4);
            p.moisture = Math.min(100, Math.round((p.moisture + gain) * 10) / 10);
            p.lastWateredAt = nowStamp;
          } else {
            // Natural evaporation scaled gently by sim speed & air temp
            const evapPerSec = (p.evapRate * evapTempFactor * (dtSimMin * 2.2)) / 6;
            const ambientBoost = Math.max(0, solarFactor * 0.04);
            p.moisture = Math.max(
              0,
              Math.round((p.moisture - (evapPerSec + ambientBoost)) * 100) / 100,
            );
          }

          // Recompute plant health score from distance to ideal moisture range
          if (p.moisture >= p.idealMin && p.moisture <= p.idealMax) {
            p.health = Math.min(100, Math.round((p.health + 0.08) * 10) / 10);
          } else {
            const dist =
              p.moisture < p.idealMin ? p.idealMin - p.moisture : p.moisture - p.idealMax;
            const targetHealth = Math.max(25, 100 - dist * 1.4);
            p.health = Math.round((p.health + (targetHealth - p.health) * 0.04) * 10) / 10;
          }
        }

        // Append hourly trend point whenever simulated hour changes
        const currentHourBucket = Math.floor(nextClock / 60);
        let nextHourly = prev.hourlyTrend;
        if (currentHourBucket !== lastHourBucketRef.current && nextClock % 60 < 5) {
          lastHourBucketRef.current = currentHourBucket;
          const avgOf = (zid: ZoneId) => {
            const arr = nextPlants.filter((p) => p.zoneId === zid);
            return Math.round(arr.reduce((a, b) => a + b.moisture, 0) / Math.max(1, arr.length));
          };
          nextHourly = [
            ...prev.hourlyTrend,
            {
              time: `${String(currentHourBucket).padStart(2, '0')}:00`,
              zoneA: avgOf('zone-a'),
              zoneB: avgOf('zone-b'),
              zoneC: avgOf('zone-c'),
              zoneD: avgOf('zone-d'),
              temp: Math.round(prev.airTempC * 10) / 10,
              humidity: Math.round(prev.airHumidityPct),
            },
          ].slice(-12);
        }

        // Keep today's dailyStats point synced
        const nextDailyStats = prev.dailyStats.map((d, idx) => {
          if (idx !== prev.dailyStats.length - 1) return d;
          const avgOf = (zid: ZoneId) => {
            const arr = nextPlants.filter((p) => p.zoneId === zid);
            return Math.round(arr.reduce((a, b) => a + b.moisture, 0) / Math.max(1, arr.length));
          };
          return {
            ...d,
            moistureA: avgOf('zone-a'),
            moistureB: avgOf('zone-b'),
            moistureC: avgOf('zone-c'),
            moistureD: avgOf('zone-d'),
            waterL: Math.round(nextDailyWater),
          };
        });

        return {
          ...prev,
          tankLevelPct: nextTankPct,
          pumpOn: nextPumpOn,
          emergencyStop: nextEmergency,
          lastSafetyAlert: nextSafetyAlert,
          dailyWaterUsedL: nextDailyWater,
          simClockMinutes: nextClock,
          simDayOfWeek: nextDay,
          zones: nextZones,
          plants: nextPlants,
          schedules: nextSchedules,
          logs: nextLogs,
          hourlyTrend: nextHourly,
          dailyStats: nextDailyStats,
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const setMode = useCallback((mode: ControlMode) => {
    setState((prev) => ({
      ...prev,
      mode,
      lastSafetyAlert: null,
      logs: appendLog(prev.logs, {
        zoneId: 'system',
        zoneName: 'ระบบควบคุมหลัก',
        eventType: mode === 'auto' ? 'auto_start' : 'manual_stop',
        triggerSource: 'Manual',
        durationSec: 0,
        waterUsedL: 0,
        note: mode === 'auto' ? 'สลับเป็นโหมดอัตโนมัติ (Automatic Mode)' : 'สลับเป็นโหมดควบคุมเอง (Manual Mode)',
      }),
    }));
  }, []);

  const togglePump = useCallback((forceState?: boolean) => {
    setState((prev) => {
      if (prev.emergencyStop) {
        return {
          ...prev,
          lastSafetyAlert: 'ระบบอยู่ในสถานะหยุดฉุกเฉิน กรุณากดปลดล็อกก่อนเปิดปั๊มน้ำ',
        };
      }
      const nextOn = forceState !== undefined ? forceState : !prev.pumpOn;
      if (nextOn && prev.dryRunProtection && prev.tankLevelPct <= prev.minTankLevelPct) {
        return {
          ...prev,
          pumpOn: false,
          lastSafetyAlert: `ไม่สามารถเปิดปั๊มได้ น้ำในถังเหลือ ${prev.tankLevelPct.toFixed(1)}% (ต่ำกว่า ${prev.minTankLevelPct}%)`,
          logs: appendLog(prev.logs, {
            zoneId: 'system',
            zoneName: 'ระบบป้องกันน้ำแห้ง',
            eventType: 'low_tank_protect',
            triggerSource: 'Safety',
            durationSec: 0,
            waterUsedL: 0,
            note: 'บล็อกคำสั่งเปิดปั๊มเนื่องจากน้ำในถังต่ำกว่าเกณฑ์ปลอดภัย',
          }),
        };
      }
      return {
        ...prev,
        pumpOn: nextOn,
        zones: nextOn
          ? prev.zones
          : prev.zones.map((z) => ({ ...z, sprinklerOn: false, manualTimerSec: 0 })),
        lastSafetyAlert: null,
        logs: appendLog(prev.logs, {
          zoneId: 'system',
          zoneName: 'ปั๊มน้ำหลัก',
          eventType: nextOn ? 'pump_on' : 'pump_off',
          triggerSource: 'Manual',
          durationSec: 0,
          waterUsedL: 0,
          note: nextOn ? 'สั่งเปิดปั๊มน้ำหลักด้วยตนเอง' : 'สั่งปิดปั๊มน้ำหลักและวาล์วทุกโซน',
        }),
      };
    });
  }, []);

  const toggleZoneSprinkler = useCallback((zoneId: ZoneId, durationSec?: number) => {
    setState((prev) => {
      if (prev.emergencyStop) {
        return {
          ...prev,
          lastSafetyAlert: 'ระบบหยุดฉุกเฉินทำงานอยู่ กรุณาปลดล็อกระบบฉุกเฉินก่อนใช้งาน',
        };
      }
      const target = prev.zones.find((z) => z.id === zoneId);
      if (!target) return prev;
      const nextOn = durationSec !== undefined ? true : !target.sprinklerOn;

      if (nextOn && prev.dryRunProtection && prev.tankLevelPct <= prev.minTankLevelPct) {
        return {
          ...prev,
          lastSafetyAlert: `ไม่สามารถเปิดสปริงเกอร์ได้ เนื่องจากน้ำในถังเหลือ ${prev.tankLevelPct.toFixed(1)}%`,
          logs: appendLog(prev.logs, {
            zoneId: 'system',
            zoneName: 'ระบบป้องกันน้ำแห้ง',
            eventType: 'low_tank_protect',
            triggerSource: 'Safety',
            durationSec: 0,
            waterUsedL: 0,
            note: `ปฏิเสธการเปิด ${target.code} เพื่อป้องกันปั๊มน้ำเสียหาย`,
          }),
        };
      }

      const avgBefore =
        prev.plants
          .filter((p) => p.zoneId === zoneId)
          .reduce((a, b) => a + b.moisture, 0) /
        Math.max(1, prev.plants.filter((p) => p.zoneId === zoneId).length);

      const nextZones = prev.zones.map((z) =>
        z.id === zoneId
          ? {
              ...z,
              sprinklerOn: nextOn,
              manualTimerSec: nextOn ? (durationSec ?? 0) : 0,
            }
          : z,
      );

      const anyOn = nextZones.some((z) => z.sprinklerOn);
      return {
        ...prev,
        mode: prev.mode === 'auto' && durationSec === undefined ? 'manual' : prev.mode,
        pumpOn: nextOn ? true : prev.mode === 'manual' ? prev.pumpOn && anyOn : anyOn,
        zones: nextZones,
        lastSafetyAlert: null,
        logs: appendLog(prev.logs, {
          zoneId: target.id,
          zoneName: `${target.code} · ${target.name}`,
          eventType: nextOn ? 'manual_start' : 'manual_stop',
          triggerSource: 'Manual',
          durationSec: durationSec ?? 0,
          waterUsedL: 0,
          moistureBefore: nextOn ? avgBefore : undefined,
          moistureAfter: !nextOn ? avgBefore : undefined,
          note: nextOn
            ? durationSec
              ? `เปิดสปริงเกอร์ตั้งเวลา ${durationSec} วินาที`
              : 'เปิดสปริงเกอร์ด้วยตนเอง (Manual)'
            : 'ปิดสปริงเกอร์ด้วยตนเอง',
        }),
      };
    });
  }, []);

  const triggerEmergencyStop = useCallback(() => {
    setState((prev) => ({
      ...prev,
      emergencyStop: true,
      pumpOn: false,
      zones: prev.zones.map((z) => ({ ...z, sprinklerOn: false, manualTimerSec: 0 })),
      lastSafetyAlert: 'เปิดใช้งานระบบหยุดฉุกเฉินแล้ว ปั๊มน้ำและวาล์วทุกโซนถูกตัดไฟทันที',
      logs: appendLog(prev.logs, {
        zoneId: 'system',
        zoneName: 'ระบบฉุกเฉิน',
        eventType: 'emergency_stop',
        triggerSource: 'Safety',
        durationSec: 0,
        waterUsedL: 0,
        note: 'ผู้ใช้กดปุ่มหยุดระบบฉุกเฉิน (Emergency Stop)',
      }),
    }));
  }, []);

  const resetEmergencyStop = useCallback(() => {
    setState((prev) => ({
      ...prev,
      emergencyStop: false,
      lastSafetyAlert: null,
      logs: appendLog(prev.logs, {
        zoneId: 'system',
        zoneName: 'ระบบฉุกเฉิน',
        eventType: 'pump_off',
        triggerSource: 'Manual',
        durationSec: 0,
        waterUsedL: 0,
        note: 'ปลดล็อกระบบหยุดฉุกเฉิน กลับสู่โหมดพร้อมทำงาน',
      }),
    }));
  }, []);

  const updateZoneConfig = useCallback(
    (zoneId: ZoneId, patch: Partial<Pick<ZoneConfig, 'targetMoisture' | 'minThreshold' | 'wateringDurationSec'>>) => {
      setState((prev) => ({
        ...prev,
        zones: prev.zones.map((z) => (z.id === zoneId ? { ...z, ...patch } : z)),
      }));
    },
    [],
  );

  const setPlantMoisture = useCallback((plantId: string, moisture: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(moisture)));
    setState((prev) => ({
      ...prev,
      plants: prev.plants.map((p) => (p.id === plantId ? { ...p, moisture: clamped } : p)),
    }));
  }, []);

  const setDryRunProtection = useCallback((enabled: boolean, minTankLevelPct?: number) => {
    setState((prev) => ({
      ...prev,
      dryRunProtection: enabled,
      minTankLevelPct: minTankLevelPct !== undefined ? minTankLevelPct : prev.minTankLevelPct,
    }));
  }, []);

  const setEnvironment = useCallback((patch: { airTempC?: number; airHumidityPct?: number }) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const setSimControls = useCallback((patch: { simSpeed?: 1 | 5 | 20; simPaused?: boolean }) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const refillTank = useCallback(() => {
    setState((prev) => ({
      ...prev,
      tankLevelPct: 100,
      lastSafetyAlert: null,
      logs: appendLog(prev.logs, {
        zoneId: 'system',
        zoneName: 'ถังเก็บน้ำ',
        eventType: 'tank_refill',
        triggerSource: 'Simulation',
        durationSec: 0,
        waterUsedL: 0,
        note: `เติมน้ำจำลองเข้าถังเก็บน้ำเต็ม 100% (${prev.tankCapacityL.toLocaleString()} ลิตร)`,
      }),
    }));
  }, []);

  const simulateRain = useCallback(() => {
    setState((prev) => ({
      ...prev,
      tankLevelPct: Math.min(100, Math.round((prev.tankLevelPct + 12) * 10) / 10),
      airHumidityPct: Math.min(96, Math.round(prev.airHumidityPct + 10)),
      airTempC: Math.max(21, Math.round((prev.airTempC - 2.1) * 10) / 10),
      plants: prev.plants.map((p) => ({
        ...p,
        moisture: Math.min(98, Math.round((p.moisture + 24) * 10) / 10),
      })),
      logs: appendLog(prev.logs, {
        zoneId: 'system',
        zoneName: 'จำลองสภาพอากาศ',
        eventType: 'rain_sim',
        triggerSource: 'Simulation',
        durationSec: 0,
        waterUsedL: 0,
        note: 'จำลองฝนตก ความชื้นในดินเพิ่มขึ้นเฉลี่ย +24% และถังเก็บน้ำ +12%',
      }),
    }));
  }, []);

  const simulateDrought = useCallback(() => {
    setState((prev) => ({
      ...prev,
      airTempC: Math.min(42, Math.round((prev.airTempC + 3.5) * 10) / 10),
      airHumidityPct: Math.max(28, Math.round(prev.airHumidityPct - 14)),
      plants: prev.plants.map((p) => ({
        ...p,
        moisture: Math.max(12, Math.round((p.moisture - 26) * 10) / 10),
      })),
      logs: appendLog(prev.logs, {
        zoneId: 'system',
        zoneName: 'จำลองสภาพอากาศ',
        eventType: 'rain_sim',
        triggerSource: 'Simulation',
        durationSec: 0,
        waterUsedL: 0,
        note: 'จำลองอากาศร้อนแล้ง ความชื้นในดินลดลงเฉลี่ย -26%',
      }),
    }));
  }, []);

  const addSchedule = useCallback((schedule: Omit<WateringSchedule, 'id'>) => {
    setState((prev) => ({
      ...prev,
      schedules: [...prev.schedules, { ...schedule, id: makeId('sch') }].sort((a, b) =>
        a.time.localeCompare(b.time),
      ),
    }));
  }, []);

  const updateSchedule = useCallback((id: string, patch: Partial<WateringSchedule>) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules
        .map((s) => (s.id === id ? { ...s, ...patch } : s))
        .sort((a, b) => a.time.localeCompare(b.time)),
    }));
  }, []);

  const deleteSchedule = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
  }, []);

  const resetAllData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_FARM_STATE);
  }, []);

  return {
    state,
    setMode,
    togglePump,
    toggleZoneSprinkler,
    triggerEmergencyStop,
    resetEmergencyStop,
    updateZoneConfig,
    setPlantMoisture,
    setDryRunProtection,
    setEnvironment,
    setSimControls,
    refillTank,
    simulateRain,
    simulateDrought,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    resetAllData,
  };
}
