export type RotationTier = 'anchor' | 'bridge' | 'wildcard';

export type TopicCluster =
  | 'coffee-extraction'
  | 'strength-mobility'
  | 'japanese-architecture'
  | 'guitar-tone'
  | 'outside-orbit';

export type ReactionType = 'more-like-this' | 'too-basic' | 'too-dense' | 'rabbit-hole';

export interface SliderControl {
  id: string;
  type: 'slider';
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  lowLabel: string;
  highLabel: string;
  effectSummary: string;
}

export interface ToggleControl {
  id: string;
  type: 'toggle';
  label: string;
  defaultValue: boolean;
  offLabel: string;
  onLabel: string;
  effectSummary: string;
}

export type LeverControl = SliderControl | ToggleControl;

export interface LeverPreset {
  id: string;
  label: string;
  description: string;
  values: Record<string, number | boolean>;
}

export interface LeverOutput {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  decimals: number;
  idealRange: [number, number];
  baseValue: number;
  weights: Record<string, number>;
  description: string;
}

export interface LeverRegime {
  id: string;
  metricId: string;
  label: string;
  status: 'optimal' | 'caution' | 'extreme';
  min: number;
  max: number;
  insight: string;
  cue: string;
}

export interface CausalLink {
  fromControlId: string;
  toOutputId: string;
  polarity: 'positive' | 'negative';
  mechanism: string;
}

export interface LeversModuleData {
  title: string;
  prompt: string;
  systemLabel: string;
  controls: LeverControl[];
  presets?: LeverPreset[];
  outputs: LeverOutput[];
  regimes: LeverRegime[];
  causalLinks: CausalLink[];
}

export interface CaseStudyCallout {
  heading: string;
  detail: string;
}

export interface CaseStudyTradeoff {
  gain: string;
  cost: string;
}

export interface CaseStudyModuleData {
  title: string;
  context: string;
  constraint: {
    label: string;
    statement: string;
    metric?: string;
  };
  callouts: CaseStudyCallout[];
  tradeoffs: CaseStudyTradeoff[];
  takeaway: string;
}

export interface MultipleChoicePrediction {
  id: string;
  kind: 'multiple-choice';
  question: string;
  hint?: string;
  options: Array<{
    id: string;
    label: string;
  }>;
  correctOptionId: string;
  explanation: string;
}

export interface NumericRangePrediction {
  id: string;
  kind: 'numeric-range';
  question: string;
  hint?: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  correctValue: number;
  tolerance: number;
  explanation: string;
}

export type PredictionItem = MultipleChoicePrediction | NumericRangePrediction;

export interface WordOfTheDayData {
  word: string;
  ipa: string;
  pronunciation: string;
  partOfSpeech: string;
  definition: string;
  etymology: string;
  registerNote: string;
  example: string;
  thematicTieIn?: string;
}

export interface IssueBriefing {
  hook: string;
  whyItMatters: string;
  keyTerms: { term: string; plain: string }[];
}

export interface DailyIssue {
  schemaVersion: '1.0';
  date: string; // YYYY-MM-DD (Australia/Sydney issue date)
  publishedAt: string; // ISO-8601 timestamp with offset
  slug: string;
  title: string;
  subtitle: string;
  briefing: IssueBriefing;
  estimatedMinutes: number;
  rotation: {
    tier: RotationTier;
    primaryCluster: TopicCluster;
    secondaryCluster?: TopicCluster;
    tags: string[];
  };
  levers: LeversModuleData;
  caseStudy: CaseStudyModuleData;
  predictions: PredictionItem[];
  wordOfTheDay: WordOfTheDayData;
}

export interface ArchiveEntry {
  date: string;
  publishedAt: string;
  slug: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  tier: RotationTier;
  primaryCluster: TopicCluster;
  secondaryCluster?: TopicCluster;
  tags: string[];
  wordOfTheDay: {
    word: string;
    partOfSpeech: string;
    definition: string;
  };
  path: string;
}

export interface ArchiveManifest {
  schemaVersion: '1.0';
  generatedAt: string;
  timezone: 'Australia/Sydney';
  dropTimeLocal: '05:00';
  issueCount: number;
  rotationSummary: Record<RotationTier, number>;
  issues: ArchiveEntry[];
}

export const CLUSTER_META: Record<
  TopicCluster,
  { label: string; shortLabel: string; description: string }
> = {
  'coffee-extraction': {
    label: 'Specialty Coffee & Water Chemistry',
    shortLabel: 'Coffee & Water',
    description: 'Extraction thermodynamics, water mineralization, and sensory calibration.',
  },
  'strength-mobility': {
    label: 'Strength & Mobility Biomechanics',
    shortLabel: 'Strength & Mobility',
    description: 'Joint torque, tendon elasticity, lever arms, and tissue adaptation.',
  },
  'japanese-architecture': {
    label: 'Japanese Architecture & Cultural Systems',
    shortLabel: 'Japanese Architecture',
    description: 'Timber joinery, spatial proportion, thermal craft, and civic ritual.',
  },
  'guitar-tone': {
    label: 'Guitar Theory & Signal/Tone Craft',
    shortLabel: 'Guitar & Tone',
    description: 'Harmonic voicings, pickup impedance, gain staging, and acoustic resonance.',
  },
  'outside-orbit': {
    label: 'Outside-Orbit Wildcards',
    shortLabel: 'Outside Orbit',
    description: 'Cross-disciplinary mechanics and real-world physical constraints.',
  },
};

export const TIER_META: Record<
  RotationTier,
  { label: string; ratioHint: string; description: string }
> = {
  anchor: {
    label: 'Anchor',
    ratioHint: 'Core 80%',
    description: 'Deepening a primary craft cluster.',
  },
  bridge: {
    label: 'Adjacent Bridge',
    ratioHint: 'Cross-domain',
    description: 'Connecting principles across two domains.',
  },
  wildcard: {
    label: 'Wildcard',
    ratioHint: 'Outside orbit',
    description: 'An unexpected physical or systems constraint.',
  },
};
