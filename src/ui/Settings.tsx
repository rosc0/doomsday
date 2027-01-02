import { useEffect, useRef, useState } from 'react';
import { acts, applySettings, currentSettings, defaultAt } from '../rules/data.ts';
import { clean, groups, type Setting } from '../rules/settings.ts';
import { CHECKS, playOut, summarise, type Result, type Summary } from '../rules/simulate.ts';
import type { Overrides } from '../rules/types.ts';

const KEY = 'doomsday-settings';
export function savedSettings(): Overrides {
  try { return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return {}; }
}
function save(settings: Overrides) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* they still apply until the page closes */ }
}

const GAMES = 100;
type Test = { settings: Overrides; summary: Summary };

/** Plays bot games a few at a time, so the page stays responsive. The game on screen gets its own settings back each time. */
async function test(settings: Overrides, progress: (done: number) => void, stopped: () => boolean): Promise<Summary | null> {
  const results: Result[] = [];
  while (results.length < GAMES) {
    await new Promise((done) => setTimeout(done));
    if (stopped()) return null;
    const playing = currentSettings();
    applySettings(settings);
    try {
      const until = performance.now() + 40;
      while (results.length < GAMES && performance.now() < until) results.push(playOut(results.length));
    } finally { applySettings(playing); }
    progress(results.length);
  }
  return summarise(results);
}

function Row({ setting, value, set }: { setting: Setting; value: number | boolean; set: (v: number | boolean) => void }) {
  const { path, label, min = 0, max = 0, step = 1, scale = 1 } = setting;
  const usual = defaultAt(path) as number | boolean;
  const changed = value !== usual;
  const shown = (v: number | boolean) => (typeof v === 'boolean' ? (v ? 'on' : 'off') : String(+(v * scale).toFixed(2)));
  return (
    <div className={changed ? 'row changed' : 'row'}>
      <span>{label}{changed && <small>Normally {shown(usual)}</small>}</span>
      {typeof value === 'boolean' ? (
        <button role="switch" aria-checked={value} aria-label={label} className="switch" onClick={() => set(!value)}>{value ? 'On' : 'Off'}</button>
      ) : (
        <div className="stepper">
          <button aria-label={`Less: ${label}`} disabled={value <= min} onClick={() => set(Math.max(min, value - step))}>−</button>
          <output>{shown(value)}</output>
          <button aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(Math.min(max, value + step))}>+</button>
        </div>
      )}
    </div>
  );
}

const pc = (n: number | null) => (n === null ? 'none' : `${n}%`);
/** What is measured, and how to read it from a summary. */
const measures: [string, (s: Summary) => string][] = [
  ['Half of games end by', (s) => `round ${s.rounds.middle}`],
  ['Shortest and longest', (s) => `${s.rounds.low} to ${s.rounds.high}`],
  ['First family gone by', (s) => (Number.isFinite(s.firstGone) ? `round ${s.firstGone}` : 'never')],
  ['Draws', (s) => pc(s.draws)],
  ['Injuries healed', (s) => pc(s.healed)],
  ...CHECKS.map((round, i): [string, (s: Summary) => string] => [`Alive in round ${round}`, (s) => pc(Math.round(s.alive[i] * 100))]),
  ...acts.map((act, i): [string, (s: Summary) => string] => [`Ready: ${act.name.toLowerCase()}`, (s) => pc(s.ready[i])]),
];

function Results({ now, before }: { now: Test; before: Test | null }) {
  return (
    <section className="tested">
      {now.summary.unfinished > 0 && <p className="note">{now.summary.unfinished} of {now.summary.games} games were still going after 150 rounds. Make the last stage harder.</p>}
      <table>
        <thead><tr><th>{now.summary.games} bot games</th>{before && <th>Before</th>}<th>Now</th></tr></thead>
        <tbody>
          {measures.map(([label, read]) => {
            const [a, b] = [before && read(before.summary), read(now.summary)];
            return <tr key={label}><th>{label}</th>{before && <td>{a}</td>}<td className={before && a !== b ? 'moved' : ''}>{b}</td></tr>;
          })}
        </tbody>
      </table>
      <p>“Ready” is how often a family could cover everything a disaster asked for.</p>
    </section>
  );
}

export function Settings({ close, play }: { close: () => void; play: () => void }) {
  const [settings, setSettings] = useState(savedSettings);
  const [tests, setTests] = useState<Test[]>([]);
  const [done, setDone] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [pasted, setPasted] = useState('');
  const run = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => () => { run.current = -1; }, []);

  const change = (next: Overrides) => { const ok = clean(next); setSettings(ok); save(ok); setMessage(''); };
  const count = Object.keys(settings).length;
  const start = async () => {
    const id = ++run.current;
    setDone(0);
    top.current?.scrollTo({ top: 0 });
    const summary = await test(settings, setDone, () => run.current !== id);
    if (run.current !== id) return;
    setDone(null);
    if (summary) setTests((old) => [{ settings, summary }, ...old].slice(0, 2));
  };
  const stop = () => { run.current++; setDone(null); };
  const copy = async () => {
    const text = JSON.stringify(settings);
    try { await navigator.clipboard.writeText(text); setMessage('Copied. Paste it anywhere to keep or share it.'); } catch { setPasted(text); setMessage('Couldn’t copy. Your settings are in the box below instead.'); }
  };
  const load = () => {
    try { change(JSON.parse(pasted)); setMessage('Loaded.'); setPasted(''); } catch { setMessage('That isn’t a settings text. Copy it again and paste all of it.'); }
  };

  return (
    <div className="settings" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="bar"><h2>Settings</h2><button onClick={close}>Back to game</button></div>
      <div className="body" ref={top}>
        <div>
          <p>{count ? `${count} changed from normal.` : 'Everything is at its normal setting.'} Changes apply to your next game.</p>
          {done !== null && <div className="progress"><label>Playing game {done} of {GAMES}<progress value={done} max={GAMES} /></label><button onClick={stop}>Stop</button></div>}
          {tests[0] && <Results now={tests[0]} before={tests[1] ?? null} />}
          {groups.map((g, i) => {
            const changed = g.settings.filter((x) => x.path in settings).length;
            return (
              <details key={g.title} open={i === 0 || undefined}>
                <summary>{g.title}{changed > 0 && <span>{changed} changed</span>}</summary>
                {g.note && <p>{g.note}</p>}
                {g.settings.map((x) => (
                  <Row key={x.path} setting={x} value={settings[x.path] ?? (defaultAt(x.path) as number | boolean)} set={(v) => change({ ...settings, [x.path]: v })} />
                ))}
              </details>
            );
          })}
          <details>
            <summary>Copy or load settings</summary>
            <p>Copying gives you a short text with only what you changed.</p>
            <button onClick={copy} disabled={!count}>Copy my settings</button>
            <label>Settings text<textarea id="settings-text" rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} /></label>
            <button onClick={load} disabled={!pasted.trim()}>Load</button>
          </details>
          <p aria-live="polite">{message}</p>
          <button className="reset" disabled={!count} onClick={() => change({})}>Put everything back to normal</button>
        </div>
      </div>
      <div className="bar">
        <button onClick={start} disabled={done !== null}>Test {GAMES} games</button>
        <button className="go" onClick={play}>Start new game</button>
      </div>
    </div>
  );
}
