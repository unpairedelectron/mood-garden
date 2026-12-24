// Who you can be.

export type PersonId = 'mira' | 'elin' | 'noor' | 'freya' | 'lani' | 'amara' | 'kian' | 'rowan' | 'tobi' | 'luca' | 'arthur' | 'ren'
  | 'ingrid' | 'soraya' | 'mei' | 'talia' | 'maud' | 'walt' | 'idris' | 'jonah' | 'anton';
export interface PersonDef { id: PersonId; name: string; about: string; build: 'f' | 'm'; /** Lived out beyond the forest, before you; you can walk as them once you have found their page. */ far?: string }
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
  { id: 'ingrid', name: 'Ingrid', about: 'Has seen every sunrise this year but one', build: 'f', far: 'The Watchtower' },
  { id: 'walt', name: 'Walt', about: 'Knows all his hens by their opinions', build: 'm', far: 'Linden Farm' },
  { id: 'soraya', name: 'Soraya', about: 'Came to measure the stones, stayed to listen', build: 'f', far: 'The Singing Stones' },
  { id: 'jonah', name: 'Jonah', about: 'Never plays a song the same way once', build: 'm', far: 'Lantern Camp' },
  { id: 'talia', name: 'Talia', about: 'Can sleep anywhere, and has', build: 'f', far: 'Lantern Camp' },
  { id: 'idris', name: 'Idris', about: 'Is on good terms with the whole lake', build: 'm', far: 'Long Lake' },
  { id: 'maud', name: 'Maud', about: 'Went for a short soak eleven years ago', build: 'f', far: 'Warm Springs' },
  { id: 'anton', name: 'Anton', about: 'Mends clocks, slowly', build: 'm', far: 'Silver Falls' },
  { id: 'mei', name: 'Mei', about: 'Reads the wishes, and keeps them to herself', build: 'f', far: 'Grandmother Tree' },
];
/** Talks it takes to become friends. */
export const FRIENDS = 4;
/** Whom you may walk as: the nine who live near, and everyone from before whose page you have found. The three who come by are themselves. */
export const mayBe = (id: PersonId, pages: readonly string[]) => id !== 'elin' && id !== 'arthur' && id !== 'noor' && (!PERSON[id].far || pages.includes(id));
export const YOURS = PEOPLE.filter((p) => p.id !== 'elin' && p.id !== 'arthur' && p.id !== 'noor');
export const PERSON = Object.fromEntries(PEOPLE.map((p) => [p.id, p])) as Record<PersonId, PersonDef>;
export const isPerson = (v: unknown): v is PersonId => typeof v === 'string' && Object.hasOwn(PERSON, v);
