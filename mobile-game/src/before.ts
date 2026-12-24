// Who lived here before you? Nine people did. None of them is here now, and
// nothing bad happened. Each left a page where they lived, one thing hidden in
// your glades, and something they never got round to giving to a neighbour.

import type { PersonId } from './cast';
import type { PlaceId, SecretId } from './places';
import type { FindId, Save } from './state';

export interface Past {
  id: PersonId;
  place: PlaceId;
  /** Said on the page they left. */
  page: string;
  /** What is still not known, once the page is read. */
  asks: string;
  /** The keepsake in your glades that was theirs, and why it was left. */
  left: FindId;
  why: string;
  /** What became of them. Found when their neighbour's parcel reaches their door. */
  after: string;
}
export const BEFORE: Past[] = [
  { id: 'mei', place: 'tree', left: 'chest', why: 'Mei saved seeds from every tree she was fond of',
    page: 'I came because I could not sit in the shop any more, with his chair behind the counter. I tied a strip of cloth to the old tree and wished for nothing at all. That was what I wanted. A day of nothing. She gave me about four hundred.',
    asks: 'Whose chair was it?', after: 'I opened the shop again. I moved his chair to the window, and people sit in it now. It turns out that it was only ever a very good chair.' },
  { id: 'walt', place: 'farm', left: 'rocker', why: 'Walt sat in it every evening, facing the road to town',
    page: 'My girl moved to town and I had a farm full of animals and nobody to shout at. So I carved her horse up on the hill, big enough that she could see it from the road. I do not know if she ever looked. The hens want a handful each. Talk to them.',
    asks: 'Did she ever see the horse?', after: 'She saw it. She drove past every Sunday for two years and never said. I live above her garage now. There are three grandchildren, and I shout at all of them.' },
  { id: 'ingrid', place: 'tower', left: 'spyglass', why: 'Ingrid watched the forest through them, every night',
    page: 'I was a lifeguard. One summer I looked away for a moment. She was all right in the end. I was not. So I came up here, where I could see everything, and I counted the lights each night until they were all in. Nine. Always nine.',
    asks: 'What happened when there were fewer lights?', after: 'One night there were eight, and I did not run. Somebody had gone home, that was all. Then seven. I counted them down to one, and it was mine. I teach children to swim now. I look away sometimes. Everybody has to blink.' },
  { id: 'soraya', place: 'stones', left: 'compass', why: 'Soraya’s compass never did point north. She stopped minding',
    page: 'I measured things for a living, and I was very tired of being right. These seven stones cannot be right. I have measured them for a year and they give a different answer every night. Five notes. First the one by the path, then every other one, then back a step. I have never been so happy.',
    asks: 'What do the stones sing for?', after: 'I went back to the university and told them that I did not know. They gave me a bigger room. I hum at my desk. Nobody has complained in a way that I could measure.' },
  { id: 'anton', place: 'falls', left: 'clock', why: 'Anton set it going for whoever came next',
    page: 'My house came down in one night, and in the morning only the tall clock was standing, still going. I was so angry with it. I came here to be somewhere louder than a clock. But the water has a beat too, if you sit long enough. It skips. That is what saved me. It skips.',
    asks: 'Did he ever forgive the clock?', after: 'I built a small house, near the railway. There is no clock in it. When I want to know the time I listen for the train, and it is late, and I am delighted.' },
  { id: 'maud', place: 'springs', left: 'tea', why: 'Maud thought most things could be got through with four cups',
    page: 'I came for a week, because of my back. It was not my back. It was looking after everybody since I was nine years old. I got into the water, and nobody needed anything, and I cried until the duck floated off. Then I made tea. I stayed for eleven years. I am a slow learner.',
    asks: 'What made her get out of the water?', after: 'I got out because I wanted to. That was how I knew. I look after nobody at all now, except a cat, and he does not know it. I have a bath with a window.' },
  { id: 'idris', place: 'lake', left: 'lamp', why: 'Idris hung it on the pier for boats that never came',
    page: 'I took people across for forty years, and then they built a bridge. Nobody was unkind. They gave me a plate with my name on it. I built a ship, where nobody would see, to find out if my hands still knew how. They did. That was all I needed from it. It does not have to sail.',
    asks: 'Did the ship ever sail?', after: 'I walked across the bridge, in the end. It is a good bridge. I stood in the middle, and a boy asked me what I was looking at, and I told him all of it. He has come back every week. We are building a small one, for the bath.' },
  { id: 'talia', place: 'camp', left: 'radio', why: 'Talia left it tuned to the only station that comes in',
    page: 'Everybody at home was so loud and so sad, that year. I brought a tent. I meant to stay for one night. Jonah was here already, playing to an owl. I said, does that thing know any happy ones? It did not. So we wrote one. It took us until autumn.',
    asks: 'What was the song about?', after: 'I sleep in a bed now. Most nights! We play on Thursdays, over a bakery. The last song is always the one about the fire. People go quiet for it. Then someone laughs, and it is usually me.' },
  { id: 'jonah', place: 'camp', left: 'ukulele', why: 'Jonah said that he lost it. He put it where somebody would look',
    page: 'We played to four hundred people the night my mother died, because I had not looked at my phone. I did not touch a string for a year after that. Then an owl sat down on that post. You cannot say no to an owl. It is the only audience I ever had that came for the pauses.',
    asks: 'Did he play for people again?', after: 'I played at the bakery. Eleven people. I told them why there would be a long pause in the middle, and nobody coughed. My phone was on the table, face up. It did not ring. It was a lovely evening.' },
];
export const PAST = Object.fromEntries(BEFORE.map((p) => [p.id, p])) as Record<string, Past>;
/** What each hidden wonder turns out to have been. */
export const WHOSE: Partial<Record<SecretId, string>> = {
  gnome: 'All nine of them used to move him, in turns, and never said so. All nine are gone. He was somewhere else again this morning.',
  duck: 'Maud’s. Or else she was the duck’s. She never settled it.',
  phone: 'Ingrid carried the box up from the beach where she had worked. She never connected it. Nobody knows who calls.',
  clock: 'Anton’s house stood here. He left the clock the best view in the forest.',
  tv: 'Talia said that there was nothing on, so she found something.',
  cake: 'It is still warm. Elin says it is not hers. Arthur says it needs more ginger, so it is not his.',
  cat: 'It was here before all nine of them. Soraya measured it. It was a different size each time.',
  ring: 'Jonah played here at midsummer. The toadstools came up where people had been dancing.',
  bottle: 'Idris’s writing. He threw it in on the far side, to see how long it would take. Six years.',
  ship: 'Idris built it, to find out if his hands still knew how.',
  horse: 'Walt carved it for his daughter, to be seen from the road.',
  deer: 'It is on the first page of Soraya’s notebook, and on the last one. She drew it both times without a measurement.',
  chess: 'Anton and Soraya began it. When they went home, others kept on. Nobody has ever lost.',
  dog: 'Walt’s dog had a granddaughter, and she had Biscuit. Arthur lives with the result.',
};
export const pagesRead = (s: Pick<Save, 'pages'>) => BEFORE.filter((p) => s.pages.includes(p.id)).length;
/** The small door opens for somebody who knows all nine. */
export const doorOpens = (s: Pick<Save, 'pages'>) => pagesRead(s) === BEFORE.length;
/** Behind the door: a book with a line in it from everyone. */
export const LETTER = [
  'You found all nine of us, so you must have walked a long way. Sit down.',
  'You will have wondered who was here first. So did we. Mei thought it was Walt, and Walt thought it was Mei. Then we found this door, and this book in it, and it was already half full. There was somebody before us. There was somebody before them.',
  'Nobody owns this place. People come when they need it. They stay until they do not. Then they put on one more log, for whoever is out there in the dark with wet shoes, and they go home. Ingrid was the last of us. She lit the fire and folded her blanket, and left before it got light, so that nobody would feel they had to say thank you.',
  'That is the whole secret. It was never a mystery about us. It is your turn now, that is all.',
  'There is a line free at the bottom of the page.',
];
/** What you may write in the book. */
export const SIGN = ['I was here. It helped.', 'The fire is still going.', 'I came with something heavy. It is a tree now.', 'Stay as long as you like.', 'Whoever you are: welcome.', 'I am not finished yet, but I am better.'];
