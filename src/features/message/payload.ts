import * as z from 'zod';
import { TUNING } from '../../learning/tuning';
import { tokenize, unsupportedIn } from '../../morse/code';

const schema = z.object({ v: z.literal(1), t: z.string().min(1).max(TUNING.maxMessageLength) });

const toBase64Url = (s: string) => btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromBase64Url = (s: string) => atob(s.replaceAll('-', '+').replaceAll('_', '/'));

export const cleanMessage = (text: string) => tokenize(text).join('').replace(/\s+/g, ' ').trim();

export const encodeMessage = (text: string) => toBase64Url(JSON.stringify({ v: 1, t: cleanMessage(text) }));

/** The message, or null if the link is broken or has been tampered with. */
export function decodeMessage(payload: string): string | null {
  if (payload.length > 600 || !/^[\w-]+$/.test(payload)) return null;
  try {
    const r = schema.safeParse(JSON.parse(fromBase64Url(payload)));
    if (!r.success || unsupportedIn(r.data.t).length > 0) return null;
    return cleanMessage(r.data.t) || null;
  } catch {
    return null;
  }
}

export const messageLink = (text: string) =>
  `${window.location.href.split('#')[0]}#/m/${encodeMessage(text)}`;
