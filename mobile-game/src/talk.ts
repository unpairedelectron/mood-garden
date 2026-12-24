// What people say. Each person has a few small conversations, told in order the
// first time round; you choose how to answer, and no answer is wrong.

import type { LifeId } from './lives';

export interface Exchange { say: string; a: [string, string]; b: [string, string] }
const x = (say: string, a: string, ra: string, b: string, rb: string): Exchange => ({ say, a: [a, ra], b: [b, rb] });

export const TALKS: Record<LifeId, Exchange[]> = {
  elin: [
    x('Are you warm enough? I brought one more blanket than there are people.', 'I am warm, thanks', 'Good. I will keep it by, in case the night changes its mind.', 'A little cold', 'Shuffle nearer the fire. There. Better already.'),
    x('I knit when I cannot sleep. I have eleven hats and no complaints.', 'Eleven?', 'Twelve by the weekend, if the moon stays bright.', 'I count stars', 'Fewer hats that way. Sensible.'),
    x('When I was small we slept outside all of August.', 'Were you scared?', 'Only of the owl. Then we met him, and he was mostly feathers.', 'I would like that', 'You have a forest. Lie down. That is all there is to it.'),
    x('You always make room for people. I noticed.', 'It is a big log', 'It is an ordinary log. You moved over.', 'I like company', 'So does the fire. It burns better with someone watching.'),
  ],
  noor: [
    x('The first bird starts before the light. Every day. I went to check.', 'Which bird?', 'The robin. As though someone had asked it a question.', 'I am asleep then', 'It sings anyway. That is what I like about it.'),
    x('I used to be early because I worried. Now I am just early.', 'What changed?', 'I stopped bringing the worry. There was nowhere to set it down here.', 'I am always late', 'Then you see the evenings. Somebody should.'),
    x('Before dawn the pond is so still that it looks like a second sky.', 'I want to see it', 'Take the boat out just before six. Do not row much.', 'Two skies', 'Yes. And you, in the middle, being very quiet.'),
    x('Tell me something small that went well today.', 'I came here', 'That is not small. But I will allow it.', 'I am not sure', 'Then let us call this it. Two people, a while, no hurry.'),
  ],
  arthur: [
    x('Forty years I ate lunch in nine minutes. Do you know how long today took?', 'How long?', 'No idea. I left the watch in a drawer. Splendid.', 'An hour?', 'I hope it was two.'),
    x('My knees disapprove of this log. The rest of me is delighted.', 'Take the bench', 'And miss the sparks? Never.', 'Mine agree', 'Then we shall get up together, with sound effects.'),
    x('I am learning the names of clouds. Noor says I may invent some.', 'Name one now', 'That one. The Unmade Bed. Look, it has pillows.', 'Is that allowed?', 'At my age nearly everything is. It is a well-kept secret.'),
    x('It takes a while to notice how tired you were.', 'It does', 'And then one morning you hear a leaf land.', 'Are you rested?', 'Getting there. I am in no hurry about it, you see.'),
  ],
};
/** Said when you have heard everything, or just by the way. */
export const AFTER = ['Good to sit with you again.', 'No news. Best kind of evening.', 'Listen. Even the wind has sat down.', 'I was hoping you would be here.', 'We do not have to talk, you know. This is nice as well.', 'Stay a while. Nothing is waiting.'];
/** Said to one another across the fire. */
export const MURMURS: [string, string][] = [
  ['Did you hear that owl?', 'Every night. I think it is the same one.'], ['More wood, or is that enough?', 'Enough. Let it settle.'], ['I could stay here till morning.', 'I believe that is the idea.'],
  ['The stars are close tonight.', 'Or we are high up. I never know.'], ['Something moved by the trees.', 'A deer. It is only curious.'], ['Your turn to tell a story.', 'I told one. You fell asleep.'],
];
export const HELLO = ['Oh, hello. Lovely place you have.', 'Hello! I hoped I might meet you.', 'Good to see you. I was just wandering.', 'Hello there. Mind if I look around?'];
/** How they greet you out there, the first time and after. */
export const HAIL: Record<LifeId, [string, string]> = {
  elin: ['You found the other fire! I keep two. It is only a short walk, if you do not hurry.', 'There you are. Sit. There is always one log free.'],
  arthur: ['Good day! Mind the white hen. She is in charge, I only work here.', 'Hello again. The hens have the time, if you want it. I do not.'],
  noor: ['Come round to my left. There. You can hear the whole valley from up here.', 'I knew your step. Come up, it is a clear one today.'],
};
export const THANKS: Record<'golden' | 'pale' | 'dark', string[]> = {
  golden: ['Perfectly golden. You have a gift.', 'Oh, that is very good.'], pale: ['Soft in the middle. I like it that way.', 'Warm bread. What more is there?'], dark: ['Crunchy! With... character.', 'A little smoky. So am I.'],
};

export type ErrandKind = 'posy' | 'wood' | 'hat';
export const ERRANDS: Record<ErrandKind, { ask: string; go: string; one: (n: number, of: number) => string; back: string; thanks: string; of: number }> = {
  posy: { ask: 'Would you help me? I want to take a few wild flowers home.', go: 'Pick three flowers', one: (n, of) => (n < of ? `A flower. ${of - n} to go.` : 'That is a fine little bunch.'), back: 'Give the flowers', thanks: 'They smell of the whole meadow. Thank you.', of: 3 },
  wood: { ask: 'The evenings are cool. Would you gather some dry sticks with me?', go: 'Gather three dry sticks', one: (n, of) => (n < of ? `Good and dry. ${of - n} to go.` : 'That will keep a fire going.'), back: 'Hand over the sticks', thanks: 'That is tonight taken care of. You are kind.', of: 3 },
  hat: { ask: 'I have lost my hat. The wind took it, somewhere over that way.', go: 'Look for the hat', one: () => 'Here it is, caught in the grass.', back: 'Give back the hat', thanks: 'My hat! It has been further today than I have.', of: 1 },
};
