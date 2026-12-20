import { randomCode, randomItem } from '../../utils/RandomUtils';

const SPECIAL = ['!', '#', '$', '%', '&', '*'] as const;

/** A random password that is guaranteed to differ from the real one. */
export function randomWrongPassword(realPassword: string): string {
  let candidate: string;
  do {
    candidate = `${randomCode(10)}${randomItem(SPECIAL)}9`;
  } while (candidate === realPassword);
  return candidate;
}
