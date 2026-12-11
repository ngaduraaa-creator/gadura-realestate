/*
 * New York taxes at a home closing, and FHA insurance rates, kept in one place
 * for every calculator on this site.
 *
 * Covers a condo, a co-op, or a house for one to three families.
 * Checked December 11, 2026 against the official texts:
 *   Mortgage recording tax   NYS Form MT-15 (1/25), Tables 1 and 4; Tax Law 253(1-a)
 *   Mansion, state transfer  NYS Form TP-584-NYC-I (8/25); Tax Law 1402-a
 *   City transfer tax        NYC Department of Finance, Real Property Transfer Tax
 *   FHA insurance            HUD Handbook 4000.1, Appendix 1.0 (Mortgagee Letter 2023-05)
 */
(function (root) {
  'use strict';

  // New York City: the buyer's mansion tax, state and city parts together.
  // The rate applies to the whole price, not only to the part above the line.
  var CITY_MANSION_RATES = [
    [25000000, 0.039], [20000000, 0.0375], [15000000, 0.035], [10000000, 0.0325],
    [5000000, 0.0225], [3000000, 0.015], [2000000, 0.0125], [1000000, 0.01]
  ];
  var FHA_LOAN_LINE = 726200;

  // Reads "$1,250,000", "725k", "1.5 million", "5%" and "5,5" as people type them. Anything else counts as 0.
  function amount(value) {
    var text = String(value === undefined || value === null ? '' : value).toLowerCase()
      .replace(/[$%\s]|dollars?|usd|percent/g, '').replace(/,(\d{1,2})$/, '.$1').replace(/,/g, '');
    var parts = /^([\d.]+(?:e\+?\d+)?)(k|thousand|m|mil|million)?$/.exec(text);
    var n = parts ? Number(parts[1]) * (!parts[2] ? 1 : /^[kt]/.test(parts[2]) ? 1000 : 1000000) : 0;
    return isFinite(n) && n > 0 ? n : 0;
  }

  function inCity(place) { return place === 'nyc'; }

  // Paid by the buyer. Outside the city it stays at 1% at any price of $1 million or more.
  function mansionRate(price, place) {
    if (price < 1000000) return 0;
    if (!inCity(place)) return 0.01;
    for (var i = 0; i < CITY_MANSION_RATES.length; i++) {
      if (price >= CITY_MANSION_RATES[i][0]) return CITY_MANSION_RATES[i][1];
    }
    return 0;
  }

  // The borrower's share. On a home with six units or fewer the lender pays another 0.25%.
  // A co-op loan is not a mortgage on real property, so there is no recording tax.
  // One- and two-family homes pay $30 less than this.
  function recordingRate(loan, place, type) {
    if (!(loan > 0) || type === 'coop') return 0;
    if (!inCity(place)) return 0.008;
    return loan >= 500000 ? 0.01925 : 0.018;
  }

  // Paid by the seller, on the full price.
  function cityTransferRate(price, place) {
    if (!inCity(place)) return 0;
    return price > 500000 ? 0.01425 : 0.01;
  }
  function stateTransferRate(price, place) {
    return inCity(place) && price >= 3000000 ? 0.0065 : 0.004;
  }

  // FHA yearly insurance. share = loan divided by price, term in years (30 if left out).
  function fhaAnnualRate(loan, share, term) {
    var big = loan > FHA_LOAN_LINE;
    if (term && term <= 15) {
      if (share > 0.9) return big ? 0.0065 : 0.004;
      return big && share > 0.78 ? 0.004 : 0.0015;
    }
    if (share > 0.95) return big ? 0.0075 : 0.0055;
    return big ? 0.007 : 0.005;
  }

  // Title insurance is not a tax. This is our planning figure, not a quote. A co-op has none.
  function titleEstimate(price, loan, type) {
    if (type === 'coop') return 0;
    return price * (loan > 0 ? 0.005 : 0.004);
  }

  // The buyer's other costs. These are our planning figures, not quotes or official fees, in this
  // order: attorney, lender fees, inspection, appraisal, and the county's recording fees, which
  // are higher in Nassau and Suffolk. Every calculator uses this list, so their totals agree.
  function feeEstimates(loan, place, type) {
    var hasLoan = loan > 0, coop = type === 'coop';
    return [
      ['Attorney (estimate)', 2500],
      ['Lender fees (estimate, 1% of the loan)', hasLoan ? loan * 0.01 : 0],
      ['Inspection (estimate)', 700],
      ['Appraisal (estimate)', hasLoan ? 600 : 0],
      ['Recording fees (estimate)', coop ? 0 : inCity(place) ? (hasLoan ? 600 : 350) : (hasLoan ? 1500 : 800)]
    ];
  }
  function feeTotal(loan, place, type) {
    return feeEstimates(loan, place, type).reduce(function (total, row) { return total + row[1]; }, 0);
  }

  var api = {
    amount: amount,
    feeEstimates: feeEstimates,
    feeTotal: feeTotal,
    mansionRate: mansionRate,
    recordingRate: recordingRate,
    cityTransferRate: cityTransferRate,
    stateTransferRate: stateTransferRate,
    fhaAnnualRate: fhaAnnualRate,
    titleEstimate: titleEstimate,
    FHA_UPFRONT_RATE: 0.0175
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NYClosingTaxes = api;
})(this);
