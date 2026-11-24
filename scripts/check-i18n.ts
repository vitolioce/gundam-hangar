import { readFileSync, readdirSync } from 'node:fs';
import { en } from '../src/i18n/en';
import { it } from '../src/i18n/it';
import { translationIssues } from '../src/i18n/validate';
import { cardTranslationIssues } from '../src/i18n/validate-card-text';
import { cards } from '../src/domain/catalog';
import { italianCardTexts } from '../src/i18n/card-text';
const issues = [...translationIssues(en, it), ...cardTranslationIssues(cards)];
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? (entry.name === 'i18n' ? [] : files(`${directory}/${entry.name}`))
    : /\.(tsx?|astro|json)$/.test(entry.name) ? [`${directory}/${entry.name}`] : []);
}
const source = [...files('src'), 'src/i18n/legacy-keys.ts'].map(file => readFileSync(file, 'utf8')).join('\n');
const unused = Object.entries(en).filter(([key, value]) => !source.includes(key) &&
  !source.includes(value) && !source.includes(JSON.stringify(value).slice(1, -1)));
for (const issue of issues) console.error(issue);
console.log(`i18n: ${Object.keys(en).length} keys, ${issues.length} errors, ${unused.length} possibly unused keys.`);
console.log(`Card translations: ${Object.keys(italianCardTexts.cards).length} cards, ${Object.keys(italianCardTexts.messages).length} texts, ${Object.keys(italianCardTexts.components).length} components.`);
if (process.argv.includes('--unused')) for (const [key] of unused) console.log(`Unused candidate: ${key}`);
if (issues.length) process.exitCode = 1;
