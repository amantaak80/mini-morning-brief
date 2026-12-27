// Mirrors the API's response shapes (api/src/brief/engine/types.ts).

export interface Instrument {
  symbol: string;
  name: string;
  sector: string;
}

export interface Flag {
  code: string;
  label: string;
  level: 'critical' | 'caution' | 'info';
}

export interface Facts {
  close: number;
  dayChangePct: number;
  volumeRatio: number;
  high20: number;
  low20: number;
}

export interface BriefCard extends Instrument {
  status: 'OK' | 'NOT_ENOUGH_HISTORY' | 'NO_TRADE';
  facts: Facts | null;
  flags: Flag[];
  sentence: string;
}

export interface Brief {
  date: string;
  cards: BriefCard[];
}
