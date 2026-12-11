#!/usr/bin/env node
/*
 * Checks js/closing-taxes.js against amounts worked out by hand from the official
 * tables, and checks that no calculator keeps its own copy of the rates.
 *   node scripts/test_closing_taxes.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const tax = require(path.join(root, 'js', 'closing-taxes.js'));

let failed = 0;
function same(what, got, want) {
  if (Math.abs(got - want) < 0.005) return;
  failed += 1;
  console.log(`FAIL ${what}: got ${got}, want ${want}`);
}
const mansion = (p, place) => p * tax.mansionRate(p, place);
const recording = (l, place, type) => l * tax.recordingRate(l, place, type);
const city = (p, place) => p * tax.cityTransferRate(p, place);
const state = (p, place) => p * tax.stateTransferRate(p, place);

// Mansion tax: nothing below $1 million, tiers in the city, 1% everywhere else.
same('mansion 999,999 city', mansion(999999, 'nyc'), 0);
[[1000000, 10000], [1999999, 19999.99], [2000000, 25000], [3000000, 45000], [5000000, 112500],
  [10000000, 325000], [15000000, 525000], [20000000, 750000], [25000000, 975000]]
  .forEach(([p, want]) => same(`mansion ${p} city`, mansion(p, 'nyc'), want));
same('mansion 999,999 Long Island', mansion(999999, 'li'), 0);
same('mansion 2,000,000 Long Island', mansion(2000000, 'li'), 20000);
same('mansion 5,000,000 Long Island', mansion(5000000, 'li'), 50000);

// Mortgage recording tax, borrower's share.
same('recording 499,999 city', recording(499999, 'nyc', 'house'), 8999.982);
same('recording 500,000 city', recording(500000, 'nyc', 'condo'), 9625);
same('recording 640,000 city', recording(640000, 'nyc', 'house'), 12320);
same('recording 640,000 Long Island', recording(640000, 'li', 'house'), 5120);
same('recording co-op city', recording(640000, 'nyc', 'coop'), 0);
same('recording co-op Long Island', recording(640000, 'li', 'coop'), 0);
same('recording cash', recording(0, 'nyc', 'house'), 0);

// Seller's transfer taxes.
same('city transfer 500,000', city(500000, 'nyc'), 5000);
same('city transfer 500,001', city(500001, 'nyc'), 7125.01425);
same('city transfer Long Island', city(800000, 'li'), 0);
same('state transfer 800,000', state(800000, 'nyc'), 3200);
same('state transfer 2,999,999 city', state(2999999, 'nyc'), 11999.996);
same('state transfer 3,000,000 city', state(3000000, 'nyc'), 19500);
same('state transfer 3,000,000 Long Island', state(3000000, 'li'), 12000);

// FHA yearly insurance.
same('FHA 699,625 at 96.5%', tax.fhaAnnualRate(699625, 0.965), 0.0055);
same('FHA 726,200 at 96.5%', tax.fhaAnnualRate(726200, 0.965), 0.0055);
same('FHA 726,201 at 96.5%', tax.fhaAnnualRate(726201, 0.965), 0.0075);
same('FHA 600,000 at 95%', tax.fhaAnnualRate(600000, 0.95), 0.005);
same('FHA 900,000 at 90%', tax.fhaAnnualRate(900000, 0.9), 0.007);
same('FHA 600,000 at 96.5%, 15 years', tax.fhaAnnualRate(600000, 0.965, 15), 0.004);
same('FHA 600,000 at 90%, 15 years', tax.fhaAnnualRate(600000, 0.9, 15), 0.0015);
same('FHA 900,000 at 96.5%, 15 years', tax.fhaAnnualRate(900000, 0.965, 15), 0.0065);
same('FHA 900,000 at 80%, 15 years', tax.fhaAnnualRate(900000, 0.8, 15), 0.004);
same('FHA 900,000 at 78%, 15 years', tax.fhaAnnualRate(900000, 0.78, 15), 0.0015);
same('FHA 600,000 at 96.5%, 20 years', tax.fhaAnnualRate(600000, 0.965, 20), 0.0055);

// Title insurance planning figure.
same('title with a loan', tax.titleEstimate(800000, 640000, 'house'), 4000);
same('title without a loan', tax.titleEstimate(800000, 0, 'condo'), 3200);
same('title co-op', tax.titleEstimate(800000, 640000, 'coop'), 0);

// Fee estimates shared by every calculator.
same('fees city with a loan', tax.feeTotal(640000, 'nyc', 'house'), 2500 + 6400 + 700 + 600 + 600);
same('fees Long Island with a loan', tax.feeTotal(640000, 'li', 'house'), 2500 + 6400 + 700 + 600 + 1500);
same('fees city cash', tax.feeTotal(0, 'nyc', 'condo'), 2500 + 700 + 350);
same('fees Long Island cash', tax.feeTotal(0, 'li', 'house'), 2500 + 700 + 800);
same('fees co-op with a loan', tax.feeTotal(500000, 'nyc', 'coop'), 2500 + 5000 + 700 + 600);

// What people type.
[['$1,250,000', 1250000], ['650000', 650000], ['', 0], [null, 0], ['abc', 0], ['-5', 0], [' 5 % ', 5],
  ['1.5 million', 1500000], ['1.5M', 1500000], ['725k', 725000], ['5,5', 5.5], ['1.500.000', 0], ['$725,000', 725000]]
  .forEach(([typed, want]) => same(`typed ${JSON.stringify(typed)}`, tax.amount(typed), want));

// One copy of the rates.
const folder = path.join(root, 'calculators');
fs.readdirSync(folder).filter((f) => f.endsWith('.html')).forEach((f) => {
  const html = fs.readFileSync(path.join(folder, f), 'utf8');
  const code = (html.match(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>[\s\S]*?<\/script>/g) || []).join('\n');
  const own = code.match(/0\.(?:01925|018|01425|0225|0325|0375|039|0055|0175|004)\b/g);
  if (own) { failed += 1; console.log(`FAIL calculators/${f} keeps its own rates: ${[...new Set(own)].join(', ')}`); }
  if (/NYClosingTaxes/.test(code) && !/<script src="\/js\/closing-taxes\.js"><\/script>/.test(html)) {
    failed += 1; console.log(`FAIL calculators/${f} uses the shared rates but does not load them`);
  }
});

console.log(failed ? `${failed} problem(s)` : 'PASS: closing taxes match the official tables');
process.exit(failed ? 1 : 0);
