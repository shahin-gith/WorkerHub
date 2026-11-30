import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  Moon,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  Timer,
} from 'lucide-react';
import { Language, SalatMethodId } from '../../types';
import {
  calculateSalatTimes,
  formatCountdownMs,
  formatSgClockSeconds,
  formatSgTime,
  getNextPrayerCountdown,
  getSingaporeDateParts,
  PrayerSchedule,
} from '../../services/salatEngine';

interface SalatTimeViewProps {
  language: Language;
}

const METHOD_OPTIONS: Array<{ id: SalatMethodId; label: string; desc: string }> = [
  {
    id: 'muis_shafii',
    label: "MUIS Singapore (Shafi'i)",
    desc: 'Fajr 20° · Isha 18° · Official Singapore',
  },
  {
    id: 'muis_hanafi',
    label: 'Singapore (Hanafi Asr)',
    desc: 'Fajr 20° · Isha 18° · 2× Shadow Asr',
  },
  {
    id: 'karachi_hanafi',
    label: 'Karachi / South Asia',
    desc: 'Fajr 18° · Isha 18° · Hanafi Asr',
  },
];

const TASBIH_PRESETS = [
  { label: 'SubhanAllah', arabic: 'سبحان الله', target: 33 },
  { label: 'Alhamdulillah', arabic: 'الحمد لله', target: 33 },
  { label: 'Allahu Akbar', arabic: 'الله أكبر', target: 34 },
];

