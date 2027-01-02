export const QUALITY_PROFILES = Object.freeze({
  low: Object.freeze({ pixelCap: 1.25, antialias: false, shadowSize: 0, cloudLayers: 2, burstCapacity: 32 }),
  standard: Object.freeze({ pixelCap: 2, antialias: true, shadowSize: 1024, cloudLayers: 3, burstCapacity: 64 }),
});

export function chooseQuality(touchPoints, coarsePointer, requested) {
  if (requested === 'low' || requested === 'standard') return QUALITY_PROFILES[requested];
  return touchPoints > 0 || coarsePointer ? QUALITY_PROFILES.low : QUALITY_PROFILES.standard;
}

export const LIGHTING = Object.freeze({
  dusk: Object.freeze({
    horizon: 0xffba8f, zenith: 0x59799f, sun: 0xffd1a0, sunPower: 2.6,
    skyFill: 0xbdceff, groundFill: 0x49536c, fillPower: 1.65,
  }),
  quay: Object.freeze({
    horizon: 0xc4c3a9, zenith: 0x567d8d, sun: 0xffdfb1, sunPower: 2.15,
    skyFill: 0xc7e2e4, groundFill: 0x596c73, fillPower: 1.5,
  }),
  memory: Object.freeze({
    horizon: 0xbcbbe6, zenith: 0x40497e, sun: 0xc9dcff, sunPower: 1.9,
    skyFill: 0xd5c5ff, groundFill: 0x474565, fillPower: 1.75,
  }),
  combat: Object.freeze({
    horizon: 0xeaceac, zenith: 0x719ab5, sun: 0xffe1b8, sunPower: 3.1,
    skyFill: 0xdaecff, groundFill: 0x535a66, fillPower: 2.1,
  }),
});
