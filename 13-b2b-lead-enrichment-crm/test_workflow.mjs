#!/usr/bin/env node
/**
 * Automated verification suite for 13-b2b-lead-enrichment-crm
 * - Validates workflow.json structure, connections, unique IDs/names, canvas layout (no overlapping sticky notes/nodes),
 *   zero hardcoded secrets/OIB, and zero em/en dashes across workflow.json, README.md, and sample files
 * - Extracts and executes the EXACT JS code from workflow.json Code nodes across all 6 sample scenarios + Error Trigger
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workflowPath = path.join(__dirname, 'workflow.json');
const readmePath = path.join(__dirname, 'README.md');
const sampleLeadsPath = path.join(__dirname, 'sample-data', 'sample_leads.json');
const auditCsvPath = path.join(__dirname, 'sample-data', 'lead_audit_log_template.csv');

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
const sampleLeadsRaw = fs.readFileSync(sampleLeadsPath, 'utf8');
const auditCsvRaw = fs.readFileSync(auditCsvPath, 'utf8');

const workflow = JSON.parse(workflowRaw);
const sampleLeads = JSON.parse(sampleLeadsRaw);
const auditHeaders = auditCsvRaw.trim().split(',');

const configNode = workflow.nodes.find((n) => n.name === 'Config');
const defaultConfig = {};
for (const a of configNode.parameters.assignments.assignments) {
  defaultConfig[a.name] = a.value;
}

const getCode = (nodeName) => {
  const node = workflow.nodes.find((n) => n.name === nodeName);
  assert.ok(node, 'Missing node: ' + nodeName);
  assert.ok(node.parameters?.jsCode, 'Missing jsCode in node: ' + nodeName);
  return node.parameters.jsCode;
};

// ============================================================
// 1. STRUCTURAL, LAYOUT & HYGIENE CHECKS
// ============================================================
test('1. workflow.json structure, unique IDs/names, valid connections, retryOnFail on external HTTP nodes', () => {
  assert.ok(Array.isArray(workflow.nodes) && workflow.nodes.length >= 35, 'Expected at least 35 nodes');
  assert.equal(workflow.active, false, 'Template must be inactive by default');
  assert.equal(workflow.settings.timezone, 'Europe/Zagreb', 'Timezone must be Europe/Zagreb');

  const ids = new Set();
  const names = new Set();
  for (const n of workflow.nodes) {
    assert.ok(n.id && !ids.has(n.id), 'Duplicate or missing id: ' + n.id);
    assert.ok(n.name && !names.has(n.name), 'Duplicate or missing name: ' + n.name);
    ids.add(n.id);
    names.add(n.name);
    if (n.type === 'n8n-nodes-base.httpRequest') {
      assert.equal(n.retryOnFail, true, 'External HTTP node missing retryOnFail: ' + n.name);
    }
  }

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
    // Ensure functional nodes do not overlap sticky notes
    for (const note of notes) {
      const nRight = note.position[0] + note.parameters.width;
      const nBottom = note.position[1] + note.parameters.height;
      const fx = funcNodes[i].position[0];
      const fy = funcNodes[i].position[1];
      const insideNote = fx >= note.position[0] && fx <= nRight && fy >= note.position[1] && fy <= nBottom;
      assert.equal(insideNote, false, 'Functional node overlaps sticky note: ' + funcNodes[i].name + ' in ' + note.name);
    }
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
    ['sample_leads.json', sampleLeadsRaw],
    ['lead_audit_log_template.csv', auditCsvRaw],
  ];
  for (const [label, text] of filesToCheck) {
    assert.equal(text.includes('\u2014'), false, 'Em dash found in ' + label);
    assert.equal(text.includes('\u2013'), false, 'En dash found in ' + label);
    assert.equal(/\bOIB\b/i.test(text), false, 'OIB reference found in ' + label);
    assert.equal(/sk-[a-zA-Z0-9]{20,}|xoxb-[a-zA-Z0-9-]+|pat-na1-[a-zA-Z0-9-]+|AIza[0-9A-Za-z-_]{35}/.test(text), false, 'Possible secret found in ' + label);
  }
});

// ============================================================
// HELPER: EXECUTE EXACT PIPELINE CODE NODES FOR A SCENARIO
// ============================================================
function runScenario(scenario) {
  const cfg = { ...defaultConfig, ...(scenario.config_overrides || {}) };
  const normCode = getCode('Normalize & Classify Lead');
  const skipCode = getCode('Format Skipped Audit Row');
  const mergeCode = getCode('Merge Enrichment & Fallback');
  const scoreCode = getCode('Score ICP & Draft Opener');
  const crmCode = getCode('Build CRM Sync Result');

  const normOut = runN8nCodeNode(normCode, [scenario.webhook_payload], { Config: [cfg] });
  assert.equal(normOut.length, 1);
  const normalized = normOut[0].json;

  if (!normalized.is_valid) {
    const skippedOut = runN8nCodeNode(skipCode, [normalized], {
      Config: [cfg],
      'Normalize & Classify Lead': [normalized],
    });
    assert.equal(skippedOut.length, 1);
    return { stage: 'skipped', normalized, auditRow: skippedOut[0].json };
  }

  // Enrichment stage
  const enrichInput = normalized.is_corporate_domain && cfg.enrichment_provider !== 'mock_demo'
    ? (scenario.mock_enrichment_response || {})
    : normalized;

  const mergedOut = runN8nCodeNode(mergeCode, [enrichInput], {
    Config: [cfg],
    'Normalize & Classify Lead': [normalized],
  });
  assert.equal(mergedOut.length, 1);
  const merged = mergedOut[0].json;

  // ICP Scoring & Opener stage
  const scoredOut = runN8nCodeNode(scoreCode, [merged], {
    Config: [cfg],
  });
  assert.equal(scoredOut.length, 1);
  const scored = scoredOut[0].json;

  // Simulate Dual-CRM Dedup Router
  let crmBranchResponse = {};
  if (cfg.crm_provider === 'hubspot') {
    const found = (scenario.mock_crm_search_response?.total || 0) > 0;
    if (found) {
      crmBranchResponse = {
        id: 'hs-note-101',
        contact_id: scenario.mock_crm_search_response.results[0].id,
        properties: { hs_note_body: 'Repeat inbound submission' },
        _is_note: true,
      };
    } else if (scored.should_create_deal) {
      crmBranchResponse = {
        id: scenario.mock_crm_create_deal_response?.id || 'hs-deal-new',
        properties: { dealname: scored.deal_name },
        _is_deal: true,
      };
    } else {
      crmBranchResponse = {
        id: scenario.mock_crm_create_contact_response?.id || 'hs-contact-new',
      };
    }
  } else {
    const found = (scenario.mock_crm_search_response?.data?.items?.length || 0) > 0;
    if (found) {
      crmBranchResponse = {
        data: { id: scenario.mock_crm_search_response.data.items[0].item.id },
        _updated_existing: true,
      };
    } else if (scored.should_create_deal) {
      crmBranchResponse = {
        data: {
          id: scenario.mock_crm_create_deal_response?.data?.id || 999,
          title: scored.deal_name,
          value: scored.deal_amount,
        },
      };
    } else {
      crmBranchResponse = {
        data: { id: scenario.mock_crm_create_person_response?.data?.id || 888 },
      };
    }
  }

  const crmOut = runN8nCodeNode(crmCode, [crmBranchResponse], {
    Config: [cfg],
    'Score ICP & Draft Opener': [scored],
  });
  assert.equal(crmOut.length, 1);
  const result = crmOut[0].json;

  // Verify audit row contains every CSV header column
  for (const col of auditHeaders) {
    assert.ok(Object.prototype.hasOwnProperty.call(result, col), 'Missing audit column: ' + col);
  }

  return { stage: 'synced', normalized, merged, scored, result };
}

// ============================================================
// 2. SCENARIO TESTS (ALL 6 SAMPLE LEADS + ERROR TRIGGER)
// ============================================================
test('4. Scenario 1: Enterprise HOT lead -> Apollo enriched, 100/100 score, HubSpot contact+deal + Slack alert', () => {
  const s = sampleLeads.find((x) => x.scenario_id === '01_enterprise_hot_hubspot');
  const out = runScenario(s);
  assert.equal(out.merged.enrichment_status, 'enriched_apollo');
  assert.equal(out.scored.icp_score, 100);
  assert.equal(out.scored.icp_tier, 'HOT');
  assert.equal(out.scored.score_breakdown.length, 5);
  assert.equal(out.result.crm_provider, 'hubspot');
  assert.equal(out.result.crm_action, 'created_contact_and_deal');
  assert.equal(out.result.deal_created, true);
  assert.equal(out.result.slack_alert_sent, true);
  assert.ok(out.result.slack_blocks.length >= 4);
  assert.ok(out.scored.outreach_opener.includes('Northstar Cloud'));
  assert.equal(out.scored.outreach_opener.includes('\u2014'), false);
});

test('5. Scenario 2: Mid-market WARM lead (Tally format) -> Pipedrive org+person+deal, no Slack hot alert', () => {
  const s = sampleLeads.find((x) => x.scenario_id === '02_midmarket_warm_pipedrive');
  const out = runScenario(s);
  assert.equal(out.normalized.email, 'markus.weber@alpinegrowth.de');
  assert.equal(out.merged.enrichment_status, 'enriched_apollo');
  assert.equal(out.scored.icp_tier, 'WARM');
  assert.ok(out.scored.icp_score >= 45 && out.scored.icp_score < 75, 'Expected WARM score, got ' + out.scored.icp_score);
  assert.equal(out.result.crm_provider, 'pipedrive');
  assert.equal(out.result.crm_action, 'created_org_person_and_deal');
  assert.equal(out.result.deal_created, true);
  assert.equal(out.result.slack_alert_sent, false);
});

test('6. Scenario 3: Personal Gmail NURTURE lead -> skips enrichment API, contact only, no deal, no Slack', () => {
  const s = sampleLeads.find((x) => x.scenario_id === '03_personal_gmail_nurture');
  const out = runScenario(s);
  assert.equal(out.normalized.domain_type, 'free');
  assert.equal(out.normalized.should_enrich, false);
  assert.equal(out.merged.enrichment_status, 'skipped_free_email');
  assert.equal(out.scored.icp_tier, 'NURTURE');
  assert.ok(out.scored.icp_score < 45);
  assert.equal(out.result.crm_action, 'created_contact_only');
  assert.equal(out.result.deal_created, false);
  assert.equal(out.result.slack_alert_sent, false);
});

test('7. Scenario 4: Existing CRM contact resubmission (Calendly) -> updates HubSpot contact + note, zero duplicates', () => {
  const s = sampleLeads.find((x) => x.scenario_id === '04_existing_contact_dedup_hubspot');
  const out = runScenario(s);
  assert.equal(out.normalized.dedup_key, 'elena.vance@northstarcloud.io');
  assert.equal(out.scored.icp_tier, 'HOT');
  assert.equal(out.result.crm_action, 'updated_existing_contact_and_logged_note');
  assert.equal(out.result.crm_record_id, 'hs-contact-9001');
  assert.equal(out.result.deal_created, false, 'Must not create duplicate deal on resubmission');
});

test('8. Scenario 5: Apollo 429 API error fallback -> partial_fallback still scores from form data & syncs Pipedrive', () => {
  const s = sampleLeads.find((x) => x.scenario_id === '05_enrichment_api_429_fallback');
  const out = runScenario(s);
  assert.equal(out.merged.enrichment_status, 'partial_fallback');
  assert.ok(out.merged.enrichment_error.includes('429') || out.merged.enrichment_error.includes('Rate limit'));
  assert.equal(out.scored.icp_score, 100);
  assert.equal(out.scored.icp_tier, 'HOT');
  assert.equal(out.result.crm_provider, 'pipedrive');
  assert.equal(out.result.deal_created, true);
  assert.equal(out.result.slack_alert_sent, true);
});

test('9. Scenario 6: Disposable spam email (mailinator.com) -> rejected before enrichment, logged as SKIPPED', () => {
  const s = sampleLeads.find((x) => x.scenario_id === '06_disposable_spam_rejected');
  const out = runScenario(s);
  assert.equal(out.stage, 'skipped');
  assert.equal(out.normalized.is_valid, false);
  assert.equal(out.normalized.skip_reason, 'disposable_domain');
  assert.equal(out.auditRow.icp_tier, 'SKIPPED');
  assert.equal(out.auditRow.enrichment_status, 'skipped_invalid');
  assert.equal(out.auditRow.crm_action, 'skipped');
  for (const col of auditHeaders) {
    assert.ok(Object.prototype.hasOwnProperty.call(out.auditRow, col), 'Missing skipped audit column: ' + col);
  }
});

test('10. Error Trigger node formats structured alert with Europe/Zagreb and UTC timestamps', () => {
  const errCode = getCode('Format Error Alert');
  const errOut = runN8nCodeNode(errCode, [{
    workflow: { name: workflow.name },
    execution: {
      id: 'exec-4290',
      lastNodeExecuted: 'HubSpot: Create Contact',
      error: { message: 'HTTP 502 Bad Gateway from HubSpot API' },
    },
  }]);
  assert.equal(errOut.length, 1);
  const res = errOut[0].json;
  assert.equal(res.failed_node, 'HubSpot: Create Contact');
  assert.ok(res.timestamp_zagreb.includes('Europe/Zagreb'));
  assert.ok(res.timestamp_utc.endsWith('Z'));
  assert.ok(res.slack_text.includes('exec-4290'));
});

test('11. Manual Demo Trigger payload executes end-to-end cleanly in mock_demo mode', () => {
  const demoCode = getCode('Load Demo Payloads');
  const demoOut = runN8nCodeNode(demoCode, [{}]);
  assert.equal(demoOut.length, 1);
  const out = runScenario({
    config_overrides: { crm_provider: 'hubspot', enrichment_provider: 'mock_demo', enable_slack_hot_alert: true },
    webhook_payload: demoOut[0].json,
    mock_crm_search_response: { total: 0, results: [] },
    mock_crm_create_deal_response: { id: 'hs-deal-demo' },
  });
  assert.equal(out.merged.enrichment_status, 'enriched_mock_demo');
  assert.equal(out.scored.icp_tier, 'HOT');
  assert.equal(out.result.slack_alert_sent, true);
});

console.log('\n========================================');
console.log('SUMMARY: ' + passed + ' passed, ' + failed + ' failed');
console.log('========================================');
process.exit(failed > 0 ? 1 : 0);
