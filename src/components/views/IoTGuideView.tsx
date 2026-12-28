import React, { useState } from 'react';
import { Check, Copy, Cpu, Info, Radio, WifiOff } from 'lucide-react';
import { FarmState } from '../../types/farm';
import { getZoneAverageMoisture } from '../../utils/moisture';

interface IoTGuideViewProps {
  state: FarmState;
}

const SAMPLE_ARDUINO_CODE = `// ตัวอย่างโครงสร้างโค้ด ESP32 + MQTT สำหรับต่อยอดฮาร์ดแวร์จริง
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>

#define DHTPIN 4
#define DHTTYPE DHT22
#define SOIL_A_PIN 32
#define PUMP_RELAY_PIN 26
#define VALVE_A_PIN 25

DHT dht(DHTPIN, DHTTYPE);

void publishTelemetry(PubSubClient& mqtt) {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  int rawA   = analogRead(SOIL_A_PIN);
  float soilA = map(rawA, 3200, 1200, 0, 100);

  String payload = "{";
  payload += "\\"zoneA\\":" + String(soilA, 1) + ",";
  payload += "\\"temp\\":" + String(temp, 1) + ",";
  payload += "\\"humidity\\":" + String(hum, 1);
  payload += "}";
  mqtt.publish("smartgarden/telemetry", payload.c_str());
}`;

export const IoTGuideView: React.FC<IoTGuideViewProps> = ({ state }) => {
  const [copied, setCopied] = useState(false);

  const samplePayload = {
    mode: 'SIMULATION_ONLY',
    hardwareConnected: false,
    device: 'esp32-garden-node-01',
    timestamp: new Date().toISOString(),
    environment: {
      airTempC: Number(state.airTempC.toFixed(1)),
      airHumidityPct: Math.round(state.airHumidityPct),
    },
    waterSystem: {
      pumpOn: state.pumpOn,
      emergencyStop: state.emergencyStop,
      tankLevelPct: Number(state.tankLevelPct.toFixed(1)),
    },
    zones: state.zones.map((z) => ({
      id: z.id,
      name: z.name,
      moistureAvgPct: getZoneAverageMoisture(state, z.id),
      targetPct: z.targetMoisture,
      sprinklerValveOn: z.sprinklerOn,
    })),
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_ARDUINO_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      {/* Explicit Hardware Separation Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#0284C7]/25 bg-[#E0F2FE]/60 px-5 py-4 text-sm text-[#0C4A6E]">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#0284C7]" />
        <div className="space-y-1">
          <p className="font-semibold">
            ยังไม่ได้เชื่อมต่ออุปกรณ์ IoT จริง (ทำงานในโหมดจำลองเพื่อการศึกษา)
          </p>
          <p className="text-xs leading-relaxed text-[#0369A1]">
            ข้อมูลเซนเซอร์ ปั๊มน้ำ และหัวสปริงเกอร์ทั้งหมดที่แสดงในเว็บแอปพลิเคชันนี้เป็นการจำลองด้วยซอฟต์แวร์
            ไม่ได้สั่งงานฮาร์ดแวร์จริงจนกว่าจะเชื่อมต่อกับ MQTT Broker และไมโครคอนโทรลเลอร์ ESP32 / ESP32-C3
          </p>
        </div>
      </div>

      {/* Hardware Architecture Table */}
      <div className="card-flat rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-[#15803D]" />
          <h3 className="font-display text-base font-semibold text-[#0F1F17]">
            สถาปัตยกรรมฮาร์ดแวร์สำหรับต่อยอดโครงงาน Smart Farm
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#0F1F17]/10 text-xs font-medium text-[#4A6054]">
                <th className="pb-2.5 pr-4">อุปกรณ์</th>
                <th className="pb-2.5 pr-4">บทบาทในระบบ</th>
                <th className="pb-2.5 pr-4">พินแนะนำ (ESP32)</th>
                <th className="pb-2.5">MQTT Topic ตัวอย่าง</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0F1F17]/6 text-[13px]">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F1F17]">ESP32 / ESP32-C3</td>
                <td className="py-2.5 pr-4 text-[#4A6054]">หน่วยประมวลผลหลัก เชื่อมต่อ Wi-Fi & MQTT</td>
                <td className="py-2.5 pr-4 font-mono text-xs">USB 5V / VIN</td>
                <td className="py-2.5 font-mono text-xs text-[#0284C7]">smartgarden/status</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F1F17]">Capacitive Soil Sensor v1.2</td>
                <td className="py-2.5 pr-4 text-[#4A6054]">วัดความชื้นในดินทั้ง 4 โซน (ทนการกัดกร่อน)</td>
                <td className="py-2.5 pr-4 font-mono text-xs">GPIO 32, 33, 34, 35</td>
                <td className="py-2.5 font-mono text-xs text-[#0284C7]">smartgarden/telemetry</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F1F17]">DHT22 / AM2302</td>
                <td className="py-2.5 pr-4 text-[#4A6054]">วัดอุณหภูมิและความชื้นสัมพัทธ์ในอากาศ</td>
                <td className="py-2.5 pr-4 font-mono text-xs">GPIO 4 (Data)</td>
                <td className="py-2.5 font-mono text-xs text-[#0284C7]">smartgarden/env</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F1F17]">Float Switch / Ultrasonic</td>
                <td className="py-2.5 pr-4 text-[#4A6054]">วัดระดับน้ำในถังสำหรับป้องกันปั๊มไหม้</td>
                <td className="py-2.5 pr-4 font-mono text-xs">GPIO 5 / 18</td>
                <td className="py-2.5 font-mono text-xs text-[#0284C7]">smartgarden/tank</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F1F17]">Relay Module 4–5 Ch</td>
                <td className="py-2.5 pr-4 text-[#4A6054]">ตัดต่อไฟให้ปั๊มน้ำ DC 12V และโซลินอยด์วาล์ว</td>
                <td className="py-2.5 pr-4 font-mono text-xs">GPIO 25, 26, 27, 14, 12</td>
                <td className="py-2.5 font-mono text-xs text-[#0284C7]">smartgarden/control/#</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Simulated Payload & Arduino Code */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card-flat rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-[#0284C7]" />
              <h4 className="font-display text-base font-semibold text-[#0F1F17]">
                โครงสร้าง JSON Payload จำลอง
              </h4>
            </div>
            <span className="text-[11px] font-medium text-[#4A6054]">ไม่ได้ต่อ Broker จริง</span>
          </div>
          <pre className="max-h-[340px] overflow-auto rounded-xl bg-[#0F1F17] p-4 font-mono text-xs leading-relaxed text-[#D1FAE5]">
            {JSON.stringify(samplePayload, null, 2)}
          </pre>
        </div>

        <div className="card-flat rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-[#15803D]" />
              <h4 className="font-display text-base font-semibold text-[#0F1F17]">
                ตัวอย่างโค้ด ESP32 (Arduino C++)
              </h4>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1 rounded-lg bg-[#EAF2EC] px-2.5 py-1 text-xs font-medium text-[#15803D] hover:bg-[#DCFCE7] whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}
            </button>
          </div>
          <pre className="max-h-[340px] overflow-auto rounded-xl bg-[#0F1F17] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
            {SAMPLE_ARDUINO_CODE}
          </pre>
        </div>
      </div>
    </div>
  );
};
