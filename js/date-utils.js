(function (global) {
  'use strict';

  var MONTH_NAMES_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  var MONTH_NAMES_FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  var WEEKDAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /**
   * Returns local today's date as YYYY-MM-DD.
   */
  function getTodayISO() {
    var now = new Date();
    return (
      now.getFullYear() + '-' +
      pad2(now.getMonth() + 1) + '-' +
      pad2(now.getDate())
    );
  }

  /**
   * Parses calendar dates, including revision dates that roll into a five-digit year.
   * Returns null if invalid.
   */
  function parseISO(isoStr) {
    if (typeof isoStr !== 'string') return null;
    var match = /^(\d{4}|[1-9]\d{4})-(\d{2})-(\d{2})$/.exec(isoStr.trim());
    if (!match) return null;
    var year = parseInt(match[1], 10);
    var month = parseInt(match[2], 10);
    var day = parseInt(match[3], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    var dt = new Date(Date.UTC(year, month - 1, day));
    if (
      dt.getUTCFullYear() !== year ||
      dt.getUTCMonth() !== month - 1 ||
      dt.getUTCDate() !== day
    ) {
      return null;
    }
    return { year: year, month: month, day: day };
  }

  /**
   * Formats year, month (1-12), day (1-31) into YYYY-MM-DD.
   */
  function toISO(year, month, day) {
    return String(year).padStart(4, '0') + '-' + pad2(month) + '-' + pad2(day);
  }

  function compareISO(first, second) {
    first = first.trim();
    second = second.trim();
    if (first.length !== second.length) return first.length - second.length;
    return first === second ? 0 : (first < second ? -1 : 1);
  }

  /**
   * Adds `days` calendar days to a YYYY-MM-DD string using UTC calendar math
   * to avoid DST and local timezone drift.
   */
  function addDaysISO(isoStr, days) {
    var parsed = parseISO(isoStr);
    if (!parsed) return null;
    var offset = parseInt(days, 10) || 0;
    var dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + offset));
    return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  /**
   * Returns integer number of calendar days between two YYYY-MM-DD strings (b - a).
   */
  function diffDaysISO(aISO, bISO) {
    var a = parseISO(aISO);
    var b = parseISO(bISO);
    if (!a || !b) return 0;
    var msA = Date.UTC(a.year, a.month - 1, a.day);
    var msB = Date.UTC(b.year, b.month - 1, b.day);
    return Math.round((msB - msA) / 86400000);
  }

  /**
   * Formats YYYY-MM-DD as DD-MM-YYYY (e.g. 15-06-2026).
   */
  function formatDDMMYYYY(isoStr) {
    var p = parseISO(isoStr);
    if (!p) return isoStr || '';
    return pad2(p.day) + '-' + pad2(p.month) + '-' + p.year;
  }

  /**
   * Formats YYYY-MM-DD as DD Mon YYYY (e.g. 06 Dec 2026).
   */
  function formatDisplayDate(isoStr) {
    var p = parseISO(isoStr);
    if (!p) return isoStr || '';
    return pad2(p.day) + ' ' + MONTH_NAMES_SHORT[p.month - 1] + ' ' + p.year;
  }

  /**
   * Formats YYYY-MM-DD as short label like "05 Dec" or "05 Dec 2026".
   */
  function formatShortDate(isoStr, includeYear) {
    var p = parseISO(isoStr);
    if (!p) return isoStr || '';
    var base = pad2(p.day) + ' ' + MONTH_NAMES_SHORT[p.month - 1];
    return includeYear ? base + ' ' + p.year : base;
  }

  /**
   * Returns weekday short name (e.g., "Sun") for YYYY-MM-DD.
   */
  function getWeekdayShort(isoStr) {
    var p = parseISO(isoStr);
    if (!p) return '';
    var dt = new Date(Date.UTC(p.year, p.month - 1, p.day));
    return WEEKDAY_NAMES_SHORT[dt.getUTCDay()];
  }

  /**
   * Returns relative badge label ("Today", "Yesterday", "Tomorrow") or weekday.
   */
  function getRelativeDayLabel(isoStr, todayISO) {
    var ref = todayISO || getTodayISO();
    var diff = diffDaysISO(ref, isoStr);
    if (diff === 0) return 'Today';
    if (diff === -1) return 'Yesterday';
    if (diff === 1) return 'Tomorrow';
    return getWeekdayShort(isoStr);
  }

  /**
   * Returns number of days in a given year and 1-based month.
   */
  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  /**
   * Builds a 42-cell (or 35-cell) Sunday-first calendar grid for (year, month 1-12).
   */
  function getMonthGrid(year, month) {
    var firstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    var totalDays = daysInMonth(year, month);
    var cells = [];

    for (var i = 0; i < firstDay; i++) {
      cells.push(null);
    }
    for (var d = 1; d <= totalDays; d++) {
      cells.push(toISO(year, month, d));
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }

  /**
   * Parses flexible user date queries like "15-06-2026", "15/06/2026", or "2026-06-15"
   * into YYYY-MM-DD, or returns null if not a full date string.
   */
  function parseFlexibleDateInput(input) {
    if (typeof input !== 'string') return null;
    var trimmed = input.trim();
    if (/^\d{4,5}-\d{2}-\d{2}$/.test(trimmed)) {
      return parseISO(trimmed) ? trimmed : null;
    }
    var dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4}|[1-9]\d{4})$/.exec(trimmed);
    if (dmy) {
      var d = parseInt(dmy[1], 10);
      var m = parseInt(dmy[2], 10);
      var y = parseInt(dmy[3], 10);
      var iso = toISO(y, m, d);
      return parseISO(iso) ? iso : null;
    }
    return null;
  }

  global.SSCDateUtils = {
    MONTH_NAMES_SHORT: MONTH_NAMES_SHORT,
    MONTH_NAMES_FULL: MONTH_NAMES_FULL,
    WEEKDAY_NAMES_SHORT: WEEKDAY_NAMES_SHORT,
    pad2: pad2,
    getTodayISO: getTodayISO,
    parseISO: parseISO,
    compareISO: compareISO,
    toISO: toISO,
    addDaysISO: addDaysISO,
    diffDaysISO: diffDaysISO,
    formatDDMMYYYY: formatDDMMYYYY,
    formatDisplayDate: formatDisplayDate,
    formatShortDate: formatShortDate,
    getWeekdayShort: getWeekdayShort,
    getRelativeDayLabel: getRelativeDayLabel,
    daysInMonth: daysInMonth,
    getMonthGrid: getMonthGrid,
    parseFlexibleDateInput: parseFlexibleDateInput
  };
})(window);
