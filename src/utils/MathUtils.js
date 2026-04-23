export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const randomRange = (min, max) => Math.random() * (max - min) + min;
export const randomInt = (min, max) => Math.floor(randomRange(min, max + 1));
export const randomChoice = (arr) => arr[Math.floor(Math.random() * arr.length)];
