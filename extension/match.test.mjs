import assert from 'node:assert/strict';
import { test } from 'node:test';

import matching from './match.js';

const { createMatcher, foldText } = matching;
const matcher = (...texts) => createMatcher(texts.map((text) => ({ id: text, text })));

test('case, accents and punctuation do not matter', () => {
  assert.equal(foldText('— Não, "Ação"... já!'), ' nao acao ja ');
  assert.equal(foldText('não'.normalize('NFD')), foldText('não'.normalize('NFC')));
  assert.equal(foldText('♪ … !'), '');
  assert.deepEqual(matcher('Está bem?')('HOMEM: ESTA BEM, vamos.'), ['Está bem?']);
  assert.deepEqual(matcher('dá-me isso')('Dá-me isso!'), ['dá-me isso']);
});

test('only whole words count', () => {
  const match = matcher('ama a', 'casa');
  assert.deepEqual(match('A mamã está na cama'), []);
  assert.deepEqual(match('Volta ao casamento'), []);
  assert.deepEqual(match('Ela ama a casa'), ['ama a', 'casa']);
});

test('within a list the longer phrase wins', () => {
  const caption = 'Deixas-me aqui à tua espera.';
  assert.deepEqual(matcher('Espera.', 'à tua espera')(caption), ['à tua espera']);
  assert.deepEqual(matcher('à tua espera', 'À tua espera!')(caption), ['à tua espera', 'À tua espera!']);
  const match = createMatcher([
    { id: 'essential', text: 'à tua espera', list: 'essentials' },
    { id: 'phrase', text: caption, list: 'phrases' },
  ]);
  assert.deepEqual(match(caption), ['phrase', 'essential']);
});

test('a phrase may run over into the next caption', () => {
  const match = matcher('estou farto de esperar por ti');
  assert.deepEqual(match('Olha, estou farto', 0), []);
  assert.deepEqual(match('de esperar por ti!', 3000), ['estou farto de esperar por ti']);
  assert.deepEqual(match('Vamos embora.', 6000), []);
});

test('what was heard in the caption before is not repeated', () => {
  const match = matcher('vamos embora');
  assert.deepEqual(match('Vamos embora', 0), ['vamos embora']);
  assert.deepEqual(match('daqui', 1000), []);
});

test('only the caption just before counts, and not after a pause', () => {
  const match = matcher('um dois', 'um tres');
  match('um', 0);
  assert.deepEqual(match('dois', 60_000), []);
  match('um', 61_000);
  match('dois', 62_000);
  assert.deepEqual(match('tres', 63_000), []);
});

test('empty captions and items match nothing', () => {
  const match = matcher('...', '', 'sim');
  assert.deepEqual(match(''), []);
  assert.deepEqual(match('♪'), []);
  assert.deepEqual(match('Sim.'), ['sim']);
});
