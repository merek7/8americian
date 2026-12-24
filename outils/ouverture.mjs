// Saccades à l'ouverture : INTEL=1 LENT=1 node outils/ouverture.mjs  → trous entre images et tâches longues des 8 premières secondes
import puppeteer from 'puppeteer-core';
setTimeout(() => { console.log('trop long'); process.exit(1); }, 40000);
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-shader-disk-cache', ...(process.env.INTEL ? ['--force_low_power_gpu'] : [])] });
const p = await nav.newPage(); await p.setViewport({ width: 2560, height: 1300 });
const c = await p.createCDPSession(); if (process.env.LENT) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.env.LENT });
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 });
await p.evaluateOnNewDocument(() => { window.__o = { trous: [], longues: [], etapes: {} }; new PerformanceObserver((l) => l.getEntries().forEach((e) => __o.longues.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] });
  let a = 0, g, px = new Uint8Array(4); const b = () => { const e = window.__site?.etat(); if (e?.pret && !__o.etapes.pret) __o.etapes.pret = Math.round(performance.now()); if (e?.routePrete && !__o.etapes.route) __o.etapes.route = Math.round(performance.now()); if (e?.pret) { g ??= document.querySelector('#scene').getContext('webgl2'); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } const t = performance.now(); if (a && t - a > 45) __o.trous.push([Math.round(a), Math.round(t - a)]); a = t; requestAnimationFrame(b); }; requestAnimationFrame(b); });
await c.send('Profiler.start'); await p.goto(process.env.URL ?? 'http://localhost:9024/'); await new Promise((r) => setTimeout(r, 7000));
const { profile } = await c.send('Profiler.stop'); console.log(JSON.stringify(await p.evaluate(() => ({ ...__o, points: __site.etat().points }))));
const propre = {}, id = new Map(profile.nodes.map((n) => [n.id, n])); profile.samples.forEach((s, i) => { const n = id.get(s), k = `${n.callFrame.functionName || '?'}:${n.callFrame.lineNumber}:${n.callFrame.columnNumber}`; propre[k] = (propre[k] ?? 0) + profile.timeDeltas[i] / 1000; });
console.log(Object.entries(propre).filter(([k]) => !/idle|program/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => `${Math.round(v)} ms ${k}`).join('\n'));
await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 2500))]); process.exit(0);
