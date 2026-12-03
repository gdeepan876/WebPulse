import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend
);

export default function LatencyChart({ samples, onPingNow }) {
  const labels = samples.map((s) =>
    new Date(s.timestamp).toLocaleTimeString([], {
      minute: "2-digit",
      second: "2-digit",
    })
  );

  const latencyValues = samples.map((s) => (s.ok ? s.latencyMs : null));
  const failureMarkers = samples.map((s) => (!s.ok ? s.latencyMs || 460 : null));
  const warningThreshold = samples.map(() => 220);

  const data = {
    labels,
    datasets: [
      {
        label: "Latency (ms)",
        data: latencyValues,
        borderColor: "#06b6d4",
        backgroundColor: (context) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;
          if (!chartArea) return "rgba(6, 182, 212, 0.2)";
          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, "rgba(6, 182, 212, 0.38)");
          gradient.addColorStop(0.6, "rgba(59, 130, 246, 0.16)");
          gradient.addColorStop(1, "rgba(139, 92, 246, 0.02)");
          return gradient;
        },
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointRadius: 3.5,
        pointHoverRadius: 6,
        pointBackgroundColor: "#22d3ee",
        pointBorderColor: "#0f172a",
        spanGaps: false,
      },
      {
        label: "Failed Requests",
        data: failureMarkers,
        borderColor: "#f43f5e",
        backgroundColor: "#f43f5e",
        showLine: false,
        pointRadius: 6,
        pointStyle: "crossRot",
      },
      {
        label: "Weak Threshold (220 ms)",
        data: warningThreshold,
        borderColor: "rgba(168, 85, 247, 0.75)",
        borderDash: [6, 6],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 250 },
    plugins: {
      legend: {
        position: "top",
        labels: {
          color: "#cbd5e1",
          boxWidth: 12,
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: "#0f172a",
        borderColor: "#334155",
        borderWidth: 1,
        mode: "index",
        intersect: false,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        suggestedMax: 350,
        grid: { color: "rgba(148, 163, 184, 0.1)" },
        ticks: { color: "#94a3b8" },
        title: {
          display: true,
          text: "Latency (ms)",
          color: "#94a3b8",
        },
      },
      x: {
        grid: { display: false },
        ticks: { color: "#94a3b8", maxTicksLimit: 8 },
      },
    },
  };

  return (
    <div className="card chart-card">
      <div className="card-header">
        <div>
          <h2>Network Latency Trend</h2>
          <p className="card-subtitle">
            Live heartbeat probes every 2.5s with predictive weak-signal threshold
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onPingNow}>
          Ping Now
        </button>
      </div>
      <div className="chart-wrapper">
        <Line data={data} options={options} />
      </div>
    </div>
  );
}
