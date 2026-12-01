// Assignment of Deed of Trust merge fields.
// Pure helpers so the document values can be tested without the page.
// The browser loads this file before the main script and reads AssignmentMerge.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AssignmentMerge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const STATE_BY_NAME = {
    alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA',
    colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA',
    hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA',
    kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
    massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO',
    montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
    'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND',
    ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI',
    'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
    vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV',
    wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC',
  };

  // vault_files has created_at and no updated_at or version column.
  // Newest created_at wins. A "revN" in the name breaks a tie only.
  const ASSIGNMENT_TEMPLATE = /assignment[_\s-]*of[_\s-]*dot/i;

  function text(value) {
    return String(value == null ? '' : value).trim();
  }

  function isRealYmd(value) {
    return !!parseYmd(value);
  }

  function parseYmd(value) {
    if (value instanceof Date) {
      if (isNaN(value.getTime())) return null;
      return { y: value.getFullYear(), m: value.getMonth() + 1, d: value.getDate() };
    }
    const s = text(value);
    if (!s || s === '—' || s === '-' || s === '–' || /^invalid date$/i.test(s)) return null;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  // Short date, or blank. Empty and unreadable values must not become a dash.
  function formatMergeDate(value) {
    const p = parseYmd(value);
    if (!p) return '';
    return MONTHS[p.m - 1] + ' ' + p.d + ', ' + p.y;
  }

  function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function formatNotaryDay(value) {
    const p = parseYmd(value);
    return p ? ordinal(p.d) : '';
  }

  function formatNotaryMonthYear(value) {
    const p = parseYmd(value);
    return p ? MONTHS_LONG[p.m - 1] + ', ' + p.y : '';
  }

  function formatCurrencyCents(value) {
    if (value == null || value === '') return '';
    const n = typeof value === 'number' ? value : Number(String(value).replace(/[$,]/g, ''));
    if (!Number.isFinite(n)) return '';
    const sign = n < 0 ? '-' : '';
    const parts = Math.abs(n).toFixed(2).split('.');
    const whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + '$' + whole + '.' + parts[1];
  }

  function splitPostalAddress(oneLine) {
    const empty = { line1: '', city: '', state: '', zip: '', csz: '' };
    let rest = text(oneLine).replace(/\s+/g, ' ');
    if (!rest) return empty;
    let zip = '';
    const zipMatch = rest.match(/^(.*?)(?:[,\s]+)(\d{5}(?:-\d{4})?)$/);
    if (zipMatch && text(zipMatch[1])) {
      rest = zipMatch[1].replace(/[,\s]+$/, '');
      zip = zipMatch[2];
    }
    let state = '';
    const two = rest.match(/^(.*?)(?:,\s*|\s+)([A-Za-z]{2})\.?$/);
    if (two && text(two[1])) {
      rest = two[1].replace(/[,\s]+$/, '');
      state = two[2].toUpperCase();
    } else {
      const nameMatch = rest.match(/^(.*?)(?:,\s*|\s+)([A-Za-z][A-Za-z .]+?)\.?$/);
      if (nameMatch && text(nameMatch[1])) {
        const code = STATE_BY_NAME[nameMatch[2].toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim()];
        if (code) {
          rest = nameMatch[1].replace(/[,\s]+$/, '');
          state = code;
        }
      }
    }
    let city = '';
    let line1 = rest;
    const comma = rest.lastIndexOf(',');
    if (comma >= 0) {
      line1 = rest.slice(0, comma).trim();
      city = rest.slice(comma + 1).trim();
    } else if ((state || zip) && rest.includes(' ')) {
      const parts = rest.split(' ');
      city = parts.pop();
      line1 = parts.join(' ');
    }
    const stateZip = [state, zip].filter(Boolean).join(' ');
    return {
      line1: line1.trim(),
      city: city,
      state: state,
      zip: zip,
      csz: [city, stateZip].filter(Boolean).join(', '),
    };
  }

  function recordingCounty(county) {
    const c = text(county);
    if (!c) return '';
    return c.replace(/^salin$/i, 'Saline').toUpperCase();
  }

  // Empty book and page stay blank so the template's underscore line remains.
  function bookOrPage(value) {
    return text(value);
  }

  // Drop a paragraph whose only text is {dot_full_legal} when that value is empty,
  // so the short legal description is not followed by a blank line.
  function omitEmptyDotFullLegal(zip, data) {
    if (!zip || text(data && data.dot_full_legal)) return false;
    const entry = zip.file('word/document.xml');
    if (!entry || !entry.asText) return false;
    const xml = entry.asText();
    const next = xml.replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, function (para) {
      const visible = para
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, '');
      return visible === '{dot_full_legal}' ? '' : para;
    });
    if (next === xml) return false;
    zip.file('word/document.xml', next);
    return true;
  }

  // PostgREST / Postgres names the missing column when a migration has not run.
  function unknownColumnName(error) {
    const msg = [error && error.message, error && error.details, error && error.hint]
      .filter(Boolean).join(' ');
    let match = msg.match(/Could not find the '([^']+)' column/i);
    if (match) return match[1];
    match = msg.match(/column "?([a-zA-Z0-9_]+)"? (?:of relation|does not exist)/i);
    if (match) return match[1];
    return '';
  }

  function cleanLegalDescription(legalDesc, parcel, acreage) {
    let body = String(legalDesc == null ? '' : legalDesc).replace(/\r/g, '').trim();
    body = body.replace(/^[^A-Za-z0-9]+/, '');
    body = body.replace(/^county\s+of\s+.+?,\s*state\s+of\s+[^:]+:\s*(?:parcel\s*(?:no\.?|number|#)?\s*)?[A-Za-z0-9-]+\s*/i, '');
    body = body.replace(/^[^A-Za-z0-9]+/, '').trim();
    const parcelText = text(parcel);
    const withoutLabel = body.replace(/^parcel\s*(?:no\.?|number|#)?\s*/i, '').trim();
    if (!body || (parcelText && (body === parcelText || withoutLabel === parcelText))) return '';
    // "Acreage: 0" is a placeholder on the COSL line. Drop that zero. Keep a
    // real figure such as "Acreage: 0.27". Also drop a bare "Acreage:" when
    // the loan has no acreage.
    body = body.replace(/\bAcreage:\s*0(?:\.0+)?(?!\d)(?!\.\d)\s*/gi, '');
    const acres = Number(acreage);
    const acreageMissing = acreage == null || acreage === '' || !Number.isFinite(acres) || acres === 0;
    if (acreageMissing) body = body.replace(/\bAcreage:\s*(?=\s|$)/gi, '');
    return body.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
  }

  function sameParty(a, b) {
    const key = (name) => text(name)
      .toLowerCase()
      .replace(/[.,]/g, '')
      .replace(/\b(l\.?l\.?c|inc|incorporated|corp|corporation|co|company|ltd)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const left = key(a);
    const right = key(b);
    if (!left || !right) return false;
    return left === right;
  }

  // Warns only. The borrower / DOT grantor is left exactly as stored.
  function titleMismatchWarning(loan) {
    const buyer = text(loan && loan.borrower);
    const company = text(loan && loan.buyer_company);
    const titled = text(loan && loan.titled_owner);
    const other = titled || company;
    const label = titled ? 'Titled owner' : 'Buyer company';
    if (!buyer || !other || sameParty(buyer, other)) return '';
    return label + ' is ' + other + '. The DOT grantor stays the buyer, ' + buyer +
      '. These names differ — confirm who is on title before recording. The borrower was not changed.';
  }

  function selectNewestAssignmentTemplate(files) {
    const matches = (files || []).filter(function (file) {
      return file && file.cat_id === 'template' && ASSIGNMENT_TEMPLATE.test(file.name || '');
    });
    function stamp(file) {
      const raw = file.updated_at || file.created_at || '';
      const t = Date.parse(raw);
      return Number.isFinite(t) ? t : 0;
    }
    function rev(file) {
      const match = /(?:^|[_\s-])rev(?:ision)?[_\s-]*(\d+)/i.exec(file.name || '');
      return match ? Number(match[1]) : 0;
    }
    matches.sort(function (a, b) {
      const byDate = stamp(b) - stamp(a);
      if (byDate) return byDate;
      return rev(b) - rev(a);
    });
    return matches[0] || null;
  }

  function limitText(value, max) {
    const s = text(value);
    if (s.length > max) return { error: 'Keep this to ' + max + ' characters.' };
    return { value: s };
  }

  function assignmentInputError(fields) {
    const src = fields || {};
    const dates = [
      ['dot_date', 'DOT date'],
      ['note_date', 'Note date'],
      ['recording_date', 'Recording date'],
      ['notary_date', 'Notary date'],
      ['notary_commission_expires', 'Notary commission expiration'],
    ];
    for (let i = 0; i < dates.length; i++) {
      const value = text(src[dates[i][0]]);
      if (value && !isRealYmd(value)) return dates[i][1] + ' must be a real date.';
    }
    const instrument = text(src.instrument_number);
    if (instrument && !/^[A-Za-z0-9-]{1,40}$/.test(instrument)) {
      return 'Instrument number can only use letters, numbers, and hyphens (40 characters max).';
    }
    const book = text(src.recording_book);
    const page = text(src.recording_page);
    if (book && !/^[A-Za-z0-9./\-\s]{1,40}$/.test(book)) return 'Book can only use letters, numbers, spaces, and . / -.';
    if (page && !/^[A-Za-z0-9./\-\s]{1,40}$/.test(page)) return 'Page can only use letters, numbers, spaces, and . / -.';
    const capped = [
      ['notary_state', 40], ['notary_county', 40], ['notary_name', 120],
      ['notary_commission_number', 40], ['notary_commission_county', 80],
      ['titled_owner', 200], ['signer_title', 80], ['assignor_entity_type', 160],
      ['first_name', 80], ['last_name', 80], ['dot_trustee_name', 200],
      ['dot_full_legal', 8000],
    ];
    for (let j = 0; j < capped.length; j++) {
      if (text(src[capped[j][0]]).length > capped[j][1]) {
        return capped[j][0].replace(/_/g, ' ') + ' must be ' + capped[j][1] + ' characters or fewer.';
      }
    }
    return '';
  }

  // These stay out of the merge. Rev2 prints them as bracketed text or underscores
  // until the owner confirms a source. Filling them would replace that text.
  const LEFT_IN_TEMPLATE = [
    'assignor_name', 'assignor_address', 'assignor_entity_type',
    'signer_title', 'original_beneficiary_name',
  ];

  // note_date and dot_date are the instrument dates. orig_date is only the day
  // the purchase package was generated, so neither date may fall back to it.
  function buildAssignmentFields(loan, settings, options) {
    const row = loan || {};
    const company = settings || {};
    const today = (options && options.today) || new Date();
    const preparer = splitPostalAddress(company.company_address);
    const assigneeAddress = splitPostalAddress(row.nb_address);
    const property = splitPostalAddress(row.address);
    const signer = [company.first_name, company.last_name].map(text).filter(Boolean).join(' ');
    const legal = cleanLegalDescription(row.legal_desc, row.parcel, row.acreage);
    const principal = formatCurrencyCents(row.loan_amount || 0);
    const parcel = text(row.parcel);
    return {
      preparer_name: text(company.company_name),
      preparer_address_line1: preparer.line1 || text(company.company_address),
      preparer_city_state_zip: preparer.csz,
      return_to_name: text(row.investor) || text(row.nb_business) || text(row.nb_name),
      return_to_address_line1: assigneeAddress.line1 || text(row.nb_address),
      return_to_city_state_zip: assigneeAddress.csz,
      loan_number: parcel,
      parcel_number: parcel,
      effective_date: formatMergeDate(row.inv_date),
      prepared_date: formatMergeDate(today),
      assignee_name: text(row.investor) || text(row.nb_business) || text(row.nb_name),
      assignee_address: text(row.nb_address),
      dot_date: formatMergeDate(row.dot_date),
      note_date: formatMergeDate(row.note_date),
      dot_trustee_name: text(row.dot_trustee_name),
      dot_full_legal: text(row.dot_full_legal),
      original_principal_amount: principal,
      original_borrower_name: text(row.borrower),
      recording_date: formatMergeDate(row.recording_date),
      instrument_number: text(row.instrument_number),
      recording_book: bookOrPage(row.recording_book),
      recording_page: bookOrPage(row.recording_page),
      recording_county: recordingCounty(row.county),
      property_address: text(row.address),
      property_city: property.city,
      property_zip: property.zip,
      legal_description: legal,
      signer_name: signer,
      notary_state: text(row.notary_state),
      notary_county: text(row.notary_county),
      notary_day: formatNotaryDay(row.notary_date),
      notary_month_year: formatNotaryMonthYear(row.notary_date),
      notary_name: text(row.notary_name),
      notary_commission_number: text(row.notary_commission_number),
      notary_commission_county: text(row.notary_commission_county),
      notary_commission_expires: formatMergeDate(row.notary_commission_expires),
    };
  }

  const REV1_FIELDS = [
    'preparer_name', 'preparer_address_line1', 'preparer_city_state_zip',
    'return_to_name', 'return_to_address_line1', 'return_to_city_state_zip',
    'loan_number', 'parcel_number', 'effective_date', 'prepared_date',
    'assignee_name', 'assignee_address', 'dot_date', 'note_date', 'dot_trustee_name',
    'dot_full_legal', 'original_principal_amount',
    'original_borrower_name', 'recording_date',
    'instrument_number', 'recording_book', 'recording_page', 'recording_county',
    'property_address', 'legal_description', 'signer_name',
    'notary_state', 'notary_county', 'notary_day', 'notary_month_year',
    'notary_name', 'notary_commission_number', 'notary_commission_county',
    'notary_commission_expires',
  ];

  return {
    REV1_FIELDS: REV1_FIELDS,
    LEFT_IN_TEMPLATE: LEFT_IN_TEMPLATE,
    omitEmptyDotFullLegal: omitEmptyDotFullLegal,
    unknownColumnName: unknownColumnName,
    formatMergeDate: formatMergeDate,
    formatCurrencyCents: formatCurrencyCents,
    formatNotaryDay: formatNotaryDay,
    formatNotaryMonthYear: formatNotaryMonthYear,
    splitPostalAddress: splitPostalAddress,
    cleanLegalDescription: cleanLegalDescription,
    recordingCounty: recordingCounty,
    titleMismatchWarning: titleMismatchWarning,
    selectNewestAssignmentTemplate: selectNewestAssignmentTemplate,
    assignmentInputError: assignmentInputError,
    buildAssignmentFields: buildAssignmentFields,
    isRealYmd: isRealYmd,
    limitText: limitText,
  };
});
