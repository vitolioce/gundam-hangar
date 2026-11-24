export function translationIssues(reference: Record<string, string>, translated: Record<string, string>): string[] {
  const issues: string[] = [];
  const parameters = (value: string) => [...new Set([...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]))].sort().join(',');
  for (const [key, value] of Object.entries(reference)) {
    const target = translated[key];
    if (!value.trim()) issues.push(`Empty English text: ${key}`);
    if (!target?.trim()) issues.push(`Missing or empty Italian text: ${key}`);
    else if (parameters(value) !== parameters(target)) issues.push(`Inconsistent parameters: ${key}`);
  }
  for (const key of Object.keys(translated)) if (!Object.hasOwn(reference, key)) issues.push(`Unknown Italian key: ${key}`);
  return issues;
}
