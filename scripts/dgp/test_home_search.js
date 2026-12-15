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
const HOMES = '&pt[]=1&pt[]=7';
const queens = '&ccz=county&county[]=392', brooklyn = '&ccz=county&county[]=2354';
const street = (text, area) => M + '?aw_address=' + encodeURIComponent(text) + (area || '') + HOMES;
const house = (text, area) => M + '?aw_address=' + encodeURIComponent(text) + (area || '');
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
  ['10556 Liberty Ave', 'buy', house('liberty av')],
  ['Richmond Hill', 'rent', M + '?ccz=zipcode&zipcode[]=11418&zipcode[]=11419' + RENT],
  ['St. Albans', 'buy', M + '?ccz=zipcode&zipcode[]=11412' + BUY],
  ['Queens', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['Queens, NY', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['Long Island', 'buy', M + '?ccz=county&county[]=205&county[]=175' + BUY],
  ['Astoria, Queens', 'buy', M + '?ccz=city&city[]=1872' + BUY],
  ['1076812', 'buy', M + '?csv_listingID=1076812'],
  ['MLS# 1076812', 'buy', M + '?csv_listingID=1076812'],
  ['8554 106th Street, Richmond Hill', 'buy', house('106th st', '&ccz=zipcode&zipcode[]=11418&zipcode[]=11419')],
  ['106-09 101st Ave', 'buy', house('101st av', queens)],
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
  ['8554 106th St Richmond Hill NY 11418', 'buy', house('106th st', '&ccz=zipcode&zipcode[]=11418')],
  ['85-54 106th Street', 'buy', house('106th st', queens)],
  ['85-54 106th Street, Richmond Hill, NY 11418', 'buy', house('106th st', '&ccz=zipcode&zipcode[]=11418')],
  ['190-10 Linden Blvd St Albans', 'buy', house('linden b', '&ccz=zipcode&zipcode[]=11412')],
  ['Apt 5, 106-09 101st Ave', 'buy', house('101st av', queens)],
  ['Jamaica Ave', 'buy', street('jamaica av')],
  ['1200 Avenue U', 'buy', house('avenue u')],
  ['123 Main St, Brooklyn, NY', 'buy', house('123 main st', brooklyn)],
  ['Flatbush Avenue, Brooklyn', 'buy', street('flatbush av', brooklyn)],
  ['1500 Grand Concourse Bronx', 'buy', house('grand conc', '&ccz=city&city[]=5815')],
  ['55 Victory Blvd, Staten Island', 'buy', house('55 victory b', '&ccz=city&city[]=44537')],
  ['8554 106 St', 'buy', house('106th st')],
  ['85-54 106 St', 'buy', house('106th st', queens)],
  ['101 Ave', 'buy', street('101st av')],
  ['103 Ave, Ozone Park', 'buy', street('103rd av', '&ccz=city&city[]=35080')],
  ['112 St', 'buy', street('112th st')],
  ['1 Court Square', 'buy', house('1 court square')],
  ['1200 Ave U, Brooklyn', 'buy', house('avenue u', brooklyn)],
  ['house on Liberty Ave', 'buy', street('liberty av')],
  ['3 bedroom house on 101st Ave', 'buy', street('101st av')],
  ['Main St & Roosevelt Ave, Flushing', 'buy', street('main st', '&' + url('Flushing', 'buy').split('?')[1].split(HOMES)[0])],
  ['Bay Terrace, Staten Island', 'buy', zips(10306)],
  ['East 45th Street, Brooklyn', 'buy', street('e 45th st', brooklyn)],
  ['West End Ave', 'buy', street('west end av')],
  ['Main St and Roosevelt', 'buy', street('main st')],
  ['100 Main St #4, Port Washington, NY 11050', 'buy', house('100 main st', '&ccz=zipcode&zipcode[]=11050')],
  ['58 St Marks Ave, Brooklyn', 'buy', house('58 st marks av', brooklyn)],
  ['600 St Johns Pl, Brooklyn', 'buy', house('600 st johns pl', brooklyn)],
  ['12 Miller Place', 'buy', house('12 miller pl')],
  ['11416 two family', 'buy', zips(11416)],
  ['11801 two family', 'buy', zips(11801)],
  ['11706 bayshore', 'buy', zips(11706)],
  ['11416 new construction', 'buy', zips(11416)],
  ['11416 apartments with terrace', 'buy', zips(11416)],
  ['11416 a nice place', 'buy', zips(11416)],
  ['Broadway in Franklin Square', 'buy', url('Broadway, Franklin Square', 'buy')],
  ['11375 one bedroom', 'rent', url('11375', 'rent')],
  ['10701 liberty', 'buy', zips(10701)],
  ['Main St & Flushing', 'buy', url('Main St, Flushing', 'buy')],
  ['Jamaica Ave at Richmond Hill', 'buy', url('Jamaica Ave, Richmond Hill', 'buy')],
  ['Queens Blvd and Forest Hills', 'buy', url('Queens Blvd, Forest Hills', 'buy')],
  ['Fulton St and Bedford', 'buy', url('Fulton St', 'buy')],
  ['Eastern Pkwy and Albany', 'rent', url('Eastern Pkwy', 'rent')],
  ['Church Ave and Coney Island', 'buy', url('Church Ave', 'buy')],
  ['Fulton St & Nassau', 'buy', url('Fulton St', 'buy')],
  ['Bedford Ave and Flushing', 'buy', url('Bedford Ave', 'buy')],
  ['Main St and Roosevelt Flushing', 'buy', url('Main St, Flushing', 'buy')],
  ['Beach 116th St at Rockaway Park', 'buy', url('Beach 116th St, Rockaway Park', 'buy')],
  ['Jamaica Ave and Jamaica Estates', 'buy', url('Jamaica Ave, Jamaica Estates', 'buy')],
  ['Main St and 11354', 'buy', url('Main St 11354', 'buy')],
['100 A St, Central Islip', 'buy', house('100 a st', url('100 B St, Central Islip', 'buy').match(/&ccz=.*$/)[0])],
  ['101st Ave a nice house', 'buy', url('101st Ave', 'buy')],
  ['Liberty Ave a 2 family house', 'buy', url('Liberty Ave', 'buy')],
  ['home court st brooklyn', 'buy', url('Court St, Brooklyn', 'buy')],
  ['house with garage Liberty Ave Ozone Park', 'buy', url('Liberty Ave, Ozone Park', 'buy')],
  ['condo with terrace and pool Queens Blvd Forest Hills', 'buy', url('Queens Blvd, Forest Hills', 'buy')],
  ['apt 2F 123 Jamaica Avenue', 'buy', url('123 Jamaica Avenue', 'buy')],
  ['Queens, Nassau and Suffolk, NY', 'buy', url('Queens, Nassau, Suffolk', 'buy')],
  ['Queens NY, Nassau', 'buy', url('Queens, Nassau', 'buy')],
  ['Nassau County-Suffolk County', 'buy', url('Nassau, Suffolk', 'buy')],
  ['Brooklyn, Queens, Long Island', 'buy', url('Brooklyn, Queens, Nassau, Suffolk', 'buy')],
  ['Queens, Long Island', 'buy', url('Queens, Nassau, Suffolk', 'buy')],
  ['Park Lane South, Richmond Hill', 'buy', house('park l', url('Richmond Hill', 'buy').match(/&?(ccz=.*)&a_prop/)[1].replace(/^/, '&'))],
  ['Liberty Ave South Ozone Park', 'buy', url('Liberty Ave, South Ozone Park', 'buy')],
  ['Hillside & Parsons Blvd', 'buy', url('Parsons Blvd', 'buy')],
  ['Northern and Bell Blvd Bayside', 'buy', url('Bell Blvd, Bayside', 'buy')],
  ['Hillside/168th St Jamaica', 'buy', url('168th St, Jamaica', 'buy')],
  ['corner of Liberty Ave and Lefferts Blvd', 'buy', url('Liberty Ave', 'buy')],
  ['corner house Liberty Ave', 'buy', url('Liberty Ave', 'buy')],
  ['between Liberty Ave and 101 Ave', 'buy', url('Liberty Ave', 'buy')],
  ['Liberty Ave and Lefferts, New York, NY', 'buy', url('Liberty Ave', 'buy')],
  ['Main St & South Floral Park', 'buy', url('Main St', 'buy')],
  ['Queens, Nassau with garage', 'buy', url('Queens, Nassau', 'buy')],
  ['Queens, Nassau 3 bedroom', 'buy', url('Queens, Nassau', 'buy')],
  ['Nassau, Suffolk under 700k', 'buy', url('Nassau, Suffolk', 'buy')],
  ['Queens and Long Island homes under $500,000', 'buy', url('Queens, Nassau, Suffolk', 'buy')],
  ['Queens, Bronx', 'buy', url('Queens and Bronx', 'buy')],
  ['Queens Blvd and Woodhaven', 'buy', url('Queens Blvd', 'buy')],
  ['100 Avenue A', 'buy', house('100 avenue a')],
  ['Home St Bronx', 'buy', url('Home St, Bronx', 'buy')],
  ['co-op city homes', 'buy', zips(10475)],
  // Places whose names contain a street word
  ['homes in Franklin Square', 'buy', url('Franklin Square', 'buy')],
  ['Franklin Square, NY 11010', 'buy', zips(11010)],
  ['3 bedroom Carle Place', 'buy', url('Carle Place', 'buy')],
  ['Elmont and Franklin Square', 'buy', M + '?ccz=city&city[]=14473&city[]=16915' + BUY],
  ['3 bedroom St Albans', 'buy', zips(11412)],
  ['house for sale St. Albans NY', 'buy', zips(11412)],
  ['apartment with terrace Astoria', 'buy', city(1872)],
  ['homes in Bed Stuy', 'buy', url('Bed Stuy', 'buy')],
  ['Bath Beach condos', 'buy', url('Bath Beach', 'buy')],
  ['a place in Queens', 'buy', M + '?ccz=county&county[]=392' + BUY],
  ['homes in Astoria Queens', 'buy', city(1872)],
  ['houses for sale Howard Beach, Queens, NY', 'buy', city(21989)],
  ['homes in Bay Ridge Brooklyn', 'buy', zips(11209)],
  // More than one place, or words after the place
  ['Queens, Nassau', 'buy', M + '?ccz=county&county[]=392&county[]=205' + BUY],
  ['Queens, Nassau, Suffolk', 'buy', M + '?ccz=county&county[]=392&county[]=205&county[]=175' + BUY],
  ['Queens, Nassau, and Suffolk', 'buy', url('Queens, Nassau, Suffolk', 'buy')],
  ['homes in Queens, Nassau and Suffolk', 'buy', url('Queens, Nassau, Suffolk', 'buy')],
  ['Queens, Brooklyn and Long Island', 'buy', url('Queens, Brooklyn, Nassau, Suffolk', 'buy')],
  ['Nassau, Long Island', 'buy', M + '?ccz=county&county[]=205' + BUY],
  ['Queens and Brooklyn', 'buy', M + '?ccz=county&county[]=392&county[]=2354' + BUY],
  ['Queens & Long Island', 'buy', M + '?ccz=county&county[]=392&county[]=205&county[]=175' + BUY],
  ['Astoria and Brooklyn', 'buy', ADV],
  ['Woodbury', 'buy', M + '?ccz=city&city[]=52501&city[]=52500' + BUY],
  ['Ozone Park homes for sale', 'buy', city(35080)],
  ['Astoria condos', 'buy', city(1872)],
  ['Forest Hills, NY, United States', 'buy', url('Forest Hills', 'buy')],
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
for (const part of ['1', '11418 ', 'and ', 'with ', 'with 1 ', 'with a, ', 'st ', 'ave a ', ', ', '& ', '/', 'under 1', 'south ', 'queens ', '-', '# ', 'apt 1 ']) {
  for (const lead of ['', 'house with ', 'Main St and ', 'under $']) url(lead + part.repeat(120), 'buy');
}
assert(Date.now() - began < 400, 'long input is slow');
let bad = 0;
for (const [q, mode, want] of cases) {
  try { assert.strictEqual(url(q, mode), want); } catch (e) { bad++; console.error(`FAIL ${JSON.stringify(q)}\n  got  ${url(q, mode)}\n  want ${want}`); }
}
console.log(bad ? `FAIL: ${bad} of ${cases.length}` : `PASS: ${cases.length} searches`);
assert(!/[|]/.test(cases.map(([q, m]) => url(q, m)).join('')), 'two codes sent as one');
assert.strictEqual(url('Jamaica Ave', 'rent'), M + '?aw_address=jamaica%20av&pt=5');
process.exit(bad ? 1 : 0);
