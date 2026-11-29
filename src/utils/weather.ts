import type {
  LanguageCode,
  LiveWeatherData,
  TripDailyWeatherItem,
} from '../types/wardrobe';

export function mapWeatherConditionToIcon(conditionType: string, isDaytime: boolean): string {
  const type = conditionType.toUpperCase();
  if (type.includes('THUNDER') || type.includes('STORM')) return 'thunderstorm';
  if (type.includes('SNOW') || type.includes('SLEET') || type.includes('HAIL') || type.includes('FLURR')) {
    return 'weather_snowy';
  }
  if (type.includes('RAIN') || type.includes('SHOWER') || type.includes('DRIZZLE')) {
    return 'rainy';
  }
  if (type.includes('FOG') || type.includes('MIST') || type.includes('HAZE')) {
    return 'foggy';
  }
  if (type.includes('WIND')) {
    return 'air';
  }
  if (type.includes('PARTLY_CLOUDY') || type.includes('MOSTLY_CLEAR') || type.includes('SCATTERED')) {
    return isDaytime ? 'partly_cloudy_day' : 'partly_cloudy_night';
  }
  if (type.includes('CLOUD') || type.includes('OVERCAST')) {
    return 'cloud';
  }
  if (type.includes('CLEAR') || type.includes('SUNNY')) {
    return isDaytime ? 'wb_sunny' : 'clear_night';
  }
  return isDaytime ? 'partly_cloudy_day' : 'partly_cloudy_night';
}

export function mapWmoCodeToCondition(
  code: number,
  lang: LanguageCode
): { type: string; text: string } {
  const labels: Record<string, Record<LanguageCode, string>> = {
    CLEAR: { es: 'Despejado', en: 'Clear', it: 'Sereno' },
    PARTLY_CLOUDY: { es: 'Parcialmente nublado', en: 'Partly cloudy', it: 'Parzialmente nuvoloso' },
    CLOUDY: { es: 'Nublado', en: 'Cloudy', it: 'Nuvoloso' },
    FOG: { es: 'Niebla', en: 'Foggy', it: 'Nebbia' },
    DRIZZLE: { es: 'Llovizna', en: 'Drizzle', it: 'Pioggerella' },
    RAIN: { es: 'Lluvia', en: 'Rain', it: 'Pioggia' },
    SNOW: { es: 'Nieve', en: 'Snow', it: 'Neve' },
    THUNDERSTORM: { es: 'Tormenta', en: 'Thunderstorm', it: 'Temporale' },
  };

  let type = 'PARTLY_CLOUDY';
  if (code === 0) type = 'CLEAR';
  else if (code === 1 || code === 2) type = 'PARTLY_CLOUDY';
  else if (code === 3) type = 'CLOUDY';
  else if (code === 45 || code === 48) type = 'FOG';
  else if (code >= 51 && code <= 57) type = 'DRIZZLE';
  else if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) type = 'RAIN';
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) type = 'SNOW';
  else if (code >= 95 && code <= 99) type = 'THUNDERSTORM';

  return { type, text: labels[type][lang] };
}

interface GeocodeComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GeocodeResult {
  formattedAddress?: string;
  postalAddress?: {
    locality?: string;
    administrativeArea?: string;
  };
  addressComponents?: GeocodeComponent[];
}

export function extractCityFromGeocodeResponse(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const results = (data as { results?: GeocodeResult[] }).results;
  if (!Array.isArray(results) || results.length === 0) return null;

  for (const result of results) {
    if (result.postalAddress?.locality) {
      return result.postalAddress.locality;
    }
    const components = result.addressComponents;
    if (Array.isArray(components)) {
      const priorityTypes = [
        'locality',
        'postal_town',
        'administrative_area_level_2',
        'administrative_area_level_1',
      ];
      for (const targetType of priorityTypes) {
        const match = components.find((c) => c.types?.includes(targetType));
        if (match?.longText) return match.longText;
        if (match?.shortText) return match.shortText;
      }
    }
  }

  const fallback = results[0]?.formattedAddress;
  if (fallback) {
    const parts = fallback
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) return parts[parts.length - 2];
    if (parts.length === 1) return parts[0];
  }

  return null;
}

export function formatUpdatedTime(isoString: string, lang: LanguageCode): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const locale = lang === 'es' ? 'es-ES' : lang === 'it' ? 'it-IT' : 'en-GB';
  const hhmm = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  if (lang === 'en') return `Updated ${hhmm}`;
  if (lang === 'it') return `Aggiornato ${hhmm}`;
  return `Actualizado ${hhmm}`;
}

