import React, { useMemo } from 'react';
import {
  getGregorianDatesInHebrewYear,
  getHebrewDateInfo,
} from '../utils/hebrewCalendar';
import {
  numberToHebrewDay,
  numberToHebrewYear,
} from '../utils/hebrewDate';

interface HebrewDatePickerProps {
  dateGregorian: string;
  onChange: (dateGregorian: string) => void;
}

export const HebrewDatePicker: React.FC<HebrewDatePickerProps> = ({
  dateGregorian,
  onChange,
}) => {
  const selectedGregorian = new Date(`${dateGregorian}T12:00:00`);
  const selectedDate = getHebrewDateInfo(selectedGregorian);
  const currentYear = getHebrewDateInfo(new Date()).year;
  const firstYear = Math.min(currentYear - 1, selectedDate.year);
  const lastYear = Math.max(currentYear + 5, selectedDate.year);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);
  const dates = useMemo(
    () => getGregorianDatesInHebrewYear(selectedDate.year),
    [selectedDate.year]
  );
  const selectedMonth = dates.find(
    (date) => date.dateGregorian === dateGregorian
  )?.month || dates[0]?.month || '';
  const months = Array.from(new Set(dates.map((date) => date.month)));
  const days = dates.filter((date) => date.month === selectedMonth);
  const selectedDay = dates.find(
    (date) => date.dateGregorian === dateGregorian
  )?.day || days[0]?.day || 1;

  const chooseDate = (year: number, month: string, day: number) => {
    const availableDates = year === selectedDate.year
      ? dates
      : getGregorianDatesInHebrewYear(year);
    const match = availableDates.find(
      (date) => date.month === month && date.day === day
    ) || availableDates.find((date) => date.month === month) || availableDates[0];
    if (match) onChange(match.dateGregorian);
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-stone-700 mb-1">
        תאריך עברי <span className="text-red-500">*</span>
      </label>
      <div className="grid grid-cols-3 gap-2">
        <select
          required
          value={selectedDate.year}
          onChange={(event) => chooseDate(Number(event.target.value), selectedMonth, selectedDay)}
          className="min-w-0 w-full px-2 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-serif"
          aria-label="שנה עברית"
        >
          {years.map((year) => (
            <option key={year} value={year}>{numberToHebrewYear(year)}</option>
          ))}
        </select>
        <select
          required
          value={selectedMonth}
          onChange={(event) => chooseDate(selectedDate.year, event.target.value, selectedDay)}
          className="min-w-0 w-full px-2 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-serif"
          aria-label="חודש עברי"
        >
          {months.map((month) => (
            <option key={month} value={month}>{month}</option>
          ))}
        </select>
        <select
          required
          value={selectedDay}
          onChange={(event) => chooseDate(selectedDate.year, selectedMonth, Number(event.target.value))}
          className="min-w-0 w-full px-2 py-2 text-xs rounded-lg border border-stone-300 focus:outline-hidden focus:border-amber-600 bg-white font-serif"
          aria-label="יום בחודש העברי"
        >
          {days.map((date) => (
            <option key={date.day} value={date.day}>{numberToHebrewDay(date.day)}</option>
          ))}
        </select>
      </div>
    </div>
  );
};
