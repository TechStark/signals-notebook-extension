import { describe, it, expect } from 'vitest';
import { getHostPermissionStatus, hostToMatchPattern } from './config';

describe('hostToMatchPattern', () => {
  it('wraps a host in an https match pattern', () => {
    expect(hostToMatchPattern('*.signalsresearch-f7.revvitycloud.net')).toBe(
      'https://*.signalsresearch-f7.revvitycloud.net/*'
    );
  });
});

describe('getHostPermissionStatus', () => {
  it('maps every host to its granted state', async () => {
    const checker = async (origins: string[]) => origins[0] !== 'https://denied.example.com/*';
    await expect(
      getHostPermissionStatus(['ok.example.com', 'denied.example.com'], checker)
    ).resolves.toEqual({ 'ok.example.com': true, 'denied.example.com': false });
  });

  it('checks the https wildcard pattern for each host', async () => {
    const seen: string[][] = [];
    await getHostPermissionStatus(['a.example.com', '*.b.example.com'], async (origins) => {
      seen.push(origins);
      return true;
    });
    expect(seen).toEqual([
      ['https://a.example.com/*'],
      ['https://*.b.example.com/*']
    ]);
  });

  it('returns an empty map for no hosts', async () => {
    await expect(getHostPermissionStatus([], async () => true)).resolves.toEqual({});
  });
});