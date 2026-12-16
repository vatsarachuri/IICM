import { describe, expect, it } from 'vitest';
import { parseCSV, toCSV, toICS } from '@/lib/utils';

describe('CSV import', () => {
  it('keeps commas and quotes that are inside a quoted field', () => {
    expect(parseCSV('"Sharma, Aarav",a@x.in,+91 1,"The ""Quiz"" club"')).toEqual([['Sharma, Aarav', 'a@x.in', '+91 1', 'The "Quiz" club']]);
  });
  it('reads back what the export writes', () => {
    const rows = [['Rao, Meera', 'm@x.in', 'Bus 1']];
    expect(parseCSV(toCSV(rows))).toEqual(rows);
  });
  it('still accepts plain and tab-separated rows, and ignores a BOM and blank lines', () => {
    expect(parseCSV('﻿a, b ,c\r\n\r\nd\te\tf\n')).toEqual([['a', 'b', 'c'], ['d', 'e', 'f']]);
  });
});

describe('calendar export', () => {
  it('escapes characters that are special in iCalendar text', () => {
    const ics = toICS([{ id: '1', title: 'Quiz; Finals, Day 2', start: '2026-12-25T10:00:00Z', end: '2026-12-25T11:00:00Z', where: 'LT-1, Mandi', desc: 'a\nb\\c' }]);
    expect(ics).toContain('SUMMARY:Quiz\\; Finals\\, Day 2');
    expect(ics).toContain('LOCATION:LT-1\\, Mandi');
    expect(ics).toContain('DESCRIPTION:a\\nb\\\\c');
  });
});
