import { describe, expect, it } from 'vitest';
import {
  createDefaultSeismicParams,
  seismicToCsv,
  simulateSeismicDetection,
} from './seismicDetector';

describe('seismic extraction detector model', () => {
  it('flags illegal heavy excavator harmonics that standard earthquake bandpass filters miss', () => {
    const res = simulateSeismicDetection({
      ...createDefaultSeismicParams(),
      sourceType: 'heavy_excavator',
    });

    expect(res.classification.alertLevel).toBe('ILLEGAL_EXTRACTION_ALERT');
    expect(res.spectralCentroidHz).toBeGreaterThan(10);
    expect(res.harmonicIndex).toBeGreaterThan(0.6);
  });

  it('distinguishes natural tectonic microquakes from illegal mining blasts', () => {
    const quake = simulateSeismicDetection({
      ...createDefaultSeismicParams(),
      sourceType: 'tectonic_microquake',
    });
    expect(quake.classification.alertLevel).toBe('NATURAL_EVENT');
    expect(quake.spectralCentroidHz).toBeLessThan(8);
  });

  it('exports valid seismogram CSV', () => {
    const res = simulateSeismicDetection(createDefaultSeismicParams());
    const csv = seismicToCsv(res);
    expect(csv.trim().split('\n').length).toBe(res.timeSec.length + 1);
  });
});
