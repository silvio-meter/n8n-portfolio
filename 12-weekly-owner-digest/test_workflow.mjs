#!/usr/bin/env node
/**
 * Automated verification suite for 12-weekly-owner-digest
 * - Validates workflow.json structure, connections, unique IDs/names, canvas layout (no overlapping sticky notes/nodes),
 *   zero hardcoded secrets/OIB, and zero em/en dashes across workflow.json, README.md, and sample CSVs
 * - Extracts and executes the EXACT JS code from workflow.json Code nodes across 5+ real scenarios
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workflowPath = path.join(__dirname, 'workflow.json');
const readmePath = path.join(__dirname, 'README.md');
const sampleDir = path.join(__dirname, 'sample-data');

function parseCsv(csvText) {
  const lines = csvText.trim().split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).filter(Boolean).map((line) => {
    const values = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    values.push(current.trim());
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    return row;
  });
}

function runN8nCodeNode(jsCode, inputItems, nodeOutputs = {}) {
  const $input = {
    all: () => inputItems.map((json) => ({ json })),
    first: () => (inputItems.length ? { json: inputItems[0] } : undefined),
  };
  const $ = (nodeName) => ({
    first: () => {
      const items = nodeOutputs[nodeName] || [];
      if (!items.length) throw new Error('Mock node output missing for: ' + nodeName);
      return { json: items[0] };
    },
    all: () => (nodeOutputs[nodeName] || []).map((json) => ({ json })),
  });
  const fn = new Function('$input', '$', jsCode);
  return fn($input, $);
}

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log('PASS:', name);
    passed++;
  } catch (err) {
    console.error('FAIL:', name);
    console.error('  ->', err.message);
    failed++;
  }
}

const workflowRaw = fs.readFileSync(workflowPath, 'utf8');
const readmeRaw = fs.readFileSync(readmePath, 'utf8');
const workflow = JSON.parse(workflowRaw);

const racuniCsv = parseCsv(fs.readFileSync(path.join(sampleDir, 'racuni_sample.csv'), 'utf8'));
const upitiCsv = parseCsv(fs.readFileSync(path.join(sampleDir, 'upiti_ponude_sample.csv'), 'utf8'));
const operativaCsv = parseCsv(fs.readFileSync(path.join(sampleDir, 'operativa_recenzije_sample.csv'), 'utf8'));
const arhivaHeader = fs.readFileSync(path.join(sampleDir, 'arhiva_izvjestaja_template.csv'), 'utf8').trim().split(',');

// Extract default config from Postavke node
const configNode = workflow.nodes.find((n) => n.name === 'Postavke');
const defaultConfig = {};
for (const a of configNode.parameters.assignments.assignments) {
  defaultConfig[a.name] = a.value;
}

const getCode = (nodeName) => {
  const node = workflow.nodes.find((n) => n.name === nodeName);
  assert.ok(node, 'Missing node: ' + nodeName);
  return node.parameters.jsCode;
};

// 1. Structural & Hygiene Tests
test('1. workflow.json structure, unique IDs/names, valid connections', () => {
  assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length >= 20, 'Expected at least 20 nodes');
  assert.equal(workflow.active, false, 'Template must be inactive by default');
  assert.equal(workflow.settings.timezone, 'Europe/Zagreb', 'Timezone must be Europe/Zagreb');

  const ids = new Set();
  const names = new Set();
  for (const n of workflow.nodes) {
    assert.ok(n.id && !ids.has(n.id), 'Duplicate or missing id: ' + n.id);
    assert.ok(n.name && !names.has(n.name), 'Duplicate or missing name: ' + n.name);
    ids.add(n.id);
    names.add(n.name);
  }

  // Validate all connection targets exist
  for (const [src, conn] of Object.entries(workflow.connections)) {
    assert.ok(names.has(src), 'Connection source missing: ' + src);
    for (const branch of conn.main || []) {
      for (const edge of branch) {
        assert.ok(names.has(edge.node), 'Connection target missing: ' + edge.node);
      }
    }
  }
});

test('2. Canvas layout hygiene: 5 non-overlapping sticky notes and no overlapping functional nodes', () => {
  const notes = workflow.nodes.filter((n) => n.type === 'n8n-nodes-base.stickyNote');
  assert.equal(notes.length, 5, 'Expected exactly 5 sticky notes');

  for (let i = 0; i < notes.length; i++) {
    for (let j = i + 1; j < notes.length; j++) {
      const a = notes[i];
      const b = notes[j];
      const aRight = a.position[0] + a.parameters.width;
      const aBottom = a.position[1] + a.parameters.height;
      const bRight = b.position[0] + b.parameters.width;
      const bBottom = b.position[1] + b.parameters.height;
      const overlap = !(aRight <= b.position[0] || bRight <= a.position[0] || aBottom <= b.position[1] || bBottom <= a.position[1]);
      assert.equal(overlap, false, 'Sticky notes overlap: ' + a.name + ' and ' + b.name);
    }
  }

  const funcNodes = workflow.nodes.filter((n) => n.type !== 'n8n-nodes-base.stickyNote');
  for (let i = 0; i < funcNodes.length; i++) {
    for (let j = i + 1; j < funcNodes.length; j++) {
      const dx = Math.abs(funcNodes[i].position[0] - funcNodes[j].position[0]);
      const dy = Math.abs(funcNodes[i].position[1] - funcNodes[j].position[1]);
      assert.ok(dx >= 140 || dy >= 120, 'Nodes too close/overlapping: ' + funcNodes[i].name + ' and ' + funcNodes[j].name);
    }
  }
});

test('3. Typography & security hygiene: zero em/en dashes, zero hardcoded secrets, zero OIB', () => {
  const filesToCheck = [
    ['workflow.json', workflowRaw],
    ['README.md', readmeRaw],
    ['racuni_sample.csv', fs.readFileSync(path.join(sampleDir, 'racuni_sample.csv'), 'utf8')],
    ['upiti_ponude_sample.csv', fs.readFileSync(path.join(sampleDir, 'upiti_ponude_sample.csv'), 'utf8')],
    ['operativa_recenzije_sample.csv', fs.readFileSync(path.join(sampleDir, 'operativa_recenzije_sample.csv'), 'utf8')],
    ['arhiva_izvjestaja_template.csv', fs.readFileSync(path.join(sampleDir, 'arhiva_izvjestaja_template.csv'), 'utf8')],
  ];
  for (const [label, text] of filesToCheck) {
    assert.equal(text.includes('\u2014'), false, 'Em dash found in ' + label);
    assert.equal(text.includes('\u2013'), false, 'En dash found in ' + label);
    assert.equal(/\bOIB\b/i.test(text), false, 'OIB reference found in ' + label);
    assert.equal(/sk-[a-zA-Z0-9]{20,}|xoxb-[a-zA-Z0-9-]+|AIza[0-9A-Za-z-_]{35}/.test(text), false, 'Possible secret found in ' + label);
  }
});

// Helper to run KPI engine + Formatter together
function executePipeline(cfgOverrides, { racuni, upiti, operativa, isDemo = false }) {
  const cfg = {
    ...defaultConfig,
    reference_date: '2026-12-21',
    ...cfgOverrides,
  };
  const kpiCode = getCode('Izracun 6 KPI-jeva i crvenih zastavica');
  const fmtCode = getCode('Formatiraj HTML e-mail i Slack/WhatsApp sazetak');

  const inputItems = isDemo
    ? [{ mode: 'demo', racuni, upiti, operativa }]
    : [...racuni, ...upiti, ...operativa];

  const kpiOut = runN8nCodeNode(kpiCode, inputItems, {
    Postavke: [cfg],
    'Procitaj: Racuni': racuni,
    'Procitaj: Upiti_Ponude': upiti,
    'Procitaj: Operativa_Recenzije': operativa,
  });
  assert.equal(kpiOut.length, 1);

  const fmtOut = runN8nCodeNode(fmtCode, [kpiOut[0].json], {
    Postavke: [cfg],
  });
  assert.equal(fmtOut.length, 1);
  return fmtOut[0].json;
}

// 2. Scenario Tests
test('4. Scenario 1: Normal active Croatian week (hr, EUR) with real WoW math + red flags', () => {
  const res = executePipeline({ language: 'hr', currency: 'EUR' }, {
    racuni: racuniCsv,
    upiti: upitiCsv,
    operativa: operativaCsv,
  });

  // Revenue: prev = 1150+680+1420+750+850 = 4850; curr = 1380+960+1120+840+1290+650 = 6240
  assert.equal(res.kpis.revenue.previous, 4850);
  assert.equal(res.kpis.revenue.current, 6240);
  assert.equal(res.kpis.revenue.wow.pct, 28.7);
  assert.equal(res.kpis.revenue.wow.direction, 'up');

  // Leads: prev = 10, curr = 14 (+40%), won = 5, conversion = 35.7%, stalled >48h = 2 (UP-217, UP-219)
  assert.equal(res.kpis.leads.previous, 10);
  assert.equal(res.kpis.leads.current, 14);
  assert.equal(res.kpis.leads.wow.pct, 40);
  assert.equal(res.kpis.deals.won_current, 5);
  assert.equal(res.kpis.deals.conversion_rate_pct, 35.7);
  assert.equal(res.kpis.leads.stalled_count, 2);

  // Overdue invoices: 3 totaling 2180 EUR
  assert.equal(res.kpis.receivables.overdue_count, 3);
  assert.equal(res.kpis.receivables.overdue_amount, 2180);

  // Operations & Reviews: 10 completed jobs (+25% vs 8), 1 overdue task, 3 new reviews avg 4.67
  assert.equal(res.kpis.operations.completed_current, 10);
  assert.equal(res.kpis.operations.completed_previous, 8);
  assert.equal(res.kpis.operations.overdue_tasks_count, 1);
  assert.equal(res.kpis.reviews.new_count, 3);
  assert.equal(res.kpis.reviews.avg_rating, 4.67);

  // Red flags: OVERDUE_INVOICES, STALLED_LEADS, OVERDUE_TASKS
  const codes = res.red_flags.map((f) => f.code);
  assert.ok(codes.includes('OVERDUE_INVOICES'), 'Expected OVERDUE_INVOICES red flag');
  assert.ok(codes.includes('STALLED_LEADS'), 'Expected STALLED_LEADS red flag');
  assert.ok(codes.includes('OVERDUE_TASKS'), 'Expected OVERDUE_TASKS red flag');
  assert.equal(res.top_actions.length, 3);

  // Formatting checks
  assert.ok(res.delivery.email_html.includes('Tjedni izvjestaj za vlasnika'));
  assert.ok(res.delivery.email_html.includes('EUR'));
  assert.ok(res.delivery.compact_message.length > 100 && res.delivery.compact_message.length <= 1000);
  assert.equal(res.delivery.email_html.includes('NaN'), false);

  // Archive headers exact match
  assert.deepEqual(Object.keys(res.archive_row), arhivaHeader);
});

test('5. Scenario 2: English Upwork mode (en, USD) with clean English formatting & $ currency', () => {
  const res = executePipeline({
    company_name: 'Northstar Studio LLC',
    language: 'en',
    currency: 'USD',
    enable_slack: true,
  }, {
    racuni: racuniCsv,
    upiti: upitiCsv,
    operativa: operativaCsv,
  });

  assert.equal(res.meta.language, 'en');
  assert.equal(res.meta.currency, 'USD');
  assert.ok(res.delivery.subject.includes('Weekly KPI Digest'));
  assert.ok(res.delivery.email_html.includes('Weekly Executive KPI Digest'));
  assert.ok(res.delivery.email_html.includes('$6,240'));
  assert.ok(res.delivery.email_html.includes('Attention Needed'));
  assert.ok(res.delivery.email_html.includes('Top 3 Priorities for Monday Morning'));
  assert.ok(res.delivery.compact_message.includes('Revenue: $6,240'));
  assert.ok(res.delivery.compact_message.length <= 1000);
});

test('6. Scenario 3: Previous week = 0 (division-by-zero safety check -> no NaN or Infinity)', () => {
  const onlyCurrRacuni = racuniCsv.filter((r) => r.datum_uplate >= '2026-12-14');
  const onlyCurrUpiti = upitiCsv.filter((u) => u.datum_upita >= '2026-12-14');
  const onlyCurrOps = operativaCsv.filter((o) => o.datum >= '2026-12-14');

  const res = executePipeline({ language: 'hr', currency: 'EUR' }, {
    racuni: onlyCurrRacuni,
    upiti: onlyCurrUpiti,
    operativa: onlyCurrOps,
  });

  assert.equal(res.kpis.revenue.previous, 0);
  assert.equal(res.kpis.revenue.current, 6240);
  assert.equal(res.kpis.revenue.wow.pct, null);
  assert.ok(res.kpis.revenue.wow.label.includes('novi rast'));

  const serialized = JSON.stringify(res);
  assert.equal(serialized.includes('NaN'), false, 'Output must not contain NaN');
  assert.equal(serialized.includes('Infinity'), false, 'Output must not contain Infinity');
});

test('7. Scenario 4: Completely quiet/holiday week (all 0s -> clean quiet-week summary, no crash)', () => {
  const res = executePipeline({ language: 'hr', currency: 'EUR' }, {
    racuni: [],
    upiti: [],
    operativa: [],
  });

  assert.equal(res.meta.is_quiet_week, true);
  assert.equal(res.kpis.revenue.current, 0);
  assert.equal(res.kpis.leads.current, 0);
  assert.equal(res.red_flags.length, 0);
  assert.ok(res.delivery.subject.includes('Mirni tjedan'));
  assert.ok(res.delivery.email_html.includes('Mirni tjedan bez novih unosa.'));
  assert.ok(res.delivery.compact_message.includes('Mirni tjedan'));
  assert.equal(JSON.stringify(res).includes('NaN'), false);
});

test('8. Scenario 5: Error Trigger formatting with Europe/Zagreb timestamp', () => {
  const errCode = getCode('Formatiraj alarm greske');
  const out = runN8nCodeNode(errCode, [{
    workflow: { name: workflow.name },
    execution: {
      id: 'exec-9981',
      lastNodeExecuted: 'Procitaj: Racuni',
      error: { message: 'Google Sheets API 429 Too Many Requests' },
    },
  }], {
    Postavke: [defaultConfig],
  });

  assert.equal(out.length, 1);
  const res = out[0].json;
  assert.equal(res.admin_email, 'admin@primjer.hr');
  assert.ok(res.timestamp_zagreb.includes('(Europe/Zagreb)'));
  assert.ok(res.subject.includes('[ALARM]'));
  assert.ok(res.message.includes('Procitaj: Racuni'));
  assert.ok(res.message.includes('429 Too Many Requests'));
});

test('9. Built-in 1-click Demo Dataset node runs cleanly end-to-end', () => {
  const demoCode = getCode('Ucitaj demo podatke');
  const demoOut = runN8nCodeNode(demoCode, [{}], {});
  assert.equal(demoOut.length, 1);
  assert.equal(demoOut[0].json.mode, 'demo');

  const res = executePipeline({ use_demo_data: true }, {
    racuni: demoOut[0].json.racuni,
    upiti: demoOut[0].json.upiti,
    operativa: demoOut[0].json.operativa,
    isDemo: true,
  });
  assert.equal(res.meta.is_demo, true);
  assert.equal(res.kpis.revenue.current, 6240);
  assert.equal(res.red_flags.length, 3);
});

console.log('\nSummary: ' + passed + ' passed, ' + failed + ' failed.');
if (failed > 0) process.exit(1);
