const ADDRESS = /^((?:[0-9a-f]{2}:){5}[0-9a-f]{2})(?:-|$)/i;

/**
 * What a car's sound system is recognised by. iOS names a Bluetooth one by its address and the kind of
 * connection, such as "00:12:6F:15:41:33-tsco" for calls. The address alone is the same for music, and
 * should be on every phone. Apple doesn't promise that, so it has to be tried with two iPhones.
 * FuelSnapshot.swift does the same while the app is closed: change both.
 */
export const soundSystemId = (uid: string) => ADDRESS.exec(uid)?.[1].toUpperCase() ?? uid;

/** Whether another phone could know the sound system by this too. USB and CarPlay have no address. */
export const isBluetoothAddress = (uid: string) => uid.length === 17 && ADDRESS.test(uid);
