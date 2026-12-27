/** Sea-level air pressure, which the sensors count in, in psi. */
const AIR = 14.5;
const PSI_PER_BAR = 14.5038;

/**
 * The tyre's pressure in bar from a "BR" sensor's broadcast, or null for anything else: status,
 * battery (0.1 V), temperature (°C), two bytes of absolute pressure (0.1 psi) and a checksum of an
 * unknown kind. As worked out by github.com/omadon/TPMS_BLE_BR and github.com/andi38/TPMS, and not
 * yet tried with a real sensor. Off the valve a sensor gives about 0.
 */
export function pressureOf(data: string): number | null {
  if (!/^[0-9a-f]{14}$/i.test(data)) return null;
  const bar = (parseInt(data.slice(6, 10), 16) / 10 - AIR) / PSI_PER_BAR;
  return bar > 7 ? null : Math.max(0, bar);
}

/** Below this no tyre is on the sensor, or the tyre is flat. */
export const ON_A_TYRE = 0.5;
