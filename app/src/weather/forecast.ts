/** Open-Meteo: free without a key for apps with no ads or payments. Credit is required (CC BY 4.0). */
import type { Day } from './advice';
import { readSky, type Sky } from './sky';

export type Forecast = { temperature: number; days: Day[] };

/** About 10 km, so the service never learns where the car is exactly. */
export const coarse = (degrees: number) => degrees.toFixed(1);

export const placeQuery = (latitude: number, longitude: number) =>
  `latitude=${coarse(latitude)}&longitude=${coarse(longitude)}`;

/** The address of the forecast for the scene, which widget-extension/Sky.swift asks too. */
export const skyUrl = (place: string) =>
  `https://api.open-meteo.com/v1/forecast?${place}` +
  '&hourly=weather_code&daily=sunrise,sunset' +
  '&models=best_match,ecmwf_ifs025,gfs_seamless,meteofrance_seamless,ukmo_seamless' +
  '&forecast_days=3&timezone=auto&timeformat=unixtime';

export async function forecast(latitude: number, longitude: number): Promise<Forecast> {
  const response = await fetch(
    'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${coarse(latitude)}&longitude=${coarse(longitude)}` +
      '&current=temperature_2m' +
      '&daily=temperature_2m_min,temperature_2m_max,precipitation_sum,snowfall_sum,wind_gusts_10m_max' +
      '&forecast_days=3&timezone=auto',
  );
  if (!response.ok) throw new Error('No forecast');
  const { current, daily } = await response.json();
  const temperature = current?.temperature_2m;
  if (typeof temperature !== 'number' || !daily?.temperature_2m_min?.length)
    throw new Error('No forecast');
  return {
    temperature,
    days: daily.temperature_2m_min.map((min: number, i: number) => ({
      min,
      max: daily.temperature_2m_max[i],
      rain: daily.precipitation_sum[i] ?? 0,
      snow: daily.snowfall_sum[i] ?? 0,
      gusts: daily.wind_gusts_10m_max[i] ?? 0,
    })),
  };
}

/** The weather of the coming days hour by hour, for the scene behind the car. */
export async function skyForecast(place: string): Promise<Sky> {
  const response = await fetch(skyUrl(place));
  const sky = response.ok ? readSky(await response.json(), Date.now()) : null;
  if (!sky) throw new Error('No forecast');
  return sky;
}
