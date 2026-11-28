import {expect, test} from 'vitest';
import {parseDoc, SCHEMA_VERSION, toDoc} from '../../src/core/doc/poster-doc.js';
import {normState} from '../../src/core/doc/state.js';
test('spike', () => { const s = normState({texts:{title:'X'}}); expect(parseDoc(toDoc(s)).texts.title).toBe('X'); expect(SCHEMA_VERSION).toBe(1); });
