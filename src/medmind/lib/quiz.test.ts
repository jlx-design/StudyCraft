import { describe, it, expect } from 'vitest';
import { presentOptions, validateOptions, type Option } from './quiz';

const opts: Option[] = [
  { id: 'o-radial', body: 'Radial nerve' }, { id: 'o-axillary', body: 'Axillary nerve' },
  { id: 'o-median', body: 'Median nerve' }, { id: 'o-msc', body: 'Musculocutaneous nerve' },
];
describe('answer mapping (regression: every option showed as A)', () => {
  it('assigns distinct labels A to D', () => { expect(presentOptions(opts).map(o => o.label)).toEqual(['A', 'B', 'C', 'D']); });
  it('keeps option identity after 500 shuffles', () => {
    for (let n = 0; n < 500; n++) {
      const shown = presentOptions(opts);
      expect(shown.find(o => o.body === 'Axillary nerve')!.id).toBe('o-axillary');
      expect(new Set(shown.map(o => o.id)).size).toBe(4);
    }
  });
  it('does not mutate the input', () => { const c = JSON.stringify(opts); presentOptions(opts); expect(JSON.stringify(opts)).toBe(c); });
  it('rejects duplicate or too few options', () => {
    expect(validateOptions(opts)).toBeNull();
    expect(validateOptions([opts[0]])).not.toBeNull();
    expect(validateOptions([opts[0], { id: 'x', body: ' radial NERVE ' }])).not.toBeNull();
  });
});
