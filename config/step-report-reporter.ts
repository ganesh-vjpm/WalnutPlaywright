import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
  TestStep,
} from '@playwright/test/reporter';
import fs from 'fs';
import path from 'path';
import { STEP_SEPARATOR } from '../src/utils/ScreenshotUtils';

// Writes reports/step-report/index.html: one self-contained page with a failure summary,
// then one section per test. Each step is followed by its screenshots. Screenshots are
// written as image files next to the page. The APP_PASSWORD value is redacted everywhere.

const OUT_DIR = 'reports/step-report';
const SHOT_DIR = path.join(OUT_DIR, 'screenshots');

type Status = 'passed' | 'failed' | 'skipped';
interface Shot { caption: string; src: string }
interface StepView { title: string; status: Status; durationSec: number; error?: string; shots: Shot[]; children: StepView[] }
interface TestView {
  title: string;
  testId: string;
  module: string;
  browser: string;
  status: Status;
  started: string;
  durationSec: number;
  retries: number;
  error?: string;
  failedStep?: string;
  data: Record<string, unknown> | null;
  steps: StepView[];
  extras: Shot[];
  notes: string[];
}

const toStatus = (s: string): Status => (s === 'passed' ? 'passed' : s === 'skipped' ? 'skipped' : 'failed');
const seconds = (ms: number) => Number((ms / 1000).toFixed(2));

