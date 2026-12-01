const PRAYER_LOCATION = {
  lat: -2.364995,
  lng: 115.446357,
  timeZone: 8
};

const prayerSchedule = [
  { name: 'Subuh', time: '04:30' },
  { name: 'Zuhur', time: '12:00' },
  { name: 'Asar', time: '15:15' },
  { name: 'Maghrib', time: '18:00' },
  { name: 'Isya', time: '19:30' }
];

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(value);
}

function d2r(value) {
  return value * Math.PI / 180;
}

function r2d(value) {
  return value * 180 / Math.PI;
}

function fixAngle(angle) {
  return angle - 360 * Math.floor(angle / 360);
}

function fixHour(hour) {
  return hour - 24 * Math.floor(hour / 24);
}

function julianDate(year, month, day) {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function sunCoords(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(d2r(g)) + 0.020 * Math.sin(d2r(2 * g)));
  const e = 23.439 - 0.00000036 * D;
  const RA = r2d(Math.atan2(Math.cos(d2r(e)) * Math.sin(d2r(L)), Math.cos(d2r(L)))) / 15;
  const eqt = q / 15 - fixHour(RA);
  const decl = Math.asin(Math.sin(d2r(e)) * Math.sin(d2r(L)));
  return { decl, eqt };
}

function midDay(jd, longitude, timezone) {
  const sp = sunCoords(jd);
  return fixHour(12 - sp.eqt - longitude / 15 + timezone);
}

function sunAngleTime(angle, jd, latitude, longitude, timezone, isSunset) {
  const sp = sunCoords(jd);
  const decl = sp.decl;
  const term = (Math.sin(d2r(angle)) - Math.sin(d2r(latitude)) * Math.sin(decl)) / (Math.cos(d2r(latitude)) * Math.cos(decl));
  const H = r2d(Math.acos(Math.min(Math.max(term, -1), 1)));
  return midDay(jd, longitude, timezone) + (isSunset ? H : -H) / 15;
}

function asrTime(step, jd, latitude, longitude, timezone) {
  const decl = sunCoords(jd).decl;
  const lat = d2r(latitude);
  const angle = r2d(Math.atan(1 / (step + Math.tan(Math.abs(lat - decl)))));
  return sunAngleTime(angle, jd, latitude, longitude, timezone, true);
}

function timeToString(time) {
  const fixed = fixHour(time + 0.5 / 60);
  const hours = Math.floor(fixed);
  const minutes = Math.floor((fixed - hours) * 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function getDailyPrayerTimes(date, location) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const jd = julianDate(year, month, day);
  const longitude = location.lng;
  const latitude = location.lat;
  const timezone = location.timeZone;

  const fajr = sunAngleTime(-18, jd, latitude, longitude, timezone, false);
  const dhuhr = midDay(jd, longitude, timezone);
  const asr = asrTime(1, jd, latitude, longitude, timezone);
  const maghrib = sunAngleTime(-0.833, jd, latitude, longitude, timezone, true);
  const isha = sunAngleTime(-17, jd, latitude, longitude, timezone, true);

  return [
    { name: 'Subuh', time: timeToString(fajr) },
    { name: 'Zuhur', time: timeToString(dhuhr) },
    { name: 'Asar', time: timeToString(asr) },
    { name: 'Maghrib', time: timeToString(maghrib) },
    { name: 'Isya', time: timeToString(isha) }
  ];
}

function getBalanganPrayerTimes(date = new Date()) {
  // Jadwal harian dihitung ulang dari koordinat masjid di Balangan (WITA).
  return getDailyPrayerTimes(date, PRAYER_LOCATION);
}

function getNextPrayerIndex(schedule) {
  const now = new Date();
  for (let i = 0; i < schedule.length; i += 1) {
    const [hour, minute] = schedule[i].time.split(':').map(Number);
    const prayerTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
    if (prayerTime > now) {
      return i;
    }
  }
  return 0;
}

function renderPrayerWidget(element) {
  if (!element) return;
  const data = getBalanganPrayerTimes(new Date()) || prayerSchedule;
  const nextIndex = getNextPrayerIndex(data);
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  thead.innerHTML = '<tr><th>Shalat</th><th>Waktu</th></tr>';
  table.appendChild(thead);
  const tbody = document.createElement('tbody');

  data.forEach((item, index) => {
    const row = document.createElement('tr');
    row.className = index === nextIndex ? 'prayer-row next' : '';
    row.innerHTML = `<td>${item.name}</td><td>${item.time}</td>`;
    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  element.innerHTML = '';
  element.appendChild(table);
}
