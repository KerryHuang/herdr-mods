const num = v => Number.isFinite(v) ? v : null;

export function parseSystem(result) {
  const none = { cpu: null, mem: null, disk: null, battery: null, gpu: null };
  if (result?.code !== 0) return none;
  const line = result.stdout.split(/\r?\n/).map(l => l.replace(/^﻿/, "").trim()).findLast(l => l.startsWith("{"));
  try {
    const data = JSON.parse(line);
    return { cpu: num(data.cpu), mem: num(data.mem), disk: num(data.disk), battery: data.battery === false ? false : num(data.battery), gpu: num(data.gpu) };
  } catch {
    return none;
  }
}

export function parseGpu(result) {
  if (result?.code !== 0) return null;
  const first = result.stdout.split(/\r?\n/)[0].trim();
  return /^\d+$/.test(first) ? Number(first) : null;
}

export const SIZE = { pad: 6, header: 22, row: 20, divider: 1 };

export function panelHeight(collapsed, narrow) {
  if (narrow) return 1;
  const quota = SIZE.header + (collapsed.quota ? 0 : 3 * SIZE.row);
  const system = SIZE.header + (collapsed.system ? 0 : SIZE.row);
  return SIZE.pad * 2 + quota + SIZE.divider + system;
}
