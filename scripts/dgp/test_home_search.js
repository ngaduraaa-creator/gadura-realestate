#!/usr/bin/env node
// Unit test for js/home-search.js: what a visitor types -> a link the live search understands.
'use strict';
const assert = require('assert');
const { url } = require('../../js/home-search.js');
const M = 'https://homes.gadurarealestate.com/idx/results/listings';
const MAP = 'https://homes.gadurarealestate.com/idx/map/mapsearch';
const BUY = '&pt[]=1&pt[]=7&a_propStatus[]=Active&srt=newest';
const RENT = '&pt=5&a_propStatus[]=Active&srt=newest';
const cases = [
  ['', 'buy', MAP],
  ['', 'rent', M + '?' + RENT.slice(1)],
  ['11416', 'buy', M + '?ccz=zipcode&zipcode[]=11416' + BUY],
  ['11416, 11417', 'buy', M + '?ccz=zipcode&zipcode[]=11416&zipcode[]=11417' + BUY],
  ['Ozone Park', 'buy', M + '?ccz=city&city[]=35080' + BUY],
  ['  ozone   park, NY ', 'buy', M + '?ccz=city&city[]=35080' + BUY],
  ['Ozone Park, NY 11416', 'buy', M + '?ccz=zipcode&zipcode[]=11416' + BUY],
  ['11416 Ozone Park', 'buy', M + '?ccz=zipcode&zipcode[]=11416' + BUY],
  ['NY 11416', 'buy', M + '?ccz=zipcode&zipcode[]=11416' + BUY],
  ['10556 Liberty Ave', 'buy', M + '?aw_address=10556%20Liberty%20Ave'],
  ['Richmond Hill', 'rent', M + '?ccz=zipcode&zipcode[]=11418&zipcode[]=11419' + RENT],
  ['St. Albans', 'buy', M + '?ccz=zipcode&zipcode[]=11412' + BUY],
  ['Queens', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['Queens, NY', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['Long Island', 'buy', M + '?ccz=county&county[]=205&county[]=175' + BUY],
  ['Astoria, Queens', 'buy', M + '?ccz=city&city[]=1872' + BUY],
  ['1076812', 'buy', M + '?csv_listingID=1076812'],
  ['MLS# 1076812', 'buy', M + '?csv_listingID=1076812'],
  ['8554 106th Street, Richmond Hill', 'buy', M + '?aw_address=8554%20106th%20Street'],
  ['106-09 101st Ave', 'buy', M + '?aw_address=106-09%20101st%20Ave'],
  ['Atlantis', 'buy', 'https://homes.gadurarealestate.com/idx/search/advanced'],
  ['constructor', 'buy', 'https://homes.gadurarealestate.com/idx/search/advanced'],
];
let bad = 0;
for (const [q, mode, want] of cases) {
  try { assert.strictEqual(url(q, mode), want); } catch (e) { bad++; console.error(`FAIL ${JSON.stringify(q)}\n  got  ${url(q, mode)}\n  want ${want}`); }
}
console.log(bad ? `FAIL: ${bad} of ${cases.length}` : `PASS: ${cases.length} searches`);
process.exit(bad ? 1 : 0);
