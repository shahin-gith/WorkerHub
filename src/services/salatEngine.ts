import { SalatMethodId } from '../types';

export interface PrayerSchedule {
  dateKey: string;
  gregorianLabel: string;
  hijriLabel: string;
  imsak: Date; // Sehri ends
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date; // Sunset & Iftar
  isha: Date;
  fastingDurationText: string;
  qiblaBearingDeg: number;
}

export interface NextPrayerCountdown {
  currentPrayerName: string;
  nextPrayerName: string;
  nextPrayerTime: Date;
  remainingMs: number;
  progressPercent: number;
  isFastingWindow: boolean;
  ramadanTargetName: 'Iftar (Maghrib)' | 'Sehri Ends (Imsak)';
  ramadanTargetTime: Date;
  ramadanRemainingMs: number;
}

export const SINGAPORE_COORDS = {
  lat: 1.3521,
  lng: 103.8198,
  timezoneOffsetHours: 8,
};

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

function sinD(d: number) {
  return Math.sin(d * RAD);
}
function cosD(d: number) {
  return Math.cos(d * RAD);
}
function tanD(d: number) {
  return Math.tan(d * RAD);
}
function arcsinD(x: number) {
  return Math.asin(Math.max(-1, Math.min(1, x))) * DEG;
}
function arccosD(x: number) {
  return Math.acos(Math.max(-1, Math.min(1, x))) * DEG;
}
function arctan2D(y: number, x: number) {
  return Math.atan2(y, x) * DEG;
}
function arccotD(x: number) {
  return Math.atan(1 / x) * DEG;
}
function fixAngle(a: number) {
  return a - 360 * Math.floor(a / 360);
}
function fixHour(h: number) {
  return h - 24 * Math.floor(h / 24);
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function solarPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sinD(g) + 0.02 * sinD(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = arctan2D(cosD(e) * sinD(L), cosD(L)) / 15;
  const eqTime = q / 15 - fixHour(RA);
  const decl = arcsinD(sinD(e) * sinD(L));
  return { decl, eqTime };
}

function sunAngleHours(
  jd: number,
  lat: number,
  angleDeg: number,
  direction: 'ccw' | 'cw',
  baseHour: number
): number {
  const { decl } = solarPosition(jd + baseHour / 24);
  const noon = 12 - solarPosition(jd + 0.5).eqTime;
  const cosT =
    (-sinD(angleDeg) - sinD(lat) * sinD(decl)) / (cosD(lat) * cosD(decl));
  const t = arccosD(cosT) / 15;
  return noon + (direction === 'ccw' ? -t : t);
}

export function computeQiblaBearing(
  lat = SINGAPORE_COORDS.lat,
  lng = SINGAPORE_COORDS.lng
): number {
  const kaabaLat = 21.4225;
  const kaabaLng = 39.8262;
  const dLng = kaabaLng - lng;
  const y = sinD(dLng);
  const x = cosD(lat) * tanD(kaabaLat) - sinD(lat) * cosD(dLng);
  return Math.round(fixAngle(arctan2D(y, x)) * 10) / 10;
}

export function getSingaporeDateParts(now = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const sgMs = now.getTime() + SINGAPORE_COORDS.timezoneOffsetHours * 3600000;
  const sgDate = new Date(sgMs);
  return {
    year: sgDate.getUTCFullYear(),
    month: sgDate.getUTCMonth() + 1,
    day: sgDate.getUTCDate(),
  };
}

export function formatSgTime(date: Date): string {
  const sgMs = date.getTime() + SINGAPORE_COORDS.timezoneOffsetHours * 3600000;
  const d = new Date(sgMs);
  const h24 = d.getUTCHours();
  const min = d.getUTCMinutes();
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${ampm}`;
}

export function formatSgClockSeconds(date: Date): string {
  const sgMs = date.getTime() + SINGAPORE_COORDS.timezoneOffsetHours * 3600000;
  const d = new Date(sgMs);
  const h24 = d.getUTCHours();
  const min = d.getUTCMinutes();
  const sec = d.getUTCSeconds();
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')} ${ampm}`;
}

export function formatCountdownMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function calculateSalatTimes(
  year: number,
  month: number,
  day: number,
  method: SalatMethodId = 'muis_shafii',
  lat = SINGAPORE_COORDS.lat,
  lng = SINGAPORE_COORDS.lng,
  tzHours = SINGAPORE_COORDS.timezoneOffsetHours
): PrayerSchedule {
  const fajrAngle = method === 'karachi_hanafi' ? 18 : 20;
  const ishaAngle = 18;
  const asrFactor = method === 'muis_shafii' ? 1 : 2;

  const jd = julianDate(year, month, day) - lng / (15 * 24);
  const { decl, eqTime } = solarPosition(jd + 0.5);

  const fajrSolar = sunAngleHours(jd, lat, fajrAngle, 'ccw', 5);
  const sunriseSolar = sunAngleHours(jd, lat, 0.833, 'ccw', 6);
  const dhuhrSolar = 12 - eqTime;

  const asrShadowAngle = -arccotD(asrFactor + tanD(Math.abs(lat - decl)));
  const asrSolar = sunAngleHours(jd, lat, asrShadowAngle, 'cw', 15);

  const maghribSolar = sunAngleHours(jd, lat, 0.833, 'cw', 19);
  const ishaSolar = sunAngleHours(jd, lat, ishaAngle, 'cw', 20);

  const toLocalDate = (solarHour: number): Date => {
    const localHour = solarHour + tzHours - lng / 15;
    const utcMidnightMs = Date.UTC(year, month - 1, day, 0, 0, 0);
    const utcMs = utcMidnightMs + (localHour - tzHours) * 3600000;
    return new Date(Math.round(utcMs / 60000) * 60000);
  };

  const fajr = toLocalDate(fajrSolar);
  const imsak = new Date(fajr.getTime() - 10 * 60000);
  const sunrise = toLocalDate(sunriseSolar);
  const dhuhr = new Date(toLocalDate(dhuhrSolar).getTime() + 60000); // +1 min MUIS zenith safeguard
  const asr = toLocalDate(asrSolar);
  const maghrib = toLocalDate(maghribSolar);
  const isha = toLocalDate(ishaSolar);

  const fastMins = Math.max(0, Math.round((maghrib.getTime() - fajr.getTime()) / 60000));
  const fastH = Math.floor(fastMins / 60);
  const fastM = fastMins % 60;

  const midDayRef = new Date(Date.UTC(year, month - 1, day, 12 - tzHours, 0, 0));
  let gregorianLabel = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  let hijriLabel = 'Islamic Calendar';
  try {
    gregorianLabel = new Intl.DateTimeFormat('en-SG', {
      timeZone: 'Asia/Singapore',
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(midDayRef);
    hijriLabel = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', {
      timeZone: 'Asia/Singapore',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(midDayRef);
  } catch {
    // Fallback cleanly if ICU calendar is unavailable
  }

  return {
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    gregorianLabel,
    hijriLabel,
    imsak,
    fajr,
    sunrise,
    dhuhr,
    asr,
    maghrib,
    isha,
    fastingDurationText: `${fastH}h ${fastM}m`,
    qiblaBearingDeg: computeQiblaBearing(lat, lng),
  };
}

export function getNextPrayerCountdown(
  now: Date,
  method: SalatMethodId = 'muis_shafii'
): NextPrayerCountdown {
  const { year, month, day } = getSingaporeDateParts(now);
  const today = calculateSalatTimes(year, month, day, method);

  const tomorrowRef = new Date(Date.UTC(year, month - 1, day + 1, 12, 0, 0));
  const tomorrow = calculateSalatTimes(
    tomorrowRef.getUTCFullYear(),
    tomorrowRef.getUTCMonth() + 1,
    tomorrowRef.getUTCDate(),
    method
  );

  const slots: Array<{ name: string; time: Date }> = [
    { name: 'Fajr', time: today.fajr },
    { name: 'Sunrise', time: today.sunrise },
    { name: 'Dhuhr', time: today.dhuhr },
    { name: 'Asr', time: today.asr },
    { name: 'Maghrib', time: today.maghrib },
    { name: 'Isha', time: today.isha },
    { name: 'Fajr', time: tomorrow.fajr },
  ];

  const nowMs = now.getTime();
  let nextIdx = slots.findIndex((s) => s.time.getTime() > nowMs);
  if (nextIdx === -1) nextIdx = slots.length - 1;

  const nextSlot = slots[nextIdx];
  const prevSlot =
    nextIdx > 0
      ? slots[nextIdx - 1]
      : {
          name: 'Isha',
          time: new Date(today.isha.getTime() - 24 * 3600000),
        };

  const totalWindow = Math.max(1, nextSlot.time.getTime() - prevSlot.time.getTime());
  const elapsed = Math.max(0, nowMs - prevSlot.time.getTime());
  const progressPercent = Math.min(100, Math.max(0, Math.round((elapsed / totalWindow) * 100)));

  const isFastingWindow =
    nowMs >= today.fajr.getTime() && nowMs < today.maghrib.getTime();
  const ramadanTargetName = isFastingWindow ? 'Iftar (Maghrib)' : 'Sehri Ends (Imsak)';
  const ramadanTargetTime = isFastingWindow
    ? today.maghrib
    : nowMs < today.imsak.getTime()
      ? today.imsak
      : tomorrow.imsak;

  return {
    currentPrayerName: prevSlot.name,
    nextPrayerName: nextSlot.name,
    nextPrayerTime: nextSlot.time,
    remainingMs: Math.max(0, nextSlot.time.getTime() - nowMs),
    progressPercent,
    isFastingWindow,
    ramadanTargetName,
    ramadanTargetTime,
    ramadanRemainingMs: Math.max(0, ramadanTargetTime.getTime() - nowMs),
  };
}
