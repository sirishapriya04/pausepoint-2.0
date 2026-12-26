import { useState } from "react";
import { BarChart3, CalendarDays, Flame, Target, CheckCircle2, Clock3 } from "lucide-react";
import { formatWatchTime } from "../utils/format.js";

function AnalyticsSection({ analytics, compact = false }) {
  const [range, setRange] = useState("weekly");

  const stats = analytics?.stats || {};
  const chartData =
    range === "weekly"
      ? analytics?.weeklyChart || []
      : analytics?.monthlyChart || [];

  const maxSeconds = Math.max(
    60,
    ...chartData.map((d) => d.secondsWatched || 0)
  );

  const heatmap = analytics?.calendarHeatmap || [];

  const getHeatColor = (seconds) => {
    if (!seconds || seconds <= 0) return "bg-white/[0.04]";
    const mins = seconds / 60;
    if (mins < 10) return "bg-violet-900/70";
    if (mins < 30) return "bg-violet-700/80";
    if (mins < 60) return "bg-violet-500";
    return "bg-violet-300";
  };

  if (compact) {
    const weekly = analytics?.weeklyChart || [];
    const maxW = Math.max(60, ...weekly.map((d) => d.secondsWatched || 0));

    return (
      <div className="rounded-2xl border border-white/10 bg-[#12121c] p-6 flex flex-col">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-white">Learning Activity</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Last 7 days · {formatWatchTime(stats.weekSecondsWatched || 0)} total
            </p>
          </div>
          <BarChart3 className="text-violet-400" size={20} />
        </div>

        <div className="flex h-40 items-end justify-between gap-2.5 flex-1">
          {weekly.map((day) => {
            const pct = day.secondsWatched > 0
              ? Math.max(10, Math.round((day.secondsWatched / maxW) * 100))
              : 4;
            return (
              <div
                key={day.date}
                className="group flex h-full flex-1 flex-col justify-end gap-2"
                title={`${day.date}: ${formatWatchTime(day.secondsWatched)}`}
              >
                <div className="relative flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      day.secondsWatched > 0
                        ? "bg-gradient-to-t from-violet-700 to-violet-400 group-hover:from-violet-600 group-hover:to-violet-300"
                        : "bg-white/5"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-center text-[11px] text-zinc-500">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat
          icon={Clock3}
          color="text-violet-400"
          label="This Week"
          value={formatWatchTime(stats.weekSecondsWatched || 0)}
          sub={`Goal: ${stats.weeklyGoalMinutes || 420}m (${stats.weeklyGoalPercent || 0}%)`}
        />
        <MiniStat
          icon={CalendarDays}
          color="text-blue-400"
          label="Last 30 Days"
          value={formatWatchTime(stats.monthSecondsWatched || 0)}
          sub={`${stats.inProgressVideos || 0} videos in progress`}
        />
        <MiniStat
          icon={CheckCircle2}
          color="text-emerald-400"
          label="Avg. Completion"
          value={`${stats.avgCompletionPercent || 0}%`}
          sub={`${stats.completedVideos || 0} of ${stats.videosTracked || 0} completed`}
        />
        <MiniStat
          icon={Flame}
          color="text-orange-400"
          label="Current Streak"
          value={`${stats.streakDays || 0} ${stats.streakDays === 1 ? "Day" : "Days"}`}
          sub={`Today: ${formatWatchTime(stats.todaySecondsWatched || 0)}`}
        />
      </div>

      {/* Weekly / Monthly chart */}
      <div className="rounded-2xl border border-white/10 bg-[#12121c] p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 size={19} className="text-violet-400" />
              Watch Time Trend
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Tracked automatically whenever you study saved videos.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#09090f] p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setRange("weekly")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                range === "weekly"
                  ? "bg-violet-600 text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              7 Days
            </button>
            <button
              type="button"
              onClick={() => setRange("monthly")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                range === "monthly"
                  ? "bg-violet-600 text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              30 Days
            </button>
          </div>
        </div>

        <div className="flex h-56 items-end justify-between gap-1.5 sm:gap-2 overflow-x-auto pb-1">
          {chartData.map((day, index) => {
            const pct =
              day.secondsWatched > 0
                ? Math.max(8, Math.round((day.secondsWatched / maxSeconds) * 100))
                : 3;
            const showLabel =
              range === "weekly" || index % 3 === 0 || index === chartData.length - 1;

            return (
              <div
                key={day.date}
                className="group relative flex h-full flex-1 min-w-[8px] flex-col justify-end gap-2"
                title={`${day.date}: ${formatWatchTime(day.secondsWatched)}${
                  day.videosCompleted ? ` · ${day.videosCompleted} completed` : ""
                }`}
              >
                <div className="flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      day.secondsWatched > 0
                        ? "bg-gradient-to-t from-violet-700 to-violet-400 group-hover:to-violet-200"
                        : "bg-white/5"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="h-4 text-center text-[10px] text-zinc-500">
                  {showLabel ? day.label : ""}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 12-week activity calendar */}
      <div className="rounded-2xl border border-white/10 bg-[#12121c] p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CalendarDays size={19} className="text-violet-400" />
              Learning Activity Calendar
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Last 12 weeks of study sessions.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span>Less</span>
            <span className="h-3 w-3 rounded-sm bg-white/[0.04]" />
            <span className="h-3 w-3 rounded-sm bg-violet-900/70" />
            <span className="h-3 w-3 rounded-sm bg-violet-700/80" />
            <span className="h-3 w-3 rounded-sm bg-violet-500" />
            <span className="h-3 w-3 rounded-sm bg-violet-300" />
            <span>More</span>
          </div>
        </div>

        <div className="grid grid-cols-12 sm:grid-cols-14 md:grid-cols-[repeat(21,minmax(0,1fr))] gap-1.5">
          {heatmap.map((day) => (
            <div
              key={day.date}
              title={`${day.date}: ${formatWatchTime(day.secondsWatched)} · ${day.videosCompleted} completed`}
              className={`aspect-square rounded-[4px] border border-white/[0.04] transition hover:scale-110 ${getHeatColor(
                day.secondsWatched
              )}`}
            />
          ))}
        </div>
      </div>

      {/* Goals snapshot */}
      <div className="grid gap-4 md:grid-cols-2">
        <GoalBarCard
          title="Daily Watch-Time Goal"
          currentSeconds={stats.todaySecondsWatched || 0}
          goalMinutes={stats.dailyGoalMinutes || 60}
          percent={stats.dailyGoalPercent || 0}
          color="bg-violet-500"
        />
        <GoalBarCard
          title="Weekly Watch-Time Goal"
          currentSeconds={stats.weekSecondsWatched || 0}
          goalMinutes={stats.weeklyGoalMinutes || 420}
          percent={stats.weeklyGoalPercent || 0}
          color="bg-emerald-500"
        />
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, color, label, value, sub }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#12121c] p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-400">{label}</span>
        <Icon size={18} className={color} />
      </div>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{sub}</p>
    </div>
  );
}

function GoalBarCard({ title, currentSeconds, goalMinutes, percent, color }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#12121c] p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Target size={16} className="text-violet-400" />
          {title}
        </div>
        <span className="text-sm font-bold text-white">{percent}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2.5 text-xs text-zinc-500">
        {formatWatchTime(currentSeconds)} watched of {formatWatchTime(goalMinutes * 60)} target
      </p>
    </div>
  );
}

export default AnalyticsSection;
