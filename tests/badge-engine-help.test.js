import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
// eslint-disable-next-line import/extensions
import { BADGE_HELP_SECTIONS } from '../src/components/popups/Badges/badgeHelpSections.js';
// eslint-disable-next-line import/extensions
import { buildBadgeEngineMarkdown, helpTextToMarkdown } from '../src/components/popups/Badges/badgeEngineMarkdown.js';

const load = language => JSON.parse(readFileSync(
  new URL(`../src/translations/languages/${language}/pages/badges.json`, import.meta.url), 'utf8',
));
const lookup = (resource, key) => key.split('.').slice(1).reduce((value, part) => value?.[part], resource);
const english = load('en');
const exampleNames = ['boundedDifficulty', 'referenceCollection', 'curationCollection', 'packCollection'];
const examplesSection = BADGE_HELP_SECTIONS.find(section => section.id === 'cheap');

test('Markdown preserves comparisons and arrow functions inside a code span', () => {
  assert.equal(helpTextToMarkdown('<code>clears.filter(c =&gt; c.speed &lt; 1 &amp;&amp; c.keyCount &gt; 2)</code>'),
    '`clears.filter(c => c.speed < 1 && c.keyCount > 2)`');
});

test('localized help and the copied brief use the same collection and duration examples', () => {
  for (const language of ['en', 'cn', 'fr', 'jp', 'kr', 'pl']) {
    const locale = language === 'en' ? english : load(language);
    const translate = key => lookup(locale, key) ?? lookup(english, key) ?? key;
    const markdown = buildBadgeEngineMarkdown(translate, BADGE_HELP_SECTIONS);
    for (const name of exampleNames) {
      const key = `badges.help.agentBrief.cheap.prefer.${name}`;
      assert.ok(examplesSection.examples.includes(key), key);
      const localized = lookup(locale, key);
      assert.equal(typeof localized, 'string', `${language}: ${key}`);
      const expression = lookup(english, key).match(/<code>(.*?)<\/code>/)[1];
      assert.ok(localized.includes(`<code>${expression}</code>`), `${language}: ${name} expression changed`);
      assert.ok(markdown.includes(helpTextToMarkdown(localized)), `${language}: ${name} missing from Markdown`);
    }
  }
});
