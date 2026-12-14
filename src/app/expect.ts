import { mergeExpects } from '@playwright/test';
import { expect as coreExpect } from '../assertions/matchers';
import { bankingExpect } from '../packs/banking/assertions';

/**
 * APP LAYER – the `expect` specs use = core matchers + matchers of the packs this app activates.
 * For an app without the banking pack:   export const expect = coreExpect;
 */
export const expect = mergeExpects(coreExpect, bankingExpect);
