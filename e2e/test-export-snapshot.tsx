// Renders every sample template (plus the security fixtures) with the
// package's export renderer and exposes the HTML strings on window, so the
// spec can compare them byte-for-byte against snapshots taken before the
// display sanitiser was introduced. Export output must never be sanitised.
import EMPTY_EMAIL_MESSAGE from '../sample-templates/empty-email-message';
import ONE_TIME_PASSCODE from '../sample-templates/one-time-passcode';
import ORDER_ECOMMERCE from '../sample-templates/order-ecommerce';
import POST_METRICS_REPORT from '../sample-templates/post-metrics-report';
import RESERVATION_REMINDER from '../sample-templates/reservation-reminder';
import RESET_PASSWORD from '../sample-templates/reset-password';
import RESPOND_TO_MESSAGE from '../sample-templates/respond-to-message';
import SUBSCRIPTION_RECEIPT from '../sample-templates/subscription-receipt';
import WELCOME from '../sample-templates/welcome';
import { renderToStaticMarkup } from '../src/email-builder';

import { HOSTILE_DOCUMENT, LEGIT_ONLY_DOCUMENT } from './fixtures/security-templates';

const DOCUMENTS: Record<string, unknown> = {
  'empty-email-message': EMPTY_EMAIL_MESSAGE,
  'one-time-passcode': ONE_TIME_PASSCODE,
  'order-ecommerce': ORDER_ECOMMERCE,
  'post-metrics-report': POST_METRICS_REPORT,
  'reservation-reminder': RESERVATION_REMINDER,
  'reset-password': RESET_PASSWORD,
  'respond-to-message': RESPOND_TO_MESSAGE,
  'subscription-receipt': SUBSCRIPTION_RECEIPT,
  welcome: WELCOME,
  'security-hostile': HOSTILE_DOCUMENT,
  'security-legit': LEGIT_ONLY_DOCUMENT,
};

const out: Record<string, string> = {};
for (const [name, doc] of Object.entries(DOCUMENTS)) {
  out[name] = renderToStaticMarkup(doc as Record<string, never>, { rootBlockId: 'root' });
}
(window as unknown as { __exports: Record<string, string> }).__exports = out;
