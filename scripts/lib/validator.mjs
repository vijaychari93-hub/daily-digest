import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..', '..');

const issueSchema = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'schemas', 'issue.schema.json'), 'utf8'),
);
const archiveSchema = JSON.parse(
  fs.readFileSync(path.join(ROOT_DIR, 'schemas', 'archive.schema.json'), 'utf8'),
);

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);

const validateIssueSchema = ajv.compile(issueSchema);
const validateArchiveSchema = ajv.compile(archiveSchema);

const ANCHOR_CLUSTERS = new Set([
  'coffee-extraction',
  'strength-mobility',
  'japanese-architecture',
  'guitar-tone',
]);

export const PRIVACY_RULES = [
  {
    id: 'email-address',
    label: 'Email address detected (PII)',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  },
  {
    id: 'phone-number',
    label: 'Phone number pattern detected (PII)',
    pattern: /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\b0[23478]\b)[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/,
  },
  {
    id: 'receipt-order-history',
    label: 'Receipt, invoice, or order history reference detected',
    pattern:
      /\b(?:order\s*(?:#|number|id|history)|receipt\s*(?:#|number|id)|tax\s+invoice|invoice\s*(?:#|number)|tracking\s+number|purchase\s+order|billing\s+address|shipment\s+confirmation|credit\s+card\s+ending)\b/i,
  },
  {
    id: 'account-pii',
    label: 'Account identifier or sensitive PII detected',
    pattern:
      /\b(?:account\s*(?:#|number|id)|customer\s*id|passport\s*(?:#|number)|tax\s+file\s+number|social\s+security|driver'?s?\s+licen[cs]e)\b/i,
  },
  {
    id: 'enterprise-work-ref',
    label: 'Enterprise or workplace reference detected',
    pattern:
      /\b(?:jira|confluence|workday|salesforce|okta|slack\s+channel|all-hands|sprint\s+retro|quarterly\s+business\s+review|\bqbr\b|\bokrs?\b|corporate\s+intranet|enterprise\s+account|company\s+laptop|performance\s+review|payroll|kpi\s+dashboard)\b/i,
  },
];

export const SCANNABILITY_CAPS = {
  title: 16,
  subtitle: 28,
  leversPrompt: 32,
  caseStudyContext: 55,
  caseStudyConstraint: 35,
  caseStudyCalloutDetail: 32,
  caseStudyTradeoffSide: 24,
  caseStudyTakeaway: 32,
  predictionQuestion: 45,
  predictionExplanation: 65,
  wordDefinition: 32,
  wordEtymology: 38,
  wordRegister: 28,
  wordExample: 32,
  wordTieIn: 32,
  briefingHook: 65,
  briefingWhy: 30,
  briefingTerm: 20,
  totalIssueWords: 780,
};

export function countWords(text) {
  if (typeof text !== 'string') return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function collectStrings(value, currentPath = '$', out = []) {
  if (typeof value === 'string') {
    out.push({ path: currentPath, value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectStrings(item, `${currentPath}[${idx}]`, out));
    return out;
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      collectStrings(val, `${currentPath}.${key}`, out);
    }
  }
  return out;
}

function isValidIsoDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateIssue(issue, options = {}) {
  const errors = [];
  const warnings = [];
  const { expectedDate } = options;

  if (!issue || typeof issue !== 'object' || Array.isArray(issue)) {
    return {
      valid: false,
      errors: ['Issue payload must be a JSON object.'],
      warnings,
      stats: { totalWords: 0 },
    };
  }

  // 1. JSON Schema validation
  const schemaOk = validateIssueSchema(issue);
  if (!schemaOk && validateIssueSchema.errors) {
    for (const err of validateIssueSchema.errors) {
      errors.push(`Schema ${err.instancePath || '$'}: ${err.message}`);
    }
  }

  // 2. Date & filename consistency
  if (typeof issue.date === 'string') {
    if (!isValidIsoDate(issue.date)) {
      errors.push(`Invalid calendar date "${issue.date}".`);
    }
    if (expectedDate && issue.date !== expectedDate) {
      errors.push(`Filename date "${expectedDate}" does not match payload date "${issue.date}".`);
    }
  }

  // 3. Rotation rules
  if (issue.rotation) {
    if (issue.rotation.tier === 'anchor' && !ANCHOR_CLUSTERS.has(issue.rotation.primaryCluster)) {
      errors.push(
        `Anchor issues must use one of the 4 anchor clusters, got "${issue.rotation.primaryCluster}".`,
      );
    }
    if (
      issue.rotation.secondaryCluster &&
      issue.rotation.secondaryCluster === issue.rotation.primaryCluster
    ) {
      errors.push('rotation.secondaryCluster must differ from rotation.primaryCluster.');
    }
  }

  // 4. Referential integrity for Levers
  if (issue.levers) {
    const controlMap = new Map();
    for (const ctrl of issue.levers.controls ?? []) {
      if (controlMap.has(ctrl.id)) {
        errors.push(`Duplicate lever control id "${ctrl.id}".`);
      }
      controlMap.set(ctrl.id, ctrl);
      if (ctrl.type === 'slider') {
        if (ctrl.min >= ctrl.max) {
          errors.push(`Slider "${ctrl.id}" must satisfy min < max.`);
        }
        if (ctrl.defaultValue < ctrl.min || ctrl.defaultValue > ctrl.max) {
          errors.push(`Slider "${ctrl.id}" defaultValue must be within [min, max].`);
        }
      }
    }

    const outputMap = new Map();
    for (const out of issue.levers.outputs ?? []) {
      if (outputMap.has(out.id)) {
        errors.push(`Duplicate lever output id "${out.id}".`);
      }
      outputMap.set(out.id, out);
      if (out.min >= out.max) {
        errors.push(`Output "${out.id}" must satisfy min < max.`);
      }
      if (Array.isArray(out.idealRange) && out.idealRange[0] >= out.idealRange[1]) {
        errors.push(`Output "${out.id}" idealRange must satisfy low < high.`);
      }
      for (const ctrlId of Object.keys(out.weights ?? {})) {
        if (!controlMap.has(ctrlId)) {
          errors.push(`Output "${out.id}" weight references unknown control "${ctrlId}".`);
        }
      }
    }

    for (const regime of issue.levers.regimes ?? []) {
      if (!outputMap.has(regime.metricId)) {
        errors.push(`Regime "${regime.id}" references unknown output "${regime.metricId}".`);
      }
      if (regime.min > regime.max) {
        errors.push(`Regime "${regime.id}" must satisfy min <= max.`);
      }
    }

    for (const link of issue.levers.causalLinks ?? []) {
      if (!controlMap.has(link.fromControlId)) {
        errors.push(`Causal link references unknown control "${link.fromControlId}".`);
      }
      if (!outputMap.has(link.toOutputId)) {
        errors.push(`Causal link references unknown output "${link.toOutputId}".`);
      }
    }

    for (const preset of issue.levers.presets ?? []) {
      for (const [ctrlId, val] of Object.entries(preset.values ?? {})) {
        const ctrl = controlMap.get(ctrlId);
        if (!ctrl) {
          errors.push(`Preset "${preset.id}" references unknown control "${ctrlId}".`);
          continue;
        }
        if (ctrl.type === 'slider') {
          if (typeof val !== 'number' || val < ctrl.min || val > ctrl.max) {
            errors.push(
              `Preset "${preset.id}" slider "${ctrlId}" value ${val} out of [${ctrl.min}, ${ctrl.max}].`,
            );
          }
        } else if (ctrl.type === 'toggle' && typeof val !== 'boolean') {
          errors.push(`Preset "${preset.id}" toggle "${ctrlId}" must be boolean.`);
        }
      }
    }
  }

  // 5. Referential integrity for Predictions
  const predIds = new Set();
  for (const pred of issue.predictions ?? []) {
    if (predIds.has(pred.id)) {
      errors.push(`Duplicate prediction id "${pred.id}".`);
    }
    predIds.add(pred.id);

    if (pred.kind === 'multiple-choice') {
      const optIds = new Set((pred.options ?? []).map((o) => o.id));
      if (optIds.size !== (pred.options ?? []).length) {
        errors.push(`Prediction "${pred.id}" contains duplicate option IDs.`);
      }
      if (!optIds.has(pred.correctOptionId)) {
        errors.push(
          `Prediction "${pred.id}" correctOptionId "${pred.correctOptionId}" not found in options.`,
        );
      }
    } else if (pred.kind === 'numeric-range') {
      if (pred.min >= pred.max) {
        errors.push(`Numeric prediction "${pred.id}" must satisfy min < max.`);
      }
      if (pred.correctValue < pred.min || pred.correctValue > pred.max) {
        errors.push(`Numeric prediction "${pred.id}" correctValue must lie within [min, max].`);
      }
      if (pred.tolerance > pred.max - pred.min) {
        errors.push(`Numeric prediction "${pred.id}" tolerance exceeds total range.`);
      }
    }
  }

  // 6. Scannability & word-count caps (no walls of text)
  const checkCap = (fieldPath, text, maxWords) => {
    const wc = countWords(text);
    if (wc > maxWords) {
      errors.push(`Scannability cap exceeded at ${fieldPath}: ${wc} words (max ${maxWords}).`);
    }
  };

  checkCap('title', issue.title, SCANNABILITY_CAPS.title);
  checkCap('subtitle', issue.subtitle, SCANNABILITY_CAPS.subtitle);
  checkCap('briefing.hook', issue.briefing?.hook, SCANNABILITY_CAPS.briefingHook);
  checkCap('briefing.whyItMatters', issue.briefing?.whyItMatters, SCANNABILITY_CAPS.briefingWhy);
  (issue.briefing?.keyTerms ?? []).forEach((k, i) =>
    checkCap(`briefing.keyTerms[${i}].plain`, k.plain, SCANNABILITY_CAPS.briefingTerm),
  );
  checkCap('levers.prompt', issue.levers?.prompt, SCANNABILITY_CAPS.leversPrompt);
  checkCap('caseStudy.context', issue.caseStudy?.context, SCANNABILITY_CAPS.caseStudyContext);
  checkCap(
    'caseStudy.constraint.statement',
    issue.caseStudy?.constraint?.statement,
    SCANNABILITY_CAPS.caseStudyConstraint,
  );
  (issue.caseStudy?.callouts ?? []).forEach((c, i) =>
    checkCap(`caseStudy.callouts[${i}].detail`, c.detail, SCANNABILITY_CAPS.caseStudyCalloutDetail),
  );
  (issue.caseStudy?.tradeoffs ?? []).forEach((t, i) => {
    checkCap(`caseStudy.tradeoffs[${i}].gain`, t.gain, SCANNABILITY_CAPS.caseStudyTradeoffSide);
    checkCap(`caseStudy.tradeoffs[${i}].cost`, t.cost, SCANNABILITY_CAPS.caseStudyTradeoffSide);
  });
  checkCap('caseStudy.takeaway', issue.caseStudy?.takeaway, SCANNABILITY_CAPS.caseStudyTakeaway);

  (issue.predictions ?? []).forEach((p, i) => {
    checkCap(`predictions[${i}].question`, p.question, SCANNABILITY_CAPS.predictionQuestion);
    checkCap(
      `predictions[${i}].explanation`,
      p.explanation,
      SCANNABILITY_CAPS.predictionExplanation,
    );
  });

  if (issue.wordOfTheDay) {
    checkCap(
      'wordOfTheDay.definition',
      issue.wordOfTheDay.definition,
      SCANNABILITY_CAPS.wordDefinition,
    );
    checkCap(
      'wordOfTheDay.etymology',
      issue.wordOfTheDay.etymology,
      SCANNABILITY_CAPS.wordEtymology,
    );
    checkCap(
      'wordOfTheDay.registerNote',
      issue.wordOfTheDay.registerNote,
      SCANNABILITY_CAPS.wordRegister,
    );
    checkCap('wordOfTheDay.example', issue.wordOfTheDay.example, SCANNABILITY_CAPS.wordExample);
    if (issue.wordOfTheDay.thematicTieIn) {
      checkCap(
        'wordOfTheDay.thematicTieIn',
        issue.wordOfTheDay.thematicTieIn,
        SCANNABILITY_CAPS.wordTieIn,
      );
    }
  }

  // Total prose word budget across key reading fields
  const proseBuckets = [
    issue.title,
    issue.subtitle,
    issue.briefing?.hook,
    issue.briefing?.whyItMatters,
    ...(issue.briefing?.keyTerms ?? []).map((k) => `${k.term} ${k.plain}`),
    issue.levers?.prompt,
    ...(issue.levers?.controls ?? []).map((c) => c.effectSummary),
    ...(issue.levers?.regimes ?? []).map((r) => `${r.insight} ${r.cue}`),
    issue.caseStudy?.context,
    issue.caseStudy?.constraint?.statement,
    ...(issue.caseStudy?.callouts ?? []).map((c) => `${c.heading} ${c.detail}`),
    ...(issue.caseStudy?.tradeoffs ?? []).map((t) => `${t.gain} ${t.cost}`),
    issue.caseStudy?.takeaway,
    ...(issue.predictions ?? []).map((p) => `${p.question} ${p.explanation}`),
    issue.wordOfTheDay?.definition,
    issue.wordOfTheDay?.etymology,
    issue.wordOfTheDay?.registerNote,
    issue.wordOfTheDay?.example,
    issue.wordOfTheDay?.thematicTieIn,
  ];
  const totalWords = proseBuckets.reduce((sum, s) => sum + countWords(s), 0);
  if (totalWords > SCANNABILITY_CAPS.totalIssueWords) {
    errors.push(
      `Total issue prose budget exceeded: ${totalWords} words (max ${SCANNABILITY_CAPS.totalIssueWords} for a 5-10 minute scannable issue).`,
    );
  }

  // 7. Strict Privacy, Anti-PII, and Anti-Enterprise scan across every string field
  const allStrings = collectStrings(issue);
  for (const { path: fieldPath, value } of allStrings) {
    for (const rule of PRIVACY_RULES) {
      if (rule.pattern.test(value)) {
        errors.push(`Privacy rule "${rule.id}" violated at ${fieldPath}: ${rule.label}.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: { totalWords },
  };
}

export function validateArchiveManifest(manifest) {
  const errors = [];
  const ok = validateArchiveSchema(manifest);
  if (!ok && validateArchiveSchema.errors) {
    for (const err of validateArchiveSchema.errors) {
      errors.push(`Archive schema ${err.instancePath || '$'}: ${err.message}`);
    }
  }
  if (manifest && Array.isArray(manifest.issues)) {
    if (manifest.issueCount !== manifest.issues.length) {
      errors.push(
        `Archive issueCount (${manifest.issueCount}) does not match issues.length (${manifest.issues.length}).`,
      );
    }
    const dates = manifest.issues.map((i) => i.date);
    const sorted = [...dates].sort((a, b) => b.localeCompare(a));
    if (JSON.stringify(dates) !== JSON.stringify(sorted)) {
      errors.push('Archive issues must be sorted strictly descending by date.');
    }
  }
  return { valid: errors.length === 0, errors };
}
