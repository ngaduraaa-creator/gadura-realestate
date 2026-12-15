#!/usr/bin/env node
// Unit test for js/home-search.js: what a visitor types -> a link the live search understands.
'use strict';
const assert = require('assert');
const { url } = require('../../js/home-search.js');
const M = 'https://homes.gadurarealestate.com/idx/results/listings';
const MAP = 'https://homes.gadurarealestate.com/idx/map/mapsearch';
const BUY = '&pt[]=1&pt[]=7&a_propStatus[]=Active&srt=newest';
const RENT = '&pt=5&a_propStatus[]=Active&srt=newest';
const ADV = 'https://homes.gadurarealestate.com/idx/search/advanced';
const zips = (...z) => M + '?ccz=zipcode' + z.map((x) => '&zipcode[]=' + x).join('') + BUY;
const city = (c) => M + '?ccz=city&city[]=' + c + BUY;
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
  ['10556 Liberty Ave', 'buy', M + '?aw_address=10556%20liberty%20av'],
  ['Richmond Hill', 'rent', M + '?ccz=zipcode&zipcode[]=11418&zipcode[]=11419' + RENT],
  ['St. Albans', 'buy', M + '?ccz=zipcode&zipcode[]=11412' + BUY],
  ['Queens', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['Queens, NY', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['Long Island', 'buy', M + '?ccz=county&county[]=205&county[]=175' + BUY],
  ['Astoria, Queens', 'buy', M + '?ccz=city&city[]=1872' + BUY],
  ['1076812', 'buy', M + '?csv_listingID=1076812'],
  ['MLS# 1076812', 'buy', M + '?csv_listingID=1076812'],
  ['8554 106th Street, Richmond Hill', 'buy', M + '?aw_address=8554%20106th%20st'],
  ['106-09 101st Ave', 'buy', M + '?aw_address=101st%20av&ccz=county&county[]=392'],
  ['Atlantis', 'buy', 'https://homes.gadurarealestate.com/idx/search/advanced'],
  ['constructor', 'buy', 'https://homes.gadurarealestate.com/idx/search/advanced'],
  // Same name, different place
  ['Red Hook, Brooklyn', 'buy', zips(11231)],
  ['Red Hook', 'buy', zips(11231)],
  ['Inwood', 'buy', city(22668)],
  ['Inwood, Manhattan', 'buy', zips(10034, 10040)],
  ['Wakefield, Bronx', 'buy', zips(10466)],
  ['Sunnyside, Staten Island', 'buy', zips(10301)],
  ['Sunnyside, Queens', 'buy', city(45361)],
  ['Astoria, Brooklyn', 'buy', M + '?ccz=county&county[]=2354' + BUY],
  ['East New York', 'buy', zips(11207, 11208)],
  ['Manhattan', 'buy', city(32734)],
  // Short and hyphenated spellings
  ['S. Ozone Park', 'buy', city(43784)],
  ['S. Richmond Hill', 'buy', zips(11419)],
  ['Jackson Hts', 'buy', url('Jackson Heights', 'buy')],
  ['Ozone Park, NY, USA', 'buy', city(35080)],
  ['Jamaica Queens', 'buy', url('Jamaica', 'buy')],
  ['Bed-Stuy', 'buy', zips(11221, 11233)],
  ['LIC', 'buy', zips(11101)],
  // Street addresses
  ['8554 106th St Richmond Hill NY 11418', 'buy', M + '?aw_address=8554%20106th%20st'],
  ['85-54 106th Street', 'buy', M + '?aw_address=106th%20st&ccz=county&county[]=392'],
  ['85-54 106th Street, Richmond Hill, NY 11418', 'buy', M + '?aw_address=106th%20st&ccz=zipcode&zipcode[]=11418'],
  ['190-10 Linden Blvd St Albans', 'buy', M + '?aw_address=linden%20b&ccz=zipcode&zipcode[]=11412'],
  ['Apt 5, 106-09 101st Ave', 'buy', M + '?aw_address=101st%20av&ccz=county&county[]=392'],
  ['Jamaica Ave', 'buy', M + '?aw_address=jamaica%20av'],
  ['1200 Avenue U', 'buy', M + '?aw_address=1200%20avenue%20u'],
  // Not an address
  ['3 bedroom Ozone Park', 'buy', city(35080)],
  ['2 family house', 'buy', ADV],
  ['under $500,000', 'buy', ADV],
  ['zip 11416', 'buy', zips(11416)],
  ['11416-1234', 'buy', zips(11416)],
  ['Ozone Park 11416 2 family', 'buy', zips(11416)],
  ['homes for sale in Elmont', 'buy', url('Elmont', 'buy')],
  // MLS numbers
  ['MLS#: 1076812', 'buy', M + '?csv_listingID=1076812'],
  ['MLS ID 1076812', 'buy', M + '?csv_listingID=1076812'],
  ['#1076812', 'buy', M + '?csv_listingID=1076812'],
  ['KEY1076812', 'buy', M + '?csv_listingID=1076812'],
];
assert(url('Jackson Heights', 'buy') !== ADV && url('Jamaica', 'buy') !== ADV && url('Elmont', 'buy') !== ADV);
const began = Date.now();
url(','.repeat(5000) + 'x', 'buy'); url('a '.repeat(5000), 'buy'); url('\ud800', 'buy');
assert(Date.now() - began < 200, 'long input is slow');
let bad = 0;
for (const [q, mode, want] of cases) {
  try { assert.strictEqual(url(q, mode), want); } catch (e) { bad++; console.error(`FAIL ${JSON.stringify(q)}\n  got  ${url(q, mode)}\n  want ${want}`); }
}
console.log(bad ? `FAIL: ${bad} of ${cases.length}` : `PASS: ${cases.length} searches`);
process.exit(bad ? 1 : 0);
