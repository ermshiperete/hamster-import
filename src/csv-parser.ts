import { parse } from 'papaparse';
import { ClockifyRecord } from './types';

export interface ParseResult {
  records: (ClockifyRecord & { lineNumber: number })[];
  errors: string[];
}

export async function parseClockifyCsv(csvData: string): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    // Remove carriage returns to handle CSV with \r\n line endings
    const cleanedCsvData = csvData.replace(/\r/g, '');

    const records: (ClockifyRecord & { lineNumber: number })[] = [];
    const errors: string[] = [];

    parse<ClockifyRecord>(cleanedCsvData, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const mapped = results.data.map((row: any, index: number) => ({
          project: row['Project'] || '',
          client: row['Client'] || '',
          description: row['Description'] || '',
          task: row['Task'] || '',
          kiosk: row['Kiosk'] || '',
          user: row['User'] || '',
          group: row['Group'] || '',
          email: row['Email'] || '',
          tags: row['Tags'] || '',
          startDate: row['Start Date'] || '',
          startTime: row['Start Time'] || '',
          endDate: row['End Date'] || '',
          endTime: row['End Time'] || '',
          durationH: row['Duration (h)'] || '',
          durationDecimal: row['Duration (decimal)'] || '',
          dateOfCreation: row['Date of creation'] || '',
          lineNumber: index + 2 // +2 because line 1 is header, and index is 0-based
        }));
        records.push(...mapped);
        if (results.errors && results.errors.length > 0) {
          errors.push(...results.errors.map((e) => e.message));
        }
        resolve({ records, errors });
      },
      error: (error: any) => {
        reject(error);
      }
    });
  });
}