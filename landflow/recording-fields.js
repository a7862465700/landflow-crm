// Recorded deed of trust fields shared by the loan form and the assignment merge.
// Dates are formatted by the caller so {dot_date} and {recording_date} match {inv_date}.
// Empty values stay blank. dot_date never falls back to orig_date.
// Book and page are the loan columns. vault_files.book_page is not read.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.RecordingFields = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const INSTRUMENT_MAX = 64;
  const BOOK_MAX = 32;
  const PAGE_MAX = 32;

  function text(value, max) {
    if (value == null) return '';
    return String(value).trim().slice(0, max);
  }

  function hasValue(value) {
    if (value == null) return false;
    if (value instanceof Date) return !isNaN(value.getTime());
    return String(value).trim() !== '';
  }

  function mergeFields(loan, formatDate) {
    if (typeof formatDate !== 'function') {
      throw new TypeError('formatDate is required');
    }
    const row = loan || {};
    function date(value) {
      return hasValue(value) ? formatDate(value) : '';
    }
    return {
      dot_date: date(row.dot_date),
      recording_date: date(row.recording_date),
      instrument_number: text(row.instrument_number, INSTRUMENT_MAX),
      recording_book: text(row.recording_book, BOOK_MAX),
      recording_page: text(row.recording_page, PAGE_MAX),
    };
  }

  function columnsFromForm(input) {
    const row = input || {};
    function date(value) {
      const trimmed = value == null ? '' : String(value).trim();
      return trimmed || null;
    }
    return {
      dot_date: date(row.dot_date),
      recording_date: date(row.recording_date),
      instrument_number: text(row.instrument_number, INSTRUMENT_MAX),
      recording_book: text(row.recording_book, BOOK_MAX),
      recording_page: text(row.recording_page, PAGE_MAX),
    };
  }

  return {
    INSTRUMENT_MAX: INSTRUMENT_MAX,
    BOOK_MAX: BOOK_MAX,
    PAGE_MAX: PAGE_MAX,
    mergeFields: mergeFields,
    columnsFromForm: columnsFromForm,
  };
});
