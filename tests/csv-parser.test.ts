import { parseClockifyCsv } from '../src/csv-parser';

describe('CSV Parser', () => {
  it('should parse a valid Clockify CSV row', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","Move .js test to typescript","Web","","Joe Doe","","joe_doe@example.com","","04/30/2026","15:22","04/30/2026","20:02","4:40","4.67","04/30/2026"`;

    const result = await parseClockifyCsv(csvData);

    expect(result.records.length).toBe(1);
    expect(result.errors.length).toBe(0);
    const record = result.records[0];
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
    expect(record.lineNumber).toBe(2);
  });

  it('should handle missing Task field (empty string)', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","Some description","","","Joe Doe","","joe_doe@example.com","","04/30/2026","10:00","04/30/2026","12:00","2:00","2.0","04/30/2026"`;

    const result = await parseClockifyCsv(csvData);

    expect(result.records.length).toBe(1);
    expect(result.errors.length).toBe(0);
    const record = result.records[0];
    expect(record.task).toBe('');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
    expect(record.lineNumber).toBe(2);
  });

  it('should parse tags from comma-separated values', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","Description","Task","","Joe Doe","","joe_doe@example.com","tag1, tag2, tag3","04/30/2026","10:00","04/30/2026","12:00","2:00","2.0","04/30/2026"`;

    const result = await parseClockifyCsv(csvData);

    expect(result.records.length).toBe(1);
    const record = result.records[0];
    expect(record.tags).toBe('tag1, tag2, tag3');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
    expect(record.lineNumber).toBe(2);
  });

  it('should handle quoted fields with commas in description', async () => {
    const csvData = `"Project","Client","Description","Task","Kiosk","User","Group","Email","Tags","Start Date","Start Time","End Date","End Time","Duration (h)","Duration (decimal)","Date of creation"
"Project1","Client1","bug(linux): Chromium on Wayland sometimes deletes decomposed cluster on Backspace #15677","","","Joe Doe","","joe_doe@example.com","","04/30/2026","10:00","04/30/2026","12:00","2:00","2.0","04/30/2026"`;

    const result = await parseClockifyCsv(csvData);

    expect(result.records.length).toBe(1);
    const record = result.records[0];
    expect(record.description).toBe('bug(linux): Chromium on Wayland sometimes deletes decomposed cluster on Backspace #15677');
    expect(record.user).toBe('Joe Doe');
    expect(record.email).toBe('joe_doe@example.com');
    expect(record.lineNumber).toBe(2);
  });
});