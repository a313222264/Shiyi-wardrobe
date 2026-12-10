import type { WeatherCondition } from '../types.js';

export interface WeatherResult {
  city: string;
  temperatureC: number;
  condition: WeatherCondition;
  description: string;
  source: 'open-meteo' | 'manual';
}

function mapWmoCode(code: number): { condition: WeatherCondition; description: string } {
  if (code === 0 || code === 1) return { condition: 'sunny', description: '晴朗' };
  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return { condition: 'cloudy', description: '多云/阴' };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return { condition: 'rainy', description: '有雨' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: 'snowy', description: '降雪' };
  }
  return { condition: 'windy', description: '微风/多变' };
}

export async function fetchOpenMeteoWeather(
  city: string,
  fetchImpl: typeof fetch
): Promise<WeatherResult> {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=zh&format=json`;
  const geoRes = await fetchImpl(geoUrl);
  if (!geoRes.ok) {
    throw new Error(`Geocoding failed: ${geoRes.status}`);
  }
  const geoData = (await geoRes.json()) as {
    results?: { name: string; latitude: number; longitude: number }[];
  };
  const loc = geoData.results?.[0];
  if (!loc) {
    throw new Error('City not found');
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,weather_code`;
  const weatherRes = await fetchImpl(forecastUrl);
  if (!weatherRes.ok) {
    throw new Error(`Forecast failed: ${weatherRes.status}`);
  }
  const weatherData = (await weatherRes.json()) as {
    current?: { temperature_2m?: number; weather_code?: number };
  };
  const temp = weatherData.current?.temperature_2m;
  const code = weatherData.current?.weather_code ?? 0;
  if (typeof temp !== 'number') {
    throw new Error('Missing temperature data');
  }
  const mapped = mapWmoCode(code);
  return {
    city: loc.name || city,
    temperatureC: Math.round(temp * 10) / 10,
    condition: mapped.condition,
    description: mapped.description,
    source: 'open-meteo'
  };
}