/** Replaces the APP_PASSWORD value so it can never reach the report, even inside an error message. */
function redact(text: string): string {
  const pw = process.env.APP_PASSWORD;
  return pw ? text.split(pw).join('********') : text;
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safe = (s: string) => esc(redact(s));

function toStepView(step: TestStep, shots: Map<string, Shot[]>): StepView {
  const children = (step.steps ?? []).filter((s) => s.category === 'test.step').map((s) => toStepView(s, shots));
  const ownError = step.error?.message;
  return {
    title: step.title,
    status: ownError || children.some((c) => c.status === 'failed') ? 'failed' : 'passed',
    durationSec: seconds(step.duration),
    error: ownError,
    shots: shots.get(step.title) ?? [],
    children,
  };
}

/** The deepest failing step, so the summary names the step that actually broke. */
function findFailedStep(steps: StepView[]): string | undefined {
  for (const s of steps) {
    const inner = findFailedStep(s.children);
    if (inner) return inner;
    if (s.status === 'failed') return s.title;
  }
  return undefined;
}

class StepReportReporter implements Reporter {
  private startedAt = Date.now();
  private baseUrl = '';
  private counter = 0;
  private tests = new Map<string, TestView>();

  onBegin(config: FullConfig, _suite: Suite): void {
    this.startedAt = Date.now();
    this.baseUrl = String((config.projects[0]?.use as { baseURL?: string } | undefined)?.baseURL ?? '');
    fs.rmSync(SHOT_DIR, { recursive: true, force: true });
    fs.mkdirSync(SHOT_DIR, { recursive: true });
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const index = ++this.counter;
    const shotsByStep = new Map<string, Shot[]>();
    const extras: Shot[] = [];
    const notes: string[] = [];
    let data: Record<string, unknown> | null = null;
    let shotNo = 0;

    for (const a of result.attachments) {
      const body = a.body ?? (a.path && fs.existsSync(a.path) ? fs.readFileSync(a.path) : undefined);
      if (a.name === 'test-data' && body) {
        try {
          data = JSON.parse(body.toString('utf8'));
        } catch {
          notes.push('test-data could not be read');
        }
        continue;
      }
      if (a.contentType.startsWith('image/') && body) {
        const ext = a.contentType.split('/')[1] ?? 'png';
        const file = `t${index}-${++shotNo}.${ext}`;
        fs.writeFileSync(path.join(SHOT_DIR, file), body);
        const src = `screenshots/${file}`;
        const sep = a.name.indexOf(STEP_SEPARATOR);
        if (sep >= 0) {
          const step = a.name.slice(0, sep);
          const caption = a.name.slice(sep + STEP_SEPARATOR.length);
          shotsByStep.set(step, [...(shotsByStep.get(step) ?? []), { caption, src }]);
        } else {
          extras.push({ caption: a.name, src });
        }
        continue;
      }
      notes.push(`${a.name} (${a.contentType})`);
    }

    const steps = result.steps.filter((s) => s.category === 'test.step').map((s) => toStepView(s, shotsByStep));
    const error = result.error?.message;

    this.tests.set(test.id, {
      title: test.title,
      testId: typeof data?.testDataId === 'string' ? data.testDataId : '-',
      module: path.basename(path.dirname(test.location.file)),
      browser: test.parent.project()?.name ?? '',
      status: toStatus(result.status),
      started: new Date(result.startTime).toLocaleString(),
      durationSec: seconds(result.duration),
      retries: result.retry,
      error,
      failedStep: error ? findFailedStep(steps) ?? 'Unknown step' : undefined,
      data,
      steps,
      extras,
      notes,
    });
  }

  onEnd(_result: FullResult): void {
    const views = [...this.tests.values()];
    const count = (s: Status) => views.filter((t) => t.status === s).length;
    const total = views.length;
    const passed = count('passed');
    const passRate = total ? ((passed / total) * 100).toFixed(1) : '0.0';
    const env = process.env.TEST_ENV ?? 'qa';
    const generated = new Date().toLocaleString();
    const totalSec = seconds(Date.now() - this.startedAt);
    const suiteName = process.env.SUITE_NAME ?? 'WalnutAI Test Suite';
    const runId = `RUN_${new Date(this.startedAt).toISOString().replace(/\D/g, '').slice(0, 14)}`;

    const failures = views.filter((t) => t.status === 'failed');
    const failureList = failures.length
      ? `<ul class="fail-list">${failures
          .map(
            (t) =>
              `<li><a href="#t${views.indexOf(t) + 1}">${safe(t.title)}</a> &mdash; failed at <b>${safe(t.failedStep ?? '')}</b>` +
              (t.error ? `<pre class="error">${safe(firstLines(t.error))}</pre>` : '') +
              `</li>`,
          )
          .join('')}</ul>`
      : '<p class="ok">No failures in this run.</p>';

    const tests = views.map((t, i) => renderTest(t, i + 1, env)).join('');

    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>WalnutAI Execution Report</title>
<style>${CSS}</style></head>
<body>
<header class="top">
  <h1>Suite Report: ${safe(suiteName)}</h1>
  <div class="meta-line">Run ID: <b>${safe(runId)}</b> &middot; Environment: <b>${safe(env)}</b> &middot; Base URL: <b>${safe(this.baseUrl)}</b> &middot; Duration: <b>${totalSec}s</b> &middot; Generated: ${safe(generated)}</div>
</header>
<section class="tiles">
  <div class="tile"><span>${total}</span>Total</div>
  <div class="tile pass"><span>${passed}</span>Passed</div>
  <div class="tile fail"><span>${count('failed')}</span>Failed</div>
  <div class="tile skip"><span>${count('skipped')}</span>Skipped</div>
  <div class="tile"><span>${passRate}%</span>Pass rate</div>
</section>
<section class="summary">
  <h2>Test case results</h2>
  <table class="data"><tr><th>Test case</th><th>Status</th><th>Duration</th></tr>
  ${views
    .map(
      (t, i) =>
        `<tr><td><a href="#t${i + 1}">${safe(t.title)}</a></td><td>${badge(t.status, true)}</td><td>${t.durationSec}s</td></tr>`,
    )
    .join('')}
  </table>
</section>
<section class="summary">
  <h2>Failure summary</h2>
  ${failureList}
</section>
<section class="tests">
  <h2>Test cases</h2>
  ${tests}
</section>
<footer>Generated ${safe(generated)} from the Playwright run. Use your browser's Print &rarr; Save as PDF to share.</footer>
</body></html>`;

    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, 'index.html'), html);
  }
}

const firstLines = (msg: string) => msg.split('\n').slice(0, 6).join('\n');

const badge = (s: Status, small = false) =>
  `<span class="badge ${s}${small ? ' sm' : ''}">${s === 'passed' ? 'PASSED' : s === 'skipped' ? 'SKIPPED' : 'FAILED'}</span>`;

function renderShots(shots: Shot[]): string {
  if (!shots.length) return '';
  return `<div class="shots">${shots
    .map(
      (s) =>
        `<figure><a href="${s.src}" target="_blank"><img src="${s.src}" alt="${safe(s.caption)}"></a>` +
        `<figcaption>${safe(s.caption)}</figcaption></figure>`,
    )
    .join('')}</div>`;
}

function renderStep(step: StepView, number: string): string {
  const nested = step.children.length
    ? `<details class="nested"><summary>${step.children.length} nested step(s)</summary>${step.children
        .map((c, i) => renderStep(c, `${number}.${i + 1}`))
        .join('')}</details>`
    : '';
  return (
    `<div class="step ${step.status}">` +
    `<div class="step-head"><span class="num">${number}</span>${badge(step.status, true)}` +
    `<span class="step-title">${safe(step.title)}</span><span class="dur">${step.durationSec}s</span></div>` +
    renderShots(step.shots) +
    (step.error ? `<pre class="error">${safe(firstLines(step.error))}</pre>` : '') +
    nested +
    `</div>`
  );
}

function renderTest(t: TestView, n: number, env: string): string {
  const meta: [string, string][] = [
    ['Test ID', t.testId],
    ['Test name', t.title],
    ['Module', t.module],
    ['Browser', t.browser],
    ['Environment', env],
    ['Started', t.started],
    ['Duration', `${t.durationSec}s`],
    ['Retries', String(t.retries)],
  ];
  const dataRows = t.data
    ? Object.entries(t.data)
        .filter(([k]) => k !== 'testDataId')
        .map(([k, v]) => `<tr><th>${safe(k)}</th><td>${safe(typeof v === 'string' ? v : JSON.stringify(v))}</td></tr>`)
        .join('')
    : '';
  const extras = t.extras.length ? renderShots(t.extras) : '';
  const notes = t.notes.length ? `<p class="muted">Other attachments: ${safe(t.notes.join(', '))}</p>` : '';

  return (
    `<article class="test ${t.status}" id="t${n}">` +
    `<header class="test-head"><h3>${n}. ${safe(t.title)}</h3>${badge(t.status)}</header>` +
    `<table class="meta">${meta.map(([k, v]) => `<tr><th>${k}</th><td>${safe(v)}</td></tr>`).join('')}</table>` +
    (dataRows ? `<h4>Test data</h4><table class="data">${dataRows}</table>` : '') +
    `<h4>Execution steps</h4>` +
    (t.steps.length ? t.steps.map((s, i) => renderStep(s, String(i + 1))).join('') : '<p class="muted">No steps recorded.</p>') +
    (t.error
      ? `<div class="failure"><h4>Failure</h4><p>Failed step: <b>${safe(t.failedStep ?? '')}</b></p><pre class="error">${safe(firstLines(t.error))}</pre></div>`
      : '') +
    (extras || notes ? `<h4>Other attachments</h4>${extras}${notes}` : '') +
    `</article>`
  );
}

const CSS = `
body{font-family:Segoe UI,Arial,sans-serif;color:#1f2937;margin:0;padding:24px 32px;background:#f8fafc;font-size:14px}
h1{margin:0 0 4px;font-size:22px} h2{font-size:17px;margin:24px 0 10px;border-bottom:2px solid #e5e7eb;padding-bottom:6px}
h3{margin:0;font-size:16px} h4{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:#6b7280;margin:18px 0 8px}
.meta-line{color:#4b5563;font-size:13px}
.tiles{display:flex;gap:12px;margin-top:16px;flex-wrap:wrap}
.tile{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:12px 18px;min-width:110px;color:#6b7280;font-size:12px}
.tile span{display:block;font-size:24px;font-weight:700;color:#111827}
.tile.pass span{color:#15803d} .tile.fail span{color:#b91c1c} .tile.skip span{color:#6b7280}
.fail-list{padding-left:18px} .fail-list li{margin-bottom:10px}
.ok{color:#15803d;font-weight:600}
.badge{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.03em;color:#fff;vertical-align:middle}
.badge.passed{background:#15803d} .badge.failed{background:#b91c1c} .badge.skipped{background:#6b7280}
.badge.sm{font-size:10px;padding:1px 7px}
.test{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:16px 20px;margin-bottom:22px}
.test.failed{border-left:5px solid #b91c1c} .test.passed{border-left:5px solid #15803d}
.test-head{display:flex;align-items:center;gap:12px;justify-content:space-between}
table{border-collapse:collapse;width:100%;font-size:13px}
table.meta th,table.data th{width:170px;text-align:left;color:#6b7280;font-weight:600;padding:5px 8px;border-bottom:1px solid #f1f5f9;vertical-align:top}
table.meta td,table.data td{padding:5px 8px;border-bottom:1px solid #f1f5f9;font-family:Consolas,monospace;word-break:break-all}
.step{border:1px solid #e5e7eb;border-radius:8px;padding:10px 12px;margin-bottom:10px;break-inside:avoid}
.step.failed{border-color:#fca5a5;background:#fef2f2}
.step-head{display:flex;align-items:center;gap:10px}
.num{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#e5e7eb;font-weight:700;font-size:12px}
.step-title{font-weight:600;flex:1} .dur{color:#6b7280;font-size:12px}
.shots{display:flex;flex-wrap:wrap;gap:12px;margin-top:10px}
.shots figure{margin:0;width:320px} .shots img{width:100%;border:1px solid #d1d5db;border-radius:6px;display:block}
.shots figcaption{font-size:12px;color:#4b5563;margin-top:4px}
details.nested{margin-top:10px;padding-left:12px;border-left:3px solid #e5e7eb}
details.nested summary{cursor:pointer;color:#4b5563;font-size:13px;margin-bottom:8px}
pre.error{background:#fff1f2;color:#9f1239;border:1px solid #fecdd3;border-radius:6px;padding:8px 10px;white-space:pre-wrap;font-size:12px;margin:8px 0 0}
.failure{margin-top:14px} .muted{color:#6b7280;font-size:13px}
footer{margin-top:28px;color:#6b7280;font-size:12px}
@media print{body{background:#fff;padding:0} .test{break-before:page;box-shadow:none} .tests h2{break-before:auto} a{color:inherit;text-decoration:none}}
`;

export default StepReportReporter;
