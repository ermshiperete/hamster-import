import { parse } from 'papaparse';
import { ClockifyRecord } from '../src/types';

describe('CSV Parser', () => {
  it('should parse a valid Clockify CSV row', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","Move .js test to typescript","Web","","Joe Doe","","joe_doe@example.com","","04/30/2026","15:22","04/30/2026","20:02","4:40","4.67","04/30/2026"`;

    const records: ClockifyRecord[] = await new Promise((resolve, reject) => {
      parse<ClockifyRecord>(csvData, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const mapped = results.data.map((row: any) => ({
            project: row['Project'],
            client: row['Client'],
            description: row['Description'],
            task: row['Task'],
            kiosk: row['Kiosk'],
            user: row['User'],
            group: row['Group'],
            email: row['Email'],
            tags: row['Tags'],
            startDate: row['Start Date'],
            startTime: row['Start Time'],
            endDate: row['End Date'],
            endTime: row['End Time'],
            durationH: row['Duration (h)'],
            durationDecimal: row['Duration (decimal)'],
            dateOfCreation: row['Date of creation']
          }));
          resolve(mapped);
        },
        error: (error: any) => {
          reject(error);
        }
      });
    });

    expect(records.length).toBe(1);
    const record = records[0];
    expect(record.project).toBe('Project1');
    expect(record.client).toBe('Client1');
    expect(record.description).toBe('Move .js test to typescript');
    expect(record.task).toBe('Web');
    expect(record.startDate).toBe('04/30/2026');
    expect(record.startTime).toBe('15:22');
    expect(record.endDate).toBe('04/30/2026');
    expect(record.endTime).toBe('20:02');
    expect(record.durationH).toBe('4:40');
    expect(record.durationDecimal).toBe('4.67');
    expect(record.dateOfCreation).toBe('04/30/2026');
    expect(record.tags).toBe('');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
  });

  it('should handle missing Task field (empty string)', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","Some description","","","Joe Doe","","joe_doe@example.com","","04/30/2026","10:00","04/30/2026","12:00","2:00","2.0","04/30/2026"`;

    const records: ClockifyRecord[] = await new Promise((resolve, reject) => {
      parse<ClockifyRecord>(csvData, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const mapped = results.data.map((row: any) => ({
            project: row['Project'],
            client: row['Client'],
            description: row['Description'],
            task: row['Task'],
            kiosk: row['Kiosk'],
            user: row['User'],
            group: row['Group'],
            email: row['Email'],
            tags: row['Tags'],
            startDate: row['Start Date'],
            startTime: row['Start Time'],
            endDate: row['End Date'],
            endTime: row['End Time'],
            durationH: row['Duration (h)'],
            durationDecimal: row['Duration (decimal)'],
            dateOfCreation: row['Date of creation']
          }));
          resolve(mapped);
        },
        error: (error: any) => {
          reject(error);
        }
      });
    });

    expect(records.length).toBe(1);
    const record = records[0];
    expect(record.task).toBe('');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
  });

  it('should parse tags from comma-separated values', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","Description","Task","","Joe Doe","","joe_doe@example.com","tag1, tag2, tag3","04/30/2026","10:00","04/30/2026","12:00","2:00","2.0","04/30/2026"`;

    const records: ClockifyRecord[] = await new Promise((resolve, reject) => {
      parse<ClockifyRecord>(csvData, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const mapped = results.data.map((row: any) => ({
            project: row['Project'],
            client: row['Client'],
            description: row['Description'],
            task: row['Task'],
            kiosk: row['Kiosk'],
            user: row['User'],
            group: row['Group'],
            email: row['Email'],
            tags: row['Tags'],
            startDate: row['Start Date'],
            startTime: row['Start Time'],
            endDate: row['End Date'],
            endTime: row['End Time'],
            durationH: row['Duration (h)'],
            durationDecimal: row['Duration (decimal)'],
            dateOfCreation: row['Date of creation']
          }));
          resolve(mapped);
        },
        error: (error: any) => {
          reject(error);
        }
      });
    });

    expect(records.length).toBe(1);
    const record = records[0];
    expect(record.tags).toBe('tag1, tag2, tag3');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
  });

  it('should handle quoted fields with commas in description', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","bug(linux): Chromium on Wayland sometimes deletes decomposed cluster on Backspace #15677","","","Joe Doe","","joe_doe@example.com","","04/30/2026","10:00","04/30/2026","12:00","2:00","2.0","04/30/2026"`;

    const records: ClockifyRecord[] = await new Promise((resolve, reject) => {
      parse<ClockifyRecord>(csvData, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const mapped = results.data.map((row: any) => ({
            project: row['Project'],
            client: row['Client'],
            description: row['Description'],
            task: row['Task'],
            kiosk: row['Kiosk'],
            user: row['User'],
            group: row['Group'],
            email: row['Email'],
            tags: row['Tags'],
            startDate: row['Start Date'],
            startTime: row['Start Time'],
            endDate: row['End Date'],
            endTime: row['End Time'],
            durationH: row['Duration (h)'],
            durationDecimal: row['Duration (decimal)'],
            dateOfCreation: row['Date of creation']
          }));
          resolve(mapped);
        },
        error: (error: any) => {
          reject(error);
        }
      });
    });

    expect(records.length).toBe(1);
    const record = records[0];
    expect(record.description).toBe('bug(linux): Chromium on Wayland sometimes deletes decomposed cluster on Backspace #15677');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
  });
});