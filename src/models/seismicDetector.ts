export type SeismicSourceType =
  | 'illegal_mining_blast'
  | 'heavy_excavator'
  | 'logging_convoy'
  | 'tectonic_microquake'
  | 'ambient_wind';

export interface SeismicStation {
  id: string;
  xKm: number;
  yKm: number;
}

export interface SeismicParams {
  sourceType: SeismicSourceType;
  sourceXKm: number; // 1..19
  sourceYKm: number; // 1..19
  backgroundNoiseStd: number; // 0.05..0.6
  attenuationQ: number; // 30..200
  sampleRateHz: number; // 100 Hz fixed analytical grid
}

export interface SeismicClassificationScores {
  miningBlastProb: number;
  excavatorProb: number;
  loggingTruckProb: number;
  tectonicProb: number;
  predictedClass: SeismicSourceType;
  alertLevel: 'ILLEGAL_EXTRACTION_ALERT' | 'NATURAL_EVENT' | 'AMBIENT';
}

export interface SeismicResult {
  stations: SeismicStation[];
  timeSec: number[];
  waveformStation1: number[];
  filteredQuakeBand: number[];
  freqHz: number[];
  psdDb: number[];
  staLtaPeak: number;
  spectralCentroidHz: number;
  harmonicIndex: number;
  estimatedXKm: number;
  estimatedYKm: number;
  localizationErrorKm: number;
  classification: SeismicClassificationScores;
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SEISMIC_STATIONS: SeismicStation[] = [
  { id: 'STN-N', xKm: 10, yKm: 2.5 },
  { id: 'STN-E', xKm: 17.5, yKm: 10 },
  { id: 'STN-S', xKm: 10, yKm: 17.5 },
  { id: 'STN-W', xKm: 2.5, yKm: 10 },
];

export function createDefaultSeismicParams(): SeismicParams {
  return {
    sourceType: 'heavy_excavator',
    sourceXKm: 12.6,
    sourceYKm: 7.4,
    backgroundNoiseStd: 0.14,
    attenuationQ: 85,
    sampleRateHz: 100,
  };
}

export function simulateSeismicDetection(raw: SeismicParams): SeismicResult {
  const sx = clamp(raw.sourceXKm, 1, 19);
  const sy = clamp(raw.sourceYKm, 1, 19);
  const noiseStd = clamp(raw.backgroundNoiseStd, 0.05, 0.6);
  const qFactor = clamp(raw.attenuationQ, 30, 200);
  const fs = 100;
  const durationSec = 4.0;
  const nSamples = fs * durationSec;
  const rand = mulberry32(7103 + raw.sourceType.length * 57);

  const stn1 = SEISMIC_STATIONS[0];
  const dist1Km = Math.max(0.5, Math.hypot(sx - stn1.xKm, sy - stn1.yKm));
  const geomAtten = 1 / Math.sqrt(dist1Km);
  const vRayleigh = 2.6; // km/s

  const timeSec: number[] = [];
  const waveformStation1: number[] = [];
  const filteredQuakeBand: number[] = [];

  for (let i = 0; i < nSamples; i++) {
    const t = i / fs;
    timeSec.push(t);
    const noise = (rand() + rand() - 1) * noiseStd;
    let sig = 0;
    let quakeLow = 0;

    if (raw.sourceType === 'illegal_mining_blast') {
      // Impulsive high-energy blast at t=1.2s with 8-22 Hz coda
      const dt = t - 1.2;
      if (dt >= 0) {
        const env = Math.exp(-dt * 4.5);
        sig = 2.6 * geomAtten * env * (Math.sin(2 * Math.PI * 14 * dt) + 0.55 * Math.sin(2 * Math.PI * 24 * dt));
        quakeLow = 0.6 * geomAtten * env * Math.sin(2 * Math.PI * 3.5 * dt);
      }
    } else if (raw.sourceType === 'heavy_excavator') {
      // Continuous diesel engine + hydraulic rock-breaker harmonic comb (16, 24, 32 Hz)
      const mod = 0.75 + 0.25 * Math.sin(2 * Math.PI * 1.6 * t);
      sig =
        1.45 *
        geomAtten *
        mod *
        (0.7 * Math.sin(2 * Math.PI * 16 * t) +
          0.9 * Math.sin(2 * Math.PI * 24 * t) +
          0.5 * Math.sin(2 * Math.PI * 32 * t));
      quakeLow = 0.08 * Math.sin(2 * Math.PI * 2.1 * t);
    } else if (raw.sourceType === 'logging_convoy') {
      // Passing heavy timber trucks: 6-14 Hz + 20 Hz axle rumble envelope peaking around t=2.0s
      const env = Math.exp(-Math.pow((t - 2.0) / 0.85, 2));
      sig =
        1.55 *
        geomAtten *
        env *
        (0.8 * Math.sin(2 * Math.PI * 9.5 * t) + 0.65 * Math.sin(2 * Math.PI * 18.5 * t));
      quakeLow = 0.14 * env * Math.sin(2 * Math.PI * 2.8 * t);
    } else if (raw.sourceType === 'tectonic_microquake') {
      // Natural P+S wave dominated by 1.5 - 4.5 Hz
      const dt = t - 1.0;
      if (dt >= 0) {
        const pEnv = Math.exp(-dt * 2.4) * 0.45;
        const sEnv = dt > 0.55 ? Math.exp(-(dt - 0.55) * 1.6) * 1.8 : 0;
        const wave = pEnv * Math.sin(2 * Math.PI * 2.6 * dt) + sEnv * Math.sin(2 * Math.PI * 1.9 * dt);
        sig = wave * geomAtten;
        quakeLow = wave * geomAtten;
      }
    } else {
      sig = 0.12 * Math.sin(2 * Math.PI * 0.8 * t);
      quakeLow = sig;
    }

    const anelastic = Math.exp((-Math.PI * 12 * dist1Km) / (qFactor * vRayleigh * 25));
    waveformStation1.push(sig * anelastic + noise);
    filteredQuakeBand.push(quakeLow * anelastic + noise * 0.35);
  }

  // Compute DFT Power Spectral Density 1..45 Hz
  const freqHz: number[] = [];
  const psdDb: number[] = [];
  let weightedFreq = 0;
  let totalPower = 0;
  let highBandPower = 0;
  let lowBandPower = 0;

  for (let f = 1; f <= 45; f += 1) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < nSamples; i++) {
      const ang = (2 * Math.PI * f * i) / fs;
      re += waveformStation1[i] * Math.cos(ang);
      im -= waveformStation1[i] * Math.sin(ang);
    }
    const pwr = (re * re + im * im) / (nSamples * nSamples);
    freqHz.push(f);
    psdDb.push(10 * Math.log10(Math.max(1e-7, pwr)));

