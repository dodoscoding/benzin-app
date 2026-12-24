import { beforeEach, expect, it, vi } from 'vitest';
import { deleteExportFiles, shareExport } from './exportFile';

// Stand-ins for the share sheet and the phone's files.
const files = new Map<string, string>();
const folders = new Set<string>();
const share = vi.fn<(content: { url: string }) => Promise<unknown>>();
vi.mock('react-native', () => ({
  Share: { share: (content: { url: string }) => share(content) },
}));
vi.mock('expo-file-system', () => {
  class Entry {
    uri: string;
    constructor(parent: string | { uri: string }, name: string) {
      this.uri = `${typeof parent === 'string' ? parent : parent.uri}/${name}`;
    }
  }
  return {
    Paths: { cache: 'file:///cache' },
    Directory: class extends Entry {
      get exists() {
        return folders.has(this.uri);
      }
      create() {
        folders.add(this.uri);
      }
      delete() {
        folders.delete(this.uri);
        for (const path of files.keys()) if (path.startsWith(`${this.uri}/`)) files.delete(path);
      }
    },
    File: class extends Entry {
      write(text: string) {
        files.set(this.uri, text);
      }
    },
  };
});
const data = vi.fn();
vi.mock('./exportData', () => ({ exportData: (withLocations: boolean) => data(withLocations) }));

const url = 'file:///cache/export/fuellog-verileri.json';

beforeEach(() => {
  files.clear();
  folders.clear();
  share.mockReset().mockResolvedValue({ action: 'sharedAction' });
  data.mockReset().mockImplementation((withLocations) => ({ withLocations }));
});

const ENDINGS = ['sharedAction', 'dismissedAction'];

it.each(ENDINGS)('shares the file and deletes it after %s', async (action) => {
  let shared: string | undefined;
  share.mockImplementation(async (content) => {
    shared = files.get(content.url);
    return { action };
  });
  await shareExport(true);
  expect(share).toHaveBeenCalledWith({ url });
  expect(shared).toBe('{"withLocations":true}');
  expect(files.size).toBe(0);
});

it('deletes the file when sharing fails, and works again', async () => {
  share.mockRejectedValueOnce(new Error('no room'));
  await expect(shareExport(false)).rejects.toThrow('no room');
  expect(files.size).toBe(0);
  await shareExport(false);
  expect(share).toHaveBeenCalledTimes(2);
});

it('removes what an earlier crash left behind', async () => {
  folders.add('file:///cache/export');
  files.set('file:///cache/export/old.json', 'old');
  share.mockImplementation(async () => expect([...files.keys()]).toEqual([url]));
  await shareExport(false);
  deleteExportFiles();
  expect(files.size).toBe(0);
});

it('opens one share sheet for two taps', async () => {
  let close = () => {};
  share.mockImplementation(() => new Promise<void>((resolve) => (close = resolve)));
  const first = shareExport(false);
  await shareExport(false);
  expect(share).toHaveBeenCalledOnce();
  close();
  await first;
});

it('writes nothing without a car', async () => {
  data.mockReturnValue(null);
  expect(await shareExport(false)).toBe('noCar');
  expect(share).not.toHaveBeenCalled();
});
