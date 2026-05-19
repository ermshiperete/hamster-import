export interface ClockifyRecord {
  project: string;
  client: string;
  description: string;
  task: string;
  kiosk: string;
  user: string;
  group: string;
  email: string;
  tags: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  durationH: string;
  durationDecimal: string;
  dateOfCreation: string;
}

export interface HamsterFact {
  activity_id: number;
  start_time: string; // ISO 8601 format: YYYY-MM-DD HH:MM:SS
  end_time: string;   // ISO 8601 format: YYYY-MM-DD HH:MM:SS
  description: string;
}

export interface HamsterActivity {
  id: number;
  name: string;
  category_id: number;
  work: number;
  deleted: number;
}

export interface HamsterCategory {
  id: number;
  name: string;
  color_code: string;
  category_order: number;
}

export interface HamsterTag {
  id: number;
  name: string;
}