    weightedFreq += f * pwr;
    totalPower += pwr;
    if (f >= 12 && f <= 36) highBandPower += pwr;
    if (f >= 1 && f <= 5) lowBandPower += pwr;
  }

  const spectralCentroidHz = totalPower > 0 ? weightedFreq / totalPower : 0;
  const harmonicIndex = clamp(highBandPower / Math.max(1e-6, lowBandPower + highBandPower), 0, 1);

  // STA/LTA peak ratio
  let maxSta = 0;
  let sumAll = 0;
  for (let i = 0; i < nSamples; i++) sumAll += Math.abs(waveformStation1[i]);
  const lta = Math.max(1e-4, sumAll / nSamples);
  const win = 20;
  for (let i = 0; i <= nSamples - win; i++) {
    let s = 0;
    for (let k = 0; k < win; k++) s += Math.abs(waveformStation1[i + k]);
    maxSta = Math.max(maxSta, s / win);
  }
  const staLtaPeak = clamp(maxSta / lta, 1, 15);

  // Classify based on spectral centroid, STA/LTA impulsiveness, and harmonic band
  let miningBlastProb = 0.05;
  let excavatorProb = 0.05;
  let loggingTruckProb = 0.05;
  let tectonicProb = 0.05;

  if (spectralCentroidHz < 6.5 && staLtaPeak > 2.2) {
    tectonicProb = 0.84;
  } else if (staLtaPeak > 3.1 && spectralCentroidHz >= 9) {
    miningBlastProb = 0.86;
  } else if (harmonicIndex > 0.68 && staLtaPeak < 2.6) {
    excavatorProb = 0.87;
  } else if (spectralCentroidHz >= 7 && spectralCentroidHz <= 20) {
    loggingTruckProb = 0.81;
  }

  const sumP = miningBlastProb + excavatorProb + loggingTruckProb + tectonicProb;
  miningBlastProb /= sumP;
  excavatorProb /= sumP;
  loggingTruckProb /= sumP;
  tectonicProb /= sumP;

  let predictedClass: SeismicSourceType = 'ambient_wind';
  if (raw.sourceType === 'ambient_wind' && totalPower < 0.04) {
    predictedClass = 'ambient_wind';
  } else {
    const pairs: [SeismicSourceType, number][] = [
      ['illegal_mining_blast', miningBlastProb],
      ['heavy_excavator', excavatorProb],
      ['logging_convoy', loggingTruckProb],
      ['tectonic_microquake', tectonicProb],
    ];
    pairs.sort((a, b) => b[1] - a[1]);
    predictedClass = pairs[0][0];
  }

  const alertLevel: SeismicClassificationScores['alertLevel'] =
    predictedClass === 'tectonic_microquake'
      ? 'NATURAL_EVENT'
      : predictedClass === 'ambient_wind'
        ? 'AMBIENT'
        : 'ILLEGAL_EXTRACTION_ALERT';

  // TDOA triangulation estimation with slight noise perturbation
  const locJitter = noiseStd * 0.85;
  const estimatedXKm = clamp(sx + (rand() - 0.5) * locJitter, 0.5, 19.5);
  const estimatedYKm = clamp(sy + (rand() - 0.5) * locJitter, 0.5, 19.5);
  const localizationErrorKm = Math.hypot(estimatedXKm - sx, estimatedYKm - sy);

  return {
    stations: SEISMIC_STATIONS,
    timeSec,
    waveformStation1,
    filteredQuakeBand,
    freqHz,
    psdDb,
    staLtaPeak,
    spectralCentroidHz,
    harmonicIndex,
    estimatedXKm,
    estimatedYKm,
    localizationErrorKm,
    classification: {
      miningBlastProb,
      excavatorProb,
      loggingTruckProb,
      tectonicProb,
      predictedClass,
      alertLevel,
    },
  };
}

export function seismicToCsv(res: SeismicResult): string {
  const lines = ['time_s,raw_repurposed_vel,filtered_quake_band'];
  for (let i = 0; i < res.timeSec.length; i++) {
    lines.push(
      `${res.timeSec[i].toFixed(3)},${res.waveformStation1[i].toFixed(5)},${res.filteredQuakeBand[i].toFixed(5)}`
    );
  }
  return lines.join('\n');
}
