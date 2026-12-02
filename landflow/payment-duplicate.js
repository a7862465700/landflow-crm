// Decides whether recording a payment would repeat one already stored.
// A double-click or an immediate retry of the same loan, amount, date, and
// source is a true duplicate and is skipped. Any other same-month amount,
// including a Hickory payment or a remainder that equals an earlier partial,
// asks the user before a second row is written.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PaymentDuplicate = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const RETRY_MS = 15000;

  function sourceLabel(source) {
    if (source === 'landflow' || source == null || source === '') return 'LandFlow';
    if (source === 'hsf-admin' || source === 'stripe-ach' || source === 'autopay' || source === 'manual') {
      return 'Hickory';
    }
    return String(source);
  }

  function sameAmount(a, b) {
    return Math.abs(Number(a) - Number(b)) < 0.005;
  }

  function dayOf(date) {
    return String(date || '').slice(0, 10);
  }

  function monthOf(date) {
    return String(date || '').slice(0, 7);
  }

  function formatDate(date) {
    const [y, m, d] = dayOf(date).split('-').map(Number);
    if (!y || !m || !d) return String(date || '');
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function formatMoney(amount) {
    return '$' + (Number(amount) || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function decide(existing, row, nowMs) {
    const matches = (existing || []).filter((payment) =>
      payment.loan_id === row.loan_id &&
      monthOf(payment.date) === monthOf(row.date) &&
      sameAmount(payment.amount, row.amount)
    );
    if (!matches.length) return { action: 'insert' };

    const now = Number(nowMs) || Date.now();
    const retry = matches.find((payment) => {
      if ((payment.source || 'landflow') !== (row.source || 'landflow')) return false;
      if (dayOf(payment.date) !== dayOf(row.date)) return false;
      if (!payment.created_at) return false;
      const age = Math.abs(now - new Date(payment.created_at).getTime());
      return age <= RETRY_MS;
    });
    if (retry) return { action: 'skip', match: retry };

    const match = matches.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    return {
      action: 'confirm',
      match: {
        amount: Number(row.amount),
        date: dayOf(match.date),
        source: match.source || 'landflow',
        sourceLabel: sourceLabel(match.source),
      },
    };
  }

  function confirmMessage(match) {
    return 'A ' + formatMoney(match.amount) +
      ' payment was already posted this month on ' + formatDate(match.date) +
      ' from ' + match.sourceLabel + '. Post another?';
  }

  return {
    RETRY_MS: RETRY_MS,
    sourceLabel: sourceLabel,
    decide: decide,
    confirmMessage: confirmMessage,
  };
});
