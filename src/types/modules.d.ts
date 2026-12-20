declare module 'input-switch-polyfill';

declare module '*scripts/lib/validator.mjs' {
  export interface ValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
    stats: { totalWords: number };
  }
  export function validateIssue(
    issue: unknown,
    options?: { expectedDate?: string },
  ): ValidationResult;
  export function validateArchiveManifest(manifest: unknown): {
    valid: boolean;
    errors: string[];
  };
  export function countWords(text: string): number;
}

declare module '*scripts/ingest-issue.mjs' {
  export function ingestIssueObject(
    payload: unknown,
    options?: {
      issuesDir?: string;
      archivePath?: string;
      force?: boolean;
      dryRun?: boolean;
    },
  ): {
    date: string;
    slug: string;
    targetPath: string;
    totalWords: number;
    issueCount?: number;
    dryRun: boolean;
  };
}
