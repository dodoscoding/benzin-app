// Example scenarios, not specifications for a particular vehicle or model year.
export const models = [
  { name: 'BMW 320i', capacity: 59, percent: 65, average: 7.2 },
  { name: 'Mercedes C200', capacity: 66, percent: 48, average: 8.1 },
  { name: 'Mazda 3', capacity: 51, percent: 72, average: 6.4 },
] as const;
type Model = (typeof models)[number];
export type Action = 'start' | 'stop' | 'reset' | 'fill' | 'add10' | 10 | 50;
export function initial(model: Model) {
  return {
    model,
    engineRunning: false,
    ml: model.capacity * model.percent * 10,
    used: 0,
    added: 0,
    last: 0,
  };
}
type Tank = ReturnType<typeof initial>;
const perKm = (model: Model) => Math.round(model.average * 10); // mL/km
export function step(tank: Tank, action: Action): Tank {
  if (action === 'reset') return initial(tank.model);
  if (action === 'start' || action === 'stop')
    return { ...tank, engineRunning: action === 'start' && tank.ml > 0 };
  if (typeof action === 'number') {
    const spent = Math.min(tank.ml, action * perKm(tank.model));
    return {
      ...tank,
      engineRunning: tank.ml > spent,
      ml: tank.ml - spent,
      used: tank.used + spent,
      last: -spent,
    };
  }
  const room = tank.model.capacity * 1000 - tank.ml;
  const added = action === 'fill' ? room : Math.min(room, 10000);
  return {
    ...tank,
    engineRunning: false,
    ml: tank.ml + added,
    added: tank.added + added,
    last: added,
  };
}
export function metrics(t: Tank, cents: number) {
  const rate = perKm(t.model);
  return {
    percent: t.ml / (t.model.capacity * 10),
    range: Math.floor(t.ml / rate),
    km: t.used / rate,
    tripKm: Math.max(0, -t.last / rate),
    cost: Math.round((t.used * cents) / 1000) / 100,
    lastCost: Math.round((Math.abs(t.last) * cents) / 1000) / 100,
  };
}
