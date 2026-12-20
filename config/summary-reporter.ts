import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';
import fs from 'fs';
import path from 'path';

// Writes reports/execution-summary/execution-summary.json and .csv (CSV opens in Excel).
// Keeps only the final attempt for each test, so retries are not double-counted.

const OUT_DIR = 'reports/execution-summary';

interface Row {
  title: string;
  module: string;
  project: string;
  status: string;
  durationSec: number;
  retries: number;
  error: string;
}

const csvCell = (value: string | number): string => `"${String(value).replace(/"/g, '""')}"`;

class ExecutionSummaryReporter implements Reporter {
  private startedAt = Date.now();
  private results = new Map<string, Row>();

  onBegin(_config: FullConfig, _suite: Suite): void {
    this.startedAt = Date.now();
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const module = path.basename(path.dirname(test.location.file));
    this.results.set(test.id, {
      title: test.title,
      module,
      project: test.parent.project()?.name ?? '',
      status: result.status,
      durationSec: Number((result.duration / 1000).toFixed(2)),
      retries: result.retry,
      error: result.error?.message?.split('\n')[0] ?? '',
    });
  }

  onEnd(_result: FullResult): void {
    const rows = [...this.results.values()];
    const count = (status: string) => rows.filter((r) => r.status === status).length;
    const total = rows.length;
    const passed = count('passed');

    const modules: Record<string, { total: number; passed: number; failed: number; skipped: number }> = {};
    for (const r of rows) {
      const m = (modules[r.module] ??= { total: 0, passed: 0, failed: 0, skipped: 0 });
      m.total++;
      if (r.status === 'passed') m.passed++;
      else if (r.status === 'skipped') m.skipped++;
      else m.failed++;
    }

    const summary = {
      build: process.env.BUILD_BUILDNUMBER ?? 'local',
      environment: process.env.TEST_ENV ?? 'qa',
      startedAt: new Date(this.startedAt).toISOString(),
      endedAt: new Date().toISOString(),
      durationSec: Number(((Date.now() - this.startedAt) / 1000).toFixed(1)),
      total,
      passed,
      failed: count('failed') + count('timedOut') + count('interrupted'),
      skipped: count('skipped'),
      passRatePercent: total ? Number(((passed / total) * 100).toFixed(1)) : 0,
      modules,
      tests: rows,
    };

    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, 'execution-summary.json'), JSON.stringify(summary, null, 2));

    const header = ['Test Title', 'Module', 'Project', 'Status', 'Duration (s)', 'Retries', 'Error'];
    const lines = rows.map((r) =>
      [r.title, r.module, r.project, r.status, r.durationSec, r.retries, r.error].map(csvCell).join(','),
    );
    // BOM so Excel reads UTF-8 correctly.
    fs.writeFileSync(
      path.join(OUT_DIR, 'execution-summary.csv'),
      '﻿' + [header.map(csvCell).join(','), ...lines].join('\n'),
    );
  }
}

export default ExecutionSummaryReporter;