export function formatWeatherSummary(weather: LiveWeatherData): string {
  const temp = Math.round(weather.temperatureC);
  return `${weather.locationName}, ${temp}°C · ${weather.conditionText}`;
}

export type TripWeatherWindowMode =
  | 'historical'
  | 'google-forecast'
  | 'open-meteo-forecast'
  | 'seasonal-historical';

function parseIsoDayUtcMs(isoDate: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function classifyTripWeatherWindow(
  startDate: string,
  endDate: string,
  todayIso: string
): TripWeatherWindowMode {
  const startMs = parseIsoDayUtcMs(startDate);
  const endMs = parseIsoDayUtcMs(endDate);
  const todayMs = parseIsoDayUtcMs(todayIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || Number.isNaN(todayMs)) {
    return 'open-meteo-forecast';
  }
  const safeEndMs = Math.max(startMs, endMs);
  const dayMs = 86_400_000;

  if (safeEndMs < todayMs) {
    return 'historical';
  }
  const endOffsetDays = Math.round((safeEndMs - todayMs) / dayMs);
  const startOffsetDays = Math.round((startMs - todayMs) / dayMs);

  if (startOffsetDays >= 0 && endOffsetDays <= 9) {
    return 'google-forecast';
  }
  if (startOffsetDays >= -1 && endOffsetDays <= 15) {
    return 'open-meteo-forecast';
  }
  return 'seasonal-historical';
}

function shiftIsoDateYear(isoDate: string, yearDelta: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return isoDate;
  const targetYear = Number(m[1]) + yearDelta;
  const month = Number(m[2]);
  let day = Number(m[3]);
  const isLeap = (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0;
  if (month === 2 && day === 29 && !isLeap) {
    day = 28;
  }
  return `${String(targetYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function shiftDateRangeYears(
  startDate: string,
  endDate: string,
  yearDelta: number
): { startDate: string; endDate: string } {
  return {
    startDate: shiftIsoDateYear(startDate, yearDelta),
    endDate: shiftIsoDateYear(endDate, yearDelta),
  };
}

function isRainOrStormType(conditionType: string): boolean {
  const t = conditionType.toUpperCase();
  return (
    t.includes('RAIN') ||
    t.includes('SHOWER') ||
    t.includes('DRIZZLE') ||
    t.includes('THUNDER') ||
    t.includes('STORM')
  );
}

function isSnowType(conditionType: string): boolean {
  const t = conditionType.toUpperCase();
  return t.includes('SNOW') || t.includes('SLEET') || t.includes('HAIL');
}

export function summarizeTripDailyWeather(
  days: TripDailyWeatherItem[],
  lang: LanguageCode,
  basis: 'forecast' | 'seasonal-historical' | 'historical'
): {
  minTempC: number;
  maxTempC: number;
  dominantConditionText: string;
  dominantConditionType: string;
  rainyDaysCount: number;
  summaryText: string;
  packingHint: string;
} {
  if (days.length === 0) {
    const fallbackCond =
      lang === 'it' ? 'Variabile' : lang === 'en' ? 'Variable' : 'Variable';
    return {
      minTempC: 15,
      maxTempC: 21,
      dominantConditionText: fallbackCond,
      dominantConditionType: 'PARTLY_CLOUDY',
      rainyDaysCount: 0,
      summaryText: `15°–21°C · ${fallbackCond}`,
      packingHint:
        lang === 'it'
          ? 'Prepara capi a strati versatili per adattarti al meteo.'
          : lang === 'en'
            ? 'Pack versatile layers to adapt to changing conditions.'
            : 'Prepara capas versátiles para adaptarte al clima.',
    };
  }

  let minTemp = Infinity;
  let maxTemp = -Infinity;
  let rainyDaysCount = 0;
  let snowyDaysCount = 0;
  const counts = new Map<string, { count: number; text: string; type: string }>();

  for (const day of days) {
    if (day.minTempC < minTemp) minTemp = day.minTempC;
    if (day.maxTempC > maxTemp) maxTemp = day.maxTempC;
    const isRain =
      isRainOrStormType(day.conditionType) ||
      (typeof day.precipProb === 'number' && day.precipProb >= 50);
    if (isRain) rainyDaysCount += 1;
    if (isSnowType(day.conditionType)) snowyDaysCount += 1;

    const key = day.conditionType.toUpperCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { count: 1, text: day.conditionText, type: day.conditionType });
    }
  }

  let dominant = { count: -1, text: days[0].conditionText, type: days[0].conditionType };
  for (const entry of counts.values()) {
    if (entry.count > dominant.count) {
      dominant = entry;
    }
  }

  const roundedMin = Math.round(minTemp);
  const roundedMax = Math.round(maxTemp);
  const tempRange =
    roundedMin === roundedMax ? `${roundedMax}°C` : `${roundedMin}°–${roundedMax}°C`;

  const basisSuffix =
    basis === 'seasonal-historical'
      ? lang === 'it'
        ? ' (stima)'
        : lang === 'en'
          ? ' (seasonal)'
          : ' (estacional)'
      : '';

  const summaryText = `${tempRange} · ${dominant.text}${basisSuffix}`.slice(0, 120);

  let packingHint = '';
  if (snowyDaysCount > 0 || roundedMin <= 4) {
    packingHint =
      lang === 'it'
        ? 'Previsto freddo intenso: includi cappotto caldo, maglieria e sciarpa.'
        : lang === 'en'
          ? 'Cold weather expected: pack a warm coat, knitwear, and scarf.'
          : 'Clima frío previsto: incluye abrigo cálido, punto y bufanda.';
  } else if (rainyDaysCount > 0) {
    packingHint =
      lang === 'it'
        ? 'Possibile pioggia in viaggio: porta trench impermeabile e scarpe chiuse.'
        : lang === 'en'
          ? 'Rain expected during your trip: pack a waterproof coat and closed shoes.'
          : 'Probable lluvia en el viaje: añade gabardina impermeable y calzado cerrado.';
  } else if (roundedMax >= 26) {
    packingHint =
      lang === 'it'
        ? 'Temperature calde: prediligi tessuti leggeri (lino, cotone) e occhiali da sole.'
        : lang === 'en'
          ? 'Warm temperatures ahead: pack breathable fabrics (linen, cotton) and sunglasses.'
          : 'Temperaturas cálidas: prioriza tejidos frescos (lino, algodón) y gafas de sol.';
  } else if (roundedMax - roundedMin >= 10) {
    packingHint =
      lang === 'it'
        ? 'Forte escursione termica tra giorno e sera: scegli look a strati con giacca leggera.'
        : lang === 'en'
          ? 'Notable day-to-night temperature swing: dress in layers with a light jacket.'
          : 'Contraste térmico día/noche: lleva capas y una chaqueta ligera para la tarde.';
  } else {
    packingHint =
      lang === 'it'
        ? 'Clima mite e stabile: capi di mezza stagione e una giacca versatile sono ideali.'
        : lang === 'en'
          ? 'Mild, steady weather: mid-season staples and a light jacket work great.'
          : 'Clima templado y estable: prendas de entretiempo y una chaqueta versátil serán ideales.';
  }

  return {
    minTempC: roundedMin,
    maxTempC: roundedMax,
    dominantConditionText: dominant.text,
    dominantConditionType: dominant.type,
    rainyDaysCount,
    summaryText,
    packingHint,
  };
}

export function inferWeatherIconFromNote(weatherNote: string): string {
  const lower = weatherNote.toLowerCase();
  if (lower.includes('torment') || lower.includes('storm') || lower.includes('temporal')) {
    return 'thunderstorm';
  }
  if (lower.includes('nieve') || lower.includes('snow') || lower.includes('neve')) {
    return 'weather_snowy';
  }
  if (
    lower.includes('lluv') ||
    lower.includes('rain') ||
    lower.includes('piogg') ||
    lower.includes('drizzle') ||
    lower.includes('lloviz')
  ) {
    return 'rainy';
  }
  if (lower.includes('niebla') || lower.includes('fog') || lower.includes('nebbia')) {
    return 'foggy';
  }
  if (
    lower.includes('sole') ||
    lower.includes('despej') ||
    lower.includes('sun') ||
    lower.includes('clear') ||
    lower.includes('sereno')
  ) {
    return 'wb_sunny';
  }
  if (lower.includes('nublado') || lower.includes('cloud') || lower.includes('nuvol')) {
    return lower.includes('parcial') || lower.includes('partly') || lower.includes('parzial')
      ? 'partly_cloudy_day'
      : 'cloud';
  }
  return 'partly_cloudy_day';
}
