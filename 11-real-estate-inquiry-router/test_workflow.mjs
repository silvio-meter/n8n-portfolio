#!/usr/bin/env node
/**
 * Automated verification suite for 11-real-estate-inquiry-router
 * - Validates workflow.json structure, connections, coordinates, secrets, and typography rules
 * - Extracts and executes the EXACT JS code from workflow.json Code nodes against all 5 sample inquiries
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workflowPath = path.join(__dirname, 'workflow.json');
const inventoryPath = path.join(__dirname, 'sample-data', 'ponuda_nekretnina.csv');
const inquiriesPath = path.join(__dirname, 'sample-data', 'sample_inquiries.json');
const readmePath = path.join(__dirname, 'README.md');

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
const workflow = JSON.parse(workflowRaw);
const inventory = parseCsv(fs.readFileSync(inventoryPath, 'utf8'));
const sampleInquiries = JSON.parse(fs.readFileSync(inquiriesPath, 'utf8'));

// Extract default config from Postavke node
const configNode = workflow.nodes.find((n) => n.name === 'Postavke');
const config = {};
for (const a of configNode.parameters.assignments.assignments) {
  config[a.name] = a.value;
}

const getCode = (nodeName) => {
  const node = workflow.nodes.find((n) => n.name === nodeName);
  assert.ok(node, 'Missing node: ' + nodeName);
  assert.ok(node.parameters?.jsCode, 'Missing jsCode in node: ' + nodeName);
  return node.parameters.jsCode;
};

// ============================================================
// 1. STRUCTURAL, HYGIENE & LAYOUT CHECKS
// ============================================================
test('Workflow JSON structure, unique IDs/names, and valid connections', () => {
  assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length >= 20);
  const ids = new Set();
  const names = new Set();
  for (const n of workflow.nodes) {
    assert.ok(n.id && !ids.has(n.id), 'Duplicate or empty node id: ' + n.id);
    assert.ok(n.name && !names.has(n.name), 'Duplicate or empty node name: ' + n.name);
    ids.add(n.id);
    names.add(n.name);
  }
  for (const [src, conns] of Object.entries(workflow.connections || {})) {
    assert.ok(names.has(src), 'Connection source does not exist: ' + src);
    for (const branch of conns.main || []) {
      for (const edge of branch || []) {
        assert.ok(names.has(edge.node), 'Connection target does not exist: ' + edge.node);
      }
    }
  }
});

test('Zero hardcoded secrets, personal emails, OIB, or em/en dashes', () => {
  assert.ok(!workflowRaw.includes('\u2014'), 'Found em dash in workflow.json');
  assert.ok(!workflowRaw.includes('\u2013'), 'Found en dash in workflow.json');
  assert.ok(!/meter257@gmail\.com/i.test(workflowRaw), 'Found personal email in workflow.json');
  assert.ok(!/(sk-|ghp_|xoxb-|AIza)[A-Za-z0-9_-]{10,}/.test(workflowRaw), 'Found hardcoded API key');
  if (fs.existsSync(readmePath)) {
    const readmeRaw = fs.readFileSync(readmePath, 'utf8');
    assert.ok(!readmeRaw.includes('\u2014'), 'Found em dash in README.md');
    assert.ok(!readmeRaw.includes('\u2013'), 'Found en dash in README.md');
    assert.ok(!/\b\d{11}\b/.test(readmeRaw), 'Found potential 11-digit OIB in README.md');
  }
});

test('Canvas layout: sticky notes do not overlap each other and action nodes are well-spaced', () => {
  const stickies = workflow.nodes.filter((n) => n.type === 'n8n-nodes-base.stickyNote');
  assert.equal(stickies.length, 5, 'Expected 5 color-coded sticky notes');
  for (let i = 0; i < stickies.length; i++) {
    for (let j = i + 1; j < stickies.length; j++) {
      const a = stickies[i];
      const b = stickies[j];
      const ax1 = a.position[0], ay1 = a.position[1];
      const ax2 = ax1 + a.parameters.width, ay2 = ay1 + a.parameters.height;
      const bx1 = b.position[0], by1 = b.position[1];
      const bx2 = bx1 + b.parameters.width, by2 = by1 + b.parameters.height;
      const overlap = ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
      assert.ok(!overlap, 'Sticky notes overlap: ' + a.name + ' and ' + b.name);
    }
  }
  const regular = workflow.nodes.filter((n) => n.type !== 'n8n-nodes-base.stickyNote');
  for (let i = 0; i < regular.length; i++) {
    for (let j = i + 1; j < regular.length; j++) {
      const dx = Math.abs(regular[i].position[0] - regular[j].position[0]);
      const dy = Math.abs(regular[i].position[1] - regular[j].position[1]);
      assert.ok(!(dx < 100 && dy < 100), 'Nodes too close: ' + regular[i].name + ' & ' + regular[j].name);
    }
  }
});

// ============================================================
// 2. END-TO-END EXECUTION OF ALL 5 SAMPLE INQUIRIES
// ============================================================
const upitiLog = []; // Simulates Google Sheet "Upiti" tab across test runs

function simulatePipeline(inquiryObj) {
  const parseOut = runN8nCodeNode(getCode('Parse Portal & Web Inquiry'), [inquiryObj.payload], { Postavke: [config] })[0].json;
  if (parseOut.is_ignored) {
    return { outcome: 'IGNORED_SPAM', parseOut };
  }

  const dedupOut = runN8nCodeNode(getCode('Provjeri duplikat'), upitiLog, {
    'Parse Portal & Web Inquiry': [parseOut],
    Postavke: [config],
  })[0].json;

  if (dedupOut.is_duplicate) {
    return { outcome: 'DUPLICATE_SKIPPED', parseOut, dedupOut };
  }

  if (!dedupOut.parse_valid) {
    const fallbackOut = runN8nCodeNode(getCode('Sastavi rucnu obradu'), [dedupOut], { Postavke: [config] })[0].json;
    upitiLog.push(fallbackOut.sheet_row);
    return { outcome: 'MANUAL_REVIEW', parseOut, dedupOut, fallbackOut };
  }

  const matchOut = runN8nCodeNode(getCode('Match Top 3 Similar Properties'), inventory, {
    'Provjeri duplikat': [dedupOut],
    Postavke: [config],
  })[0].json;

  const msgOut = runN8nCodeNode(getCode('Sastavi poruke (Kupac + Agent + Sheet)'), [matchOut], {
    Postavke: [config],
  })[0].json;

  upitiLog.push(msgOut.sheet_row);
  return { outcome: 'REPLIED', parseOut, dedupOut, matchOut, msgOut };
}

test('Case 1: Njuskalo active Osijek apartment (OS-101) -> instant reply + 3 similar active Prodaja apartments', () => {
  const res = simulatePipeline(sampleInquiries[0]);
  assert.equal(res.outcome, 'REPLIED');
  assert.equal(res.parseOut.source, 'Njuškalo');
  assert.equal(res.parseOut.buyer_name, 'Ivan Horvat');
  assert.equal(res.parseOut.buyer_email, 'ivan.horvat@gmail.com');
  assert.equal(res.parseOut.buyer_phone, '0915552345');
  assert.equal(res.parseOut.listing_id, 'OS-101');
  assert.equal(res.matchOut.requested_status, 'Aktivno');
  assert.equal(res.matchOut.top3_matches.length, 3);
  // Must NOT include OS-101 itself, must NOT include Najam (OS-105), must NOT include Prodano (OS-106)
  const codes = res.matchOut.top3_matches.map((m) => m.sifra_oglasa);
  assert.ok(!codes.includes('OS-101'), 'Must not recommend requested listing itself');
  assert.ok(!codes.includes('OS-105'), 'Must NEVER recommend Najam to Prodaja buyer');
  assert.ok(!codes.includes('OS-106'), 'Must NEVER recommend Prodano listing');
  assert.equal(codes[0], 'OS-102', 'Top match should be OS-102 (same Stan, Osijek, Retfala, price/area)');
  assert.ok(res.msgOut.cal_link.includes('name=Ivan+Horvat') && res.msgOut.cal_link.includes('OS-101'));
  assert.ok(res.msgOut.agent_html.includes('tel:0915552345'));
  assert.equal(res.msgOut.sheet_row.status, 'Odgovoreno');
});

test('Case 2: Index Oglasi SOLD Osijek house (OS-106) -> smooth sold-listing pivot + 3 active Osijek houses', () => {
  const res = simulatePipeline(sampleInquiries[1]);
  assert.equal(res.outcome, 'REPLIED');
  assert.equal(res.parseOut.source, 'Index');
  assert.equal(res.parseOut.buyer_name, 'Marija Babić');
  assert.equal(res.parseOut.buyer_email, 'marija.babic@hotmail.com');
  assert.equal(res.parseOut.listing_id, 'OS-106');
  assert.equal(res.matchOut.requested_status, 'Prodano');
  assert.equal(res.matchOut.top3_matches.length, 3);
  const codes = res.matchOut.top3_matches.map((m) => m.sifra_oglasa);
  assert.deepEqual(codes, ['OS-107', 'OS-108', 'OS-109'], 'Top 3 should be the 3 active Osijek houses');
  assert.ok(res.msgOut.buyer_html.includes('prodano') && res.msgOut.buyer_html.includes('OS-107'));
  assert.ok(!res.msgOut.buyer_html.includes('\u2014') && !res.msgOut.buyer_html.includes('\u2013'));
  assert.equal(res.msgOut.sheet_row.status_trazene, 'Prodano');
});

test('Case 3: Direct Web form webhook for Zagreb apartment (ZG-201) -> 3 active Zagreb apartments + assigned agent Luka Babić', () => {
  const res = simulatePipeline(sampleInquiries[2]);
  assert.equal(res.outcome, 'REPLIED');
  assert.equal(res.parseOut.source, 'Web');
  assert.equal(res.parseOut.buyer_name, 'Tomislav Radić');
  assert.equal(res.parseOut.listing_id, 'ZG-201');
  assert.equal(res.matchOut.assigned_agent.name, 'Luka Babić');
  const codes = res.matchOut.top3_matches.map((m) => m.sifra_oglasa);
  assert.equal(codes[0], 'ZG-202', 'Top match should be ZG-202 (Trešnjevka)');
  assert.ok(codes.includes('ZG-203') && codes.includes('ZG-204'), 'Other two matches should be ZG-203 and ZG-204');
});

test('Case 4: Duplicate of Case 1 -> blocked cleanly by dedup_key (case-insensitive email)', () => {
  const res = simulatePipeline(sampleInquiries[3]);
  assert.equal(res.outcome, 'DUPLICATE_SKIPPED');
  assert.equal(res.dedupOut.is_duplicate, true);
});

test('Case 5: Malformed email missing buyer email -> routed to ZA RUČNU OBRADU with phone & raw snippet', () => {
  const res = simulatePipeline(sampleInquiries[4]);
  assert.equal(res.outcome, 'MANUAL_REVIEW');
  assert.equal(res.parseOut.parse_valid, false);
  assert.equal(res.parseOut.buyer_phone, '0958881122');
  assert.equal(res.fallbackOut.sheet_row.status, 'ZA RUČNU OBRADU');
  assert.ok(res.fallbackOut.alert_html.includes('tel:0958881122'));
  assert.ok(res.fallbackOut.alert_html.includes('Gornjem gradu'));
});

test('Bonus edge case: Mailer-daemon / out-of-office auto-reply ignored + Error Trigger formats cleanly', () => {
  const spamRes = simulatePipeline({
    payload: {
      from: 'Mail Delivery Subsystem <mailer-daemon@googlemail.com>',
      subject: 'Delivery Status Notification (Failure)',
      textPlain: 'Address not found',
    },
  });
  assert.equal(spamRes.outcome, 'IGNORED_SPAM');

  const errOut = runN8nCodeNode(getCode('Formatiraj izvjestaj greske'), [{
    workflow: { name: 'LOGOSOM: Upiti za nekretnine' },
    execution: { id: 'exec-991', lastNodeExecuted: 'Posalji odgovor kupcu (Gmail)', error: { message: '429 Rate Limit' } },
  }])[0].json;
  assert.ok(errOut.subject.includes('Posalji odgovor kupcu (Gmail)'));
  assert.ok(errOut.body.includes('429 Rate Limit'));
});

console.log('\nSummary:', passed, 'passed,', failed, 'failed.');
if (failed > 0) process.exit(1);
