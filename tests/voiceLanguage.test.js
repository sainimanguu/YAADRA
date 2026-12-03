import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { findLanguageVoice, SPEECH_LOCALES } from '../src/hooks/useSpeechAssistant.js';
import { getTranslations, translations } from '../src/data/translations.js';
import extendedTranslations from '../src/data/extendedTranslations.js';
import { translateAdjustmentReason } from '../src/data/adjustmentReasonTranslation.js';

test('speech chooses only voices for the selected language', () => {
  const voices = [
    { name: 'English', lang: 'en-US' },
    { name: 'Hindi', lang: 'hi-IN' },
    { name: 'Assamese', lang: 'as-IN' }
  ];
  assert.equal(findLanguageVoice(voices, SPEECH_LOCALES.Hindi).name, 'Hindi');
  assert.equal(findLanguageVoice(voices, SPEECH_LOCALES.Assamese).name, 'Assamese');
  assert.equal(findLanguageVoice(voices, 'bn-IN'), undefined);
});

test('all supported locales provide every central translation key', () => {
  const englishKeys = new Set([...Object.keys(translations.English), ...Object.keys(extendedTranslations.English)]);
  for (const language of ['Assamese', 'Hindi', 'English']) {
    const localeKeys = new Set([...Object.keys(translations[language]), ...Object.keys(extendedTranslations[language])]);
    assert.deepEqual([...englishKeys].filter((key) => !localeKeys.has(key)), [], `${language} has missing keys`);
  }
  assert.match(getTranslations('Hindi').memoryVault, /यादों/);
  assert.match(getTranslations('Assamese').memoryVault, /স্মৃতি/);
});

test('missing translation requests fall back to English instead of exposing a raw key', () => {
  assert.equal(getTranslations('Unsupported language').profileSettings, getTranslations('English').profileSettings);
});

test('saved adaptive difficulty reasons are translated for supported languages', () => {
  const hindi = getTranslations('Hindi');
  const assamese = getTranslations('Assamese');
  assert.match(translateAdjustmentReason('Caregiver selected Level 3 (Intermediate).', hindi), /देखभालकर्ता/);
  assert.match(translateAdjustmentReason('2 consecutive steady sessions. Session accuracy was 84% with 1 incorrect response in 18 seconds.', assamese), /ধাৰাবাহিক স্থিৰ অধিৱেশন/);
});

test('all application playback requests are bound to explicit click handlers', () => {
  const sourceRoot = join(process.cwd(), 'src');
  const sourceFiles = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory)) {
      const path = join(directory, entry);
      if (statSync(path).isDirectory()) visit(path);
      else if (/\.(jsx|js)$/.test(entry)) sourceFiles.push(path);
    }
  };
  visit(sourceRoot);

  let playbackRequests = 0;
  let speechSynthesisCalls = 0;
  for (const path of sourceFiles) {
    const source = readFileSync(path, 'utf8');
    const calls = [...source.matchAll(/playAudioPrompt\s*\(/g)];
    playbackRequests += calls.length;
    for (const call of calls) {
      const precedingContext = source.slice(Math.max(0, call.index - 220), call.index);
      assert.ok(precedingContext.lastIndexOf('onClick') >= 0, `${path} has playback outside a click handler`);
    }
    speechSynthesisCalls += [...source.matchAll(/(?:speechSynthesis|synth)\.speak\(/g)].length;
  }
  assert.ok(playbackRequests >= 10, 'speaker controls should remain connected across the app');
  assert.equal(speechSynthesisCalls, 1, 'only the shared speech controller should start playback');
});
