import type { DlpRule } from '@/config/schema';

export type DlpResult = {
  passed: boolean;
  warnings: string[];
  blocked: string[];
};

export function checkDlp(text: string, rules: DlpRule[]): DlpResult {
  const warnings: string[] = [];
  const blocked: string[] = [];

  for (const rule of rules) {
    if (!rule.active) continue;
    try {
      const regex = new RegExp(rule.pattern, 'gi');
      if (regex.test(text)) {
        if (rule.action === 'block') {
          blocked.push(rule.labelFr);
        } else {
          warnings.push(rule.labelFr);
        }
      }
    } catch {
      // invalid regex, skip
    }
  }

  return {
    passed: blocked.length === 0,
    warnings,
    blocked,
  };
}
