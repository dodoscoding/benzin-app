import { useEffect, useRef, useState } from 'react';
import storage from 'expo-sqlite/kv-store';
import { BadData, createClient, Quota, Stale, validate, type Fault, type Snapshot } from './api';
import { initial, models, step, type Action } from './fuel';

const cache = 'debug.simulation.last.v1';
function cached(): Snapshot | undefined {
  try {
    return validate(JSON.parse(storage.getItemSync(cache) ?? 'null'));
  } catch {
    return undefined;
  }
}
export function useTestServer() {
  const [client] = useState(createClient);
  const [local, setLocal] = useState(() => models.map(initial));
  const [snapshot, setSnapshot] = useState(cached);
  const [estimate, setEstimate] = useState<Snapshot['cars']>();
  const [mode, setMode] = useState<'local' | 'api' | 'offline' | 'blocked'>('local');
  const [message, say] = useState('');
  const [busy, wait] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [],
  );
  const cars = mode === 'local' ? local : (estimate ?? snapshot?.cars ?? local);
  async function sync(change?: { index: number; action: Action; revision: string }, fault?: Fault) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort(), 5000);
    wait(true);
    try {
      const { snapshot: next, renewed } = await client.sync(controller.signal, change, fault);
      setSnapshot(next);
      setEstimate(undefined);
      setMode('api');
      say(renewed ? 'Oturum yenilendi' : '');
      try {
        storage.setItemSync(cache, JSON.stringify(next));
      } catch {
        say('Son veri kaydedilemedi');
      }
    } catch (error) {
      if (error instanceof BadData || error instanceof Quota || error instanceof Stale) {
        setMode('blocked');
        say(
          error instanceof BadData
            ? 'Geçersiz veri reddedildi'
            : error instanceof Quota
              ? 'Kota doldu · 5 sn sonra yenile'
              : 'Veri değişti · Önce yenile',
        );
      } else {
        setMode('offline');
        say('Çevrimdışı · Yerel tahmin');
      }
    } finally {
      clearTimeout(timer);
      pending.current = null;
      wait(false);
    }
  }
  function act(index: number, action: Action) {
    if (pending.current || mode === 'blocked') return;
    if (mode === 'api' && snapshot) return sync({ index, action, revision: snapshot.revision });
    const update = (old: Snapshot['cars']) =>
      old.map((car, i) => (i === index ? step(car, action) : car));
    if (mode === 'offline') setEstimate((old) => update(old ?? cars));
    else setLocal(update);
  }
  function disconnect() {
    if (pending.current) return;
    setMode('local');
    setEstimate(undefined);
    say('');
    void client.disconnect(new AbortController().signal)?.catch(() => {});
  }
  return {
    cars,
    mode,
    busy,
    message,
    act,
    disconnect,
    refresh: (fault?: Fault) => sync(undefined, fault),
  };
}
