import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { DailyStatPoint, FarmState, HourlyMoisturePoint } from '../types/farm';
import { getZoneAverageMoisture } from '../utils/moisture';

Chart.register(
  LineController,
  BarController,
  DoughnutController,
  LineElement,
  BarElement,
  PointElement,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  Legend,
);

const BASE_FONT = '"IBM Plex Sans Thai", system-ui, sans-serif';

export const HourlyMoistureChart: React.FC<{ data: HourlyMoisturePoint[] }> = ({ data }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels: data.map((d) => d.time),
        datasets: [
          {
            label: 'Zone A · ไม้ดอก',
            data: data.map((d) => d.zoneA),
            borderColor: '#E11D48',
            backgroundColor: 'rgba(225, 29, 72, 0.08)',
            tension: 0.35,
            borderWidth: 2,
            pointRadius: 3,
          },
          {
            label: 'Zone B · ไม้ประดับ',
            data: data.map((d) => d.zoneB),
            borderColor: '#0D9488',
            backgroundColor: 'rgba(13, 148, 136, 0.08)',
            tension: 0.35,
            borderWidth: 2,
            pointRadius: 3,
          },
          {
            label: 'Zone C · ผักสวนครัว',
            data: data.map((d) => d.zoneC),
            borderColor: '#15803D',
            backgroundColor: 'rgba(21, 128, 61, 0.1)',
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: 3,
          },
          {
            label: 'Zone D · ไม้ผล',
            data: data.map((d) => d.zoneD),
            borderColor: '#D97706',
            backgroundColor: 'rgba(217, 119, 6, 0.08)',
            tension: 0.35,
            borderWidth: 2,
            pointRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: BASE_FONT, size: 11 },
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              color: '#334B3E',
            },
          },
          tooltip: {
            titleFont: { family: BASE_FONT },
            bodyFont: { family: BASE_FONT },
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}%`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: BASE_FONT, size: 11 }, color: '#4A6054' },
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: 'rgba(15,31,23,0.06)' },
            ticks: {
              font: { family: BASE_FONT, size: 11 },
              color: '#4A6054',
              callback: (v) => `${v}%`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [data]);

  return (
    <div className="relative h-[250px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

export const DailyMoistureChart: React.FC<{ data: DailyStatPoint[] }> = ({ data }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels: data.map((d) => d.date),
        datasets: [
          {
            label: 'Zone A (ไม้ดอก)',
            data: data.map((d) => d.moistureA),
            borderColor: '#E11D48',
            tension: 0.3,
            borderWidth: 2,
          },
          {
            label: 'Zone B (ไม้ประดับ)',
            data: data.map((d) => d.moistureB),
            borderColor: '#0D9488',
            tension: 0.3,
            borderWidth: 2,
          },
          {
            label: 'Zone C (ผักสวนครัว)',
            data: data.map((d) => d.moistureC),
            borderColor: '#15803D',
            tension: 0.3,
            borderWidth: 2.5,
          },
          {
            label: 'Zone D (ไม้ผล)',
            data: data.map((d) => d.moistureD),
            borderColor: '#D97706',
            tension: 0.3,
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: BASE_FONT, size: 11 },
              usePointStyle: true,
              color: '#334B3E',
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: BASE_FONT, size: 11 }, color: '#4A6054' },
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: 'rgba(15,31,23,0.06)' },
            ticks: {
              font: { family: BASE_FONT, size: 11 },
              color: '#4A6054',
              callback: (v) => `${v}%`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [data]);

  return (
    <div className="relative h-[260px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

export const WaterUsageBarChart: React.FC<{ data: DailyStatPoint[] }> = ({ data }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: data.map((d) => d.date),
        datasets: [
          {
            label: 'ปริมาณน้ำที่ใช้ (ลิตร)',
            data: data.map((d) => d.waterL),
            backgroundColor: 'rgba(2, 132, 199, 0.82)',
            hoverBackgroundColor: '#0369A1',
            borderRadius: 8,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            titleFont: { family: BASE_FONT },
            bodyFont: { family: BASE_FONT },
            callbacks: {
              label: (ctx) => `${ctx.parsed.y} ลิตร`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: BASE_FONT, size: 11 }, color: '#4A6054' },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(15,31,23,0.06)' },
            ticks: {
              font: { family: BASE_FONT, size: 11 },
              color: '#4A6054',
              callback: (v) => `${v} L`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [data]);

  return (
    <div className="relative h-[250px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

export const ZoneUsageDoughnutChart: React.FC<{ state: FarmState }> = ({ state }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: state.zones.map((z) => `${z.code} · ${z.name}`),
        datasets: [
          {
            data: state.zones.map((z) => Math.round(z.waterUsedTodayL * 10) / 10),
            backgroundColor: state.zones.map((z) => z.color),
            borderWidth: 2,
            borderColor: '#FFFFFF',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: BASE_FONT, size: 11 },
              usePointStyle: true,
              color: '#334B3E',
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.label}: ${ctx.parsed} ลิตร`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [state.zones]);

  return (
    <div className="relative h-[250px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};

export const ZoneEfficiencyChart: React.FC<{ state: FarmState }> = ({ state }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: state.zones.map((z) => `${z.code} · ${z.name}`),
        datasets: [
          {
            label: 'ความชื้นปัจจุบัน (%)',
            data: state.zones.map((z) => getZoneAverageMoisture(state, z.id)),
            backgroundColor: '#15803D',
            borderRadius: 6,
            maxBarThickness: 28,
          },
          {
            label: 'ความชื้นเป้าหมาย (%)',
            data: state.zones.map((z) => z.targetMoisture),
            backgroundColor: '#94A3B8',
            borderRadius: 6,
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: BASE_FONT, size: 11 },
              usePointStyle: true,
              color: '#334B3E',
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: BASE_FONT, size: 11 }, color: '#4A6054' },
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: 'rgba(15,31,23,0.06)' },
            ticks: {
              font: { family: BASE_FONT, size: 11 },
              color: '#4A6054',
              callback: (v) => `${v}%`,
            },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [state]);

  return (
    <div className="relative h-[250px] w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};
