/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  AlertOctagon,
  BarChart3,
  Box,
  CalendarClock,
  Cpu,
  LayoutDashboard,
  Layers,
  Menu,
  Sliders,
  Sprout,
  X,
} from 'lucide-react';
import { Garden3D } from './components/Garden3D';
import { ControlView } from './components/views/ControlView';
import { DashboardView } from './components/views/DashboardView';
import { IoTGuideView } from './components/views/IoTGuideView';
import { ReportsView } from './components/views/ReportsView';
import { ScheduleView } from './components/views/ScheduleView';
import { ZonesView } from './components/views/ZonesView';
import { useFarmSimulation } from './hooks/useFarmSimulation';
import { NavTab } from './types/farm';
import { formatSimClock, getDayLabelShort } from './utils/moisture';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'garden3d', label: 'สวน 3 มิติ', icon: Box },
  { id: 'control', label: 'ควบคุมการรดน้ำ', icon: Sliders },
  { id: 'zones', label: 'จัดการโซน', icon: Layers },
  { id: 'schedule', label: 'ตารางเวลา', icon: CalendarClock },
  { id: 'reports', label: 'รายงานและสถิติ', icon: BarChart3 },
  { id: 'iot', label: 'คู่มือ IoT', icon: Cpu },
];

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'ภาพรวมระบบฟาร์มอัจฉริยะ',
  garden3d: 'สวนจำลอง 3 มิติแบบโต้ตอบได้',
  control: 'ศูนย์ควบคุมการรดน้ำและปั๊มน้ำ',
  zones: 'จัดการโซนปลูกทั้ง 4 แปลง',
  schedule: 'ตารางเวลารดน้ำอัตโนมัติ',
  reports: 'รายงาน สถิติ และการส่งออกข้อมูล',
  iot: 'โครงสร้างฮาร์ดแวร์ ESP32 และ MQTT',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sim = useFarmSimulation();
  const { state } = sim;

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <div className="mb-6 flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block font-display text-sm font-bold text-[#0F1F17] whitespace-nowrap">
                Smart Garden 3D
              </span>
              <span className="block text-[11px] text-[#4A6054] whitespace-nowrap">
                ระบบรดน้ำอัตโนมัติ
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="ปิดเมนู"
            className="rounded-lg p-1.5 text-[#4A6054] hover:bg-[#EAF2EC] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#15803D] text-white'
                    : 'text-[#334B3E] hover:bg-[#EAF2EC] hover:text-[#0F1F17]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Explicit Simulation Notice (Footer inside Sidebar) */}
      <div className="mt-6 rounded-xl border border-[#0F1F17]/10 bg-[#F4F8F5] p-3.5 text-[11px] leading-relaxed text-[#4A6054]">
        <p className="font-semibold text-[#0F1F17]">โหมดจำลอง (Simulation)</p>
        <p className="mt-0.5">
          ยังไม่ได้เชื่อมต่ออุปกรณ์ IoT จริง ข้อมูลทั้งหมดบันทึกไว้ใน LocalStorage ของเบราว์เซอร์
        </p>
        <div className="mt-2.5 flex items-center justify-between border-t border-[#0F1F17]/8 pt-2 font-mono text-[11px] tabular-nums">
          <span>เวลาจำลอง</span>
          <span className="font-semibold text-[#0F1F17]">
            {getDayLabelShort(state.simDayOfWeek)} {formatSimClock(state.simClockMinutes)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F7F4] text-[#0F1F17]">
      {/* Desktop Sidebar */}
      <aside className="glass-panel fixed inset-y-0 left-0 z-30 hidden w-[252px] border-r lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F1F17]/35 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] bg-white shadow-xl transition-transform duration-200 lg:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-[252px]">
        {/* Clean Header Bar */}
        <header className="glass-panel sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="เปิดเมนู"
              className="rounded-lg p-2 text-[#0F1F17] hover:bg-[#EAF2EC] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-base font-semibold text-[#0F1F17] sm:text-lg">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden text-xs text-[#4A6054] md:inline whitespace-nowrap">
              {state.mode === 'auto' ? 'Auto' : 'Manual'} · ปั๊ม{' '}
              <span
                className={`font-semibold ${
                  state.emergencyStop
                    ? 'text-[#DC2626]'
                    : state.pumpOn
                      ? 'text-[#15803D]'
                      : 'text-[#4A6054]'
                }`}
              >
                {state.emergencyStop ? 'หยุดฉุกเฉิน' : state.pumpOn ? 'ON' : 'OFF'}
              </span>{' '}
              · ถังน้ำ{' '}
              <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
                {state.tankLevelPct.toFixed(0)}%
              </span>
            </span>

            {state.emergencyStop ? (
              <button
                type="button"
                onClick={sim.resetEmergencyStop}
                className="flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0"
              >
                ปลดล็อกฉุกเฉิน
              </button>
            ) : (
              <button
                type="button"
                onClick={sim.triggerEmergencyStop}
                className="flex items-center gap-1.5 rounded-xl bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] whitespace-nowrap shrink-0"
              >
                <AlertOctagon className="h-3.5 w-3.5" />
                หยุดฉุกเฉิน
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className={`flex-1 ${activeTab === 'garden3d' ? 'p-3 sm:p-4' : 'p-4 sm:p-6'}`}>
          <div className={activeTab === 'garden3d' ? 'h-full w-full' : 'mx-auto max-w-[1280px]'}>
            {activeTab === 'dashboard' && (
              <DashboardView
                state={state}
                onOpen3D={() => setActiveTab('garden3d')}
                onOpenReports={() => setActiveTab('reports')}
                onTogglePump={() => sim.togglePump()}
                onToggleZone={sim.toggleZoneSprinkler}
                onSetPlantMoisture={sim.setPlantMoisture}
                onRefillTank={sim.refillTank}
                onSimulateRain={sim.simulateRain}
                onSimulateDrought={sim.simulateDrought}
                onSetSimSpeed={(spd) => sim.setSimControls({ simSpeed: spd })}
              />
            )}

            {activeTab === 'garden3d' && (
              <Garden3D
                state={state}
                onTogglePump={() => sim.togglePump()}
                onToggleZone={sim.toggleZoneSprinkler}
                onSetPlantMoisture={sim.setPlantMoisture}
                onRefillTank={sim.refillTank}
                onSetSimSpeed={(spd) => sim.setSimControls({ simSpeed: spd })}
              />
            )}

            {activeTab === 'control' && (
              <ControlView
                state={state}
                onSetMode={sim.setMode}
                onTogglePump={sim.togglePump}
                onToggleZone={sim.toggleZoneSprinkler}
                onEmergencyStop={sim.triggerEmergencyStop}
                onResetEmergency={sim.resetEmergencyStop}
                onSetDryRunProtection={sim.setDryRunProtection}
                onSetEnvironment={sim.setEnvironment}
                onSetSimControls={sim.setSimControls}
                onRefillTank={sim.refillTank}
                onSimulateRain={sim.simulateRain}
                onSimulateDrought={sim.simulateDrought}
              />
            )}

            {activeTab === 'zones' && (
              <ZonesView
                state={state}
                onUpdateZoneConfig={sim.updateZoneConfig}
                onToggleZone={sim.toggleZoneSprinkler}
                onSetPlantMoisture={sim.setPlantMoisture}
              />
            )}

            {activeTab === 'schedule' && (
              <ScheduleView
                state={state}
                onAddSchedule={sim.addSchedule}
                onUpdateSchedule={sim.updateSchedule}
                onDeleteSchedule={sim.deleteSchedule}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView state={state} onResetAllData={sim.resetAllData} />
            )}

            {activeTab === 'iot' && <IoTGuideView state={state} />}
          </div>
        </main>
      </div>
    </div>
  );
}
