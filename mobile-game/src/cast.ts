// Who you can be.

export type PersonId = 'mira' | 'elin' | 'noor' | 'freya' | 'lani' | 'amara' | 'kian' | 'rowan' | 'tobi' | 'luca' | 'arthur' | 'ren';
export interface PersonDef { id: PersonId; name: string; about: string; build: 'f' | 'm' }
export const PEOPLE: PersonDef[] = [
  { id: 'mira', name: 'Mira', about: 'Knows every path by its smell after rain', build: 'f' },
  { id: 'kian', name: 'Kian', about: 'Talks to seedlings, and swears they listen', build: 'm' },
  { id: 'elin', name: 'Elin', about: 'Always has one more blanket', build: 'f' },
  { id: 'tobi', name: 'Tobi', about: 'Hums while he walks, never the same tune', build: 'm' },
  { id: 'noor', name: 'Noor', about: 'Up before the birds, to hear them start', build: 'f' },
  { id: 'arthur', name: 'Arthur', about: 'In no hurry, for the first time in years', build: 'm' },
  { id: 'lani', name: 'Lani', about: 'Can sit by water until the frogs forget her', build: 'f' },
  { id: 'rowan', name: 'Rowan', about: 'Built his first hut at nine. It leaned', build: 'm' },
  { id: 'amara', name: 'Amara', about: 'Keeps a pressed leaf from every autumn', build: 'f' },
  { id: 'luca', name: 'Luca', about: 'Makes the tea too strong, and shares it', build: 'm' },
  { id: 'freya', name: 'Freya', about: 'Names the clouds as they go over', build: 'f' },
  { id: 'ren', name: 'Ren', about: 'Came for a weekend. That was spring', build: 'm' },
];
export const PERSON = Object.fromEntries(PEOPLE.map((p) => [p.id, p])) as Record<PersonId, PersonDef>;
export const isPerson = (v: unknown): v is PersonId => typeof v === 'string' && Object.hasOwn(PERSON, v);
