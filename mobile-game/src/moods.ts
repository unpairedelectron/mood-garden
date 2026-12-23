export type MoodId = 'joy' | 'calm' | 'love' | 'hope' | 'courage' | 'sorrow';

export interface MoodDef {
  id: MoodId;
  name: string;
  css: string;
  feeling: string;
  /** The tree this feeling grows into. */
  tree: string;
  /** Full-grown height in metres. */
  height: number;
  flowering: boolean;
  conifer: boolean;
  /** Leaf colour through the year (linear multipliers on the scan): spring, summer, autumn, winter. */
  leaf: [number, number, number][];
  /** How much of the canopy is still up in winter. */
  winter: number;
}

export const MOODS: MoodDef[] = [
  { id: 'joy', name: 'Joy', css: '#ffc533', feeling: 'Bright, playful, glad', tree: 'Golden oak', height: 9.5, flowering: false, conifer: false, leaf: [[1.15, 1.25, 0.8], [1, 1.05, 0.9], [3.3, 1.75, 0.35], [1.7, 1.15, 0.6]], winter: 0.3 },
  { id: 'calm', name: 'Calm', css: '#3fd6c8', feeling: 'Settled, quiet, at ease', tree: 'Shade tree', height: 12, flowering: false, conifer: false, leaf: [[1.1, 1.2, 0.9], [0.95, 1.05, 0.95], [4.2, 1.5, 0.35], [1.6, 1.0, 0.6]], winter: 0.4 },
  { id: 'love', name: 'Love', css: '#ff5c9a', feeling: 'Warm, close, grateful', tree: 'Jacaranda', height: 13.5, flowering: true, conifer: false, leaf: [[1.1, 1.15, 0.95], [1.1, 1.15, 0.95], [2.9, 2.0, 0.6], [1.4, 1.15, 0.9]], winter: 0.55 },
  { id: 'hope', name: 'Hope', css: '#9be84a', feeling: 'Looking ahead, opening up', tree: 'Fir', height: 13, flowering: false, conifer: true, leaf: [[1.0, 1.2, 0.85], [0.85, 1.0, 0.85], [0.85, 0.95, 0.85], [0.8, 0.95, 0.95]], winter: 1 },
  { id: 'courage', name: 'Courage', css: '#ff7a2e', feeling: 'Steady, determined, bold', tree: 'Tall pine', height: 16, flowering: false, conifer: true, leaf: [[1.0, 1.15, 0.8], [0.9, 1.0, 0.85], [0.9, 0.95, 0.8], [0.8, 0.95, 0.95]], winter: 1 },
  { id: 'sorrow', name: 'Sorrow', css: '#6f86ff', feeling: 'Heavy, tender, missing something', tree: 'Old olive', height: 7.5, flowering: true, conifer: false, leaf: [[1.05, 1.15, 1.0], [0.9, 1.0, 1.0], [2.0, 1.1, 0.5], [0.9, 1.0, 1.0]], winter: 0.85 },
];

export const MOOD_BY_ID = Object.fromEntries(MOODS.map((m) => [m.id, m])) as Record<MoodId, MoodDef>;