export const SalatTimeView: React.FC<SalatTimeViewProps> = ({ language }) => {
  const [method, setMethod] = useState<SalatMethodId>(() => {
    try {
      const saved = localStorage.getItem('workerhub_salat_method');
      if (saved === 'muis_shafii' || saved === 'muis_hanafi' || saved === 'karachi_hanafi') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'muis_shafii';
  });

  const [now, setNow] = useState<Date>(() => new Date());
  const [tasbihIdx, setTasbihIdx] = useState(0);
  const [tasbihCount, setTasbihCount] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleMethodChange = (next: SalatMethodId) => {
    setMethod(next);
    try {
      localStorage.setItem('workerhub_salat_method', next);
    } catch {
      // ignore
    }
  };

  const sgParts = getSingaporeDateParts(now);

  const todaySchedule = useMemo(
    () => calculateSalatTimes(sgParts.year, sgParts.month, sgParts.day, method),
    [sgParts.year, sgParts.month, sgParts.day, method]
  );

  const countdown = useMemo(
    () => getNextPrayerCountdown(now, method),
    [now, method]
  );

  const sevenDaySchedule = useMemo<PrayerSchedule[]>(() => {
    const rows: PrayerSchedule[] = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const ref = new Date(
        Date.UTC(sgParts.year, sgParts.month - 1, sgParts.day + offset, 12, 0, 0)
      );
      rows.push(
        calculateSalatTimes(
          ref.getUTCFullYear(),
          ref.getUTCMonth() + 1,
          ref.getUTCDate(),
          method
        )
      );
    }
    return rows;
  }, [sgParts.year, sgParts.month, sgParts.day, method]);

  const prayerRows = [
    {
      id: 'imsak',
      name: language === 'bn' ? 'সেহরি শেষ (ইমসাক)' : 'Sehri Ends (Imsak)',
      time: todaySchedule.imsak,
      tag: language === 'bn' ? 'ফজরের ১০ মি. আগে' : '10m before Fajr',
    },
    {
      id: 'Fajr',
      name: language === 'bn' ? 'ফজর (Fajr)' : 'Fajr',
      time: todaySchedule.fajr,
      tag: language === 'bn' ? 'রোজা শুরু' : 'Fast starts',
    },
    {
      id: 'Sunrise',
      name: language === 'bn' ? 'সূর্যোদয় (Sunrise)' : 'Sunrise (Syuruk)',
      time: todaySchedule.sunrise,
      tag: language === 'bn' ? 'ফজর ওয়াক্ত শেষ' : 'Fajr ends',
    },
    {
      id: 'Dhuhr',
      name: language === 'bn' ? 'যোহর (Dhuhr)' : 'Dhuhr',
      time: todaySchedule.dhuhr,
      tag: '',
    },
    {
      id: 'Asr',
      name: language === 'bn' ? 'আসর (Asr)' : 'Asr',
      time: todaySchedule.asr,
      tag: method === 'muis_shafii' ? "Shafi'i" : 'Hanafi',
    },
    {
      id: 'Maghrib',
      name: language === 'bn' ? 'মাগরিব / সূর্যাস্ত ও ইফতার' : 'Maghrib · Sunset & Iftar',
      time: todaySchedule.maghrib,
      tag: language === 'bn' ? 'ইফতার সময়' : 'Iftar time',
    },
    {
      id: 'Isha',
      name: language === 'bn' ? 'এশা (Isha)' : 'Isha',
      time: todaySchedule.isha,
      tag: '',
    },
  ];

  const activeTasbih = TASBIH_PRESETS[tasbihIdx];

  return (
    <div className="space-y-5 pb-24 max-w-6xl mx-auto px-4 sm:px-6 pt-6">
      {/* Header & Live SG Clock */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Moon className="w-6 h-6 text-amber-500 shrink-0" />
            <span>
              {language === 'bn'
                ? 'নামাজ, সেহরি ও ইফতারের সময়সূচী (সিঙ্গাপুর)'
                : 'Singapore Salat, Sehri & Iftar Times'}
            </span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {todaySchedule.gregorianLabel} · {todaySchedule.hijriLabel}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-right self-start sm:self-auto">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Singapore Time (UTC+8)
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatSgClockSeconds(now)}
          </div>
        </div>
      </div>

      {/* Hero Countdown Split: Next Prayer & Ramadan Sehri/Iftar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Next Prayer Countdown Card */}
        <div className="lg:col-span-7 bg-slate-900 dark:bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-amber-400 font-semibold">
                {language === 'bn' ? 'পরবর্তী নামাজ' : 'Next Prayer'} · {countdown.nextPrayerName}
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums mt-1 tracking-tight">
                {formatCountdownMs(countdown.remainingMs)}
              </div>
              <div className="text-xs text-slate-300 mt-1 tabular-nums">
                {language === 'bn' ? 'ওয়াক্ত শুরু:' : 'Starts at'}{' '}
                {formatSgTime(countdown.nextPrayerTime)} ·{' '}
                {language === 'bn' ? 'চলমান:' : 'Current:'} {countdown.currentPrayerName}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-500/15 text-amber-400 shrink-0">
              <Timer className="w-7 h-7" />
            </div>
          </div>

          {/* Prayer Window Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>{countdown.currentPrayerName}</span>
              <span>{countdown.progressPercent}% elapsed</span>
              <span>{countdown.nextPrayerName}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-500"
                style={{ width: `${countdown.progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Ramadan Sehri, Sunrise & Sunset / Iftar Live Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {language === 'bn'
                  ? 'রমজান সেহরি ও ইফতার কাউন্টডাউন'
                  : 'Ramadan Sehri & Iftar Countdown'}
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {countdown.ramadanTargetName} in{' '}
                <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                  {formatCountdownMs(countdown.ramadanRemainingMs)}
                </span>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              Fast: {todaySchedule.fastingDurationText}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                <span>Sehri End</span>
              </div>
              <div className="font-bold tabular-nums text-slate-900 dark:text-white mt-1 text-sm">
                {formatSgTime(todaySchedule.imsak)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                <Sunrise className="w-3.5 h-3.5 text-amber-500" />
                <span>Sunrise</span>
              </div>
              <div className="font-bold tabular-nums text-slate-900 dark:text-white mt-1 text-sm">
                {formatSgTime(todaySchedule.sunrise)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <Sunset className="w-3.5 h-3.5" />
                <span>Iftar / Sunset</span>
              </div>
              <div className="font-bold tabular-nums text-emerald-900 dark:text-emerald-200 mt-1 text-sm">
                {formatSgTime(todaySchedule.maghrib)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Calculation Method Switch */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {METHOD_OPTIONS.map((opt) => {
          const active = method === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleMethodChange(opt.id)}
              className={`p-3 rounded-xl border text-left transition-colors ${
                active
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-500 text-slate-900 dark:text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="text-xs font-bold">{opt.label}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Daily Prayer Schedule + Qibla Compass & Tasbih */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Today's Complete Prayer Schedule */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {language === 'bn' ? 'আজকের নামাজের সময়' : "Today's Salat Timetable"}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Singapore (1.35°N, 103.82°E)
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {prayerRows.map((row) => {
              const isNext = countdown.nextPrayerName === row.id;
              return (
                <div
                  key={row.id}
                  className={`py-3 px-3 rounded-xl flex items-center justify-between gap-2 ${
                    isNext ? 'bg-amber-50/90 dark:bg-amber-950/30' : ''
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{row.name}</span>
                      {isNext && (
                        <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          · Next
                        </span>
                      )}
                    </div>
                    {row.tag && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.tag}
                      </div>
                    )}
                  </div>

                  <div className="text-sm font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                    {formatSgTime(row.time)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Qibla Compass + Tasbih Counter */}
        <div className="lg:col-span-5 space-y-4">
          {/* Qibla Direction */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-amber-500" />
                <span>{language === 'bn' ? 'কিবলার দিক (সিঙ্গাপুর)' : 'Qibla Direction'}</span>
              </div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                {todaySchedule.qiblaBearingDeg}° WNW
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'bn'
                  ? 'সিঙ্গাপুর থেকে উত্তর-পশ্চিম (২৯২.৯°) দিকে কাবা শরীফ।'
                  : 'Face West-Northwest (292.9° clockwise from True North) toward Makkah.'}
              </p>
            </div>

            <div className="relative w-20 h-20 rounded-full border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
              <span className="absolute top-1 text-[9px] font-bold text-slate-400">N</span>
              <span className="absolute right-1.5 text-[9px] font-bold text-slate-400">E</span>
              <span className="absolute bottom-1 text-[9px] font-bold text-slate-400">S</span>
              <span className="absolute left-1.5 text-[9px] font-bold text-slate-400">W</span>
              <div
                className="w-1 h-12 flex flex-col items-center"
                style={{ transform: `rotate(${todaySchedule.qiblaBearingDeg}deg)` }}
              >
                <div className="w-2.5 h-2.5 rotate-45 bg-emerald-500 -mt-1" />
                <div className="w-0.5 flex-1 bg-emerald-500" />
              </div>
            </div>
          </div>

          {/* Digital Tasbih Counter */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'bn' ? 'ডিজিটাল তসবিহ' : 'Digital Tasbih'}
              </h3>
              <button
                type="button"
                onClick={() => setTasbihCount(0)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {TASBIH_PRESETS.map((p, idx) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTasbihIdx(idx);
                    setTasbihCount(0);
                  }}
                  className={`flex-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg truncate ${
                    tasbihIdx === idx
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setTasbihCount((c) => c + 1)}
              className="w-full py-5 rounded-2xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-bold flex flex-col items-center justify-center gap-1 active:scale-[0.98] transition-transform"
            >
              <span className="text-lg">{activeTasbih.arabic}</span>
              <span className="text-3xl font-extrabold font-mono tabular-nums">
                {tasbihCount} / {activeTasbih.target}
              </span>
              <span className="text-[11px] opacity-80">Tap anywhere to count</span>
            </button>
          </div>
        </div>
      </div>

      {/* 7-Day Timetable (Prayer, Sunrise, Sunset / Iftar & Sehri) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-500" />
            <span>
              {language === 'bn'
                ? 'আগামী ৭ দিনের সেহরি, ইফতার ও নামাজের সময়সূচী'
                : '7-Day Sehri, Sunrise, Prayer & Iftar Timetable'}
            </span>
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            <span>Maghrib = Sunset &amp; Iftar</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 px-2 font-semibold">Sehri End</th>
                <th className="py-2 px-2 font-semibold">Fajr</th>
                <th className="py-2 px-2 font-semibold">Sunrise</th>
                <th className="py-2 px-2 font-semibold">Dhuhr</th>
                <th className="py-2 px-2 font-semibold">Asr</th>
                <th className="py-2 px-2 font-semibold text-emerald-600 dark:text-emerald-400">
                  Iftar / Sunset
                </th>
                <th className="py-2 pl-2 font-semibold">Isha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {sevenDaySchedule.map((day, idx) => (
                <tr
                  key={day.dateKey}
                  className={idx === 0 ? 'bg-amber-50/70 dark:bg-amber-950/20 font-bold' : ''}
                >
                  <td className="py-2.5 pr-3 font-sans text-slate-900 dark:text-white">
                    {idx === 0 ? `Today (${day.dateKey})` : day.dateKey}
                  </td>
                  <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                    {formatSgTime(day.imsak)}
                  </td>
                  <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                    {formatSgTime(day.fajr)}
                  </td>
                  <td className="py-2.5 px-2 text-slate-500 dark:text-slate-400">
                    {formatSgTime(day.sunrise)}
                  </td>
                  <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                    {formatSgTime(day.dhuhr)}
                  </td>
                  <td className="py-2.5 px-2 text-slate-700 dark:text-slate-300">
                    {formatSgTime(day.asr)}
                  </td>
                  <td className="py-2.5 px-2 text-emerald-700 dark:text-emerald-400 font-bold">
                    {formatSgTime(day.maghrib)}
                  </td>
                  <td className="py-2.5 pl-2 text-slate-700 dark:text-slate-300">
                    {formatSgTime(day.isha)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
