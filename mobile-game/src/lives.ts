// Elin, Arthur and Noor. Each has one story, told over about a month of real
// days: ten evenings each, never more than one a day, and nothing is missed by
// staying away. They notice what you plant. They never read what you wrote.

import { turned } from './memory';
import type { MoodId } from './moods';
import type { Save, TreeSave } from './state';
import type { Exchange } from './talk';

export const LIVING = ['elin', 'arthur', 'noor'] as const;
export type LifeId = (typeof LIVING)[number];
export const isLife = (v: unknown): v is LifeId => (LIVING as readonly unknown[]).includes(v);
/** Chapters heard, the day of the last one, and the newest tree they have spoken about. */
export interface Life { n: number; day: string; tree: number; /** Small talks had, besides the story. */ small: number }
export const newLives = (): Record<LifeId, Life> => ({ elin: { n: 0, day: '', tree: 0, small: 0 }, arthur: { n: 0, day: '', tree: 0, small: 0 }, noor: { n: 0, day: '', tree: 0, small: 0 } });

const x = (say: string, a: string, ra: string, b: string, rb: string): Exchange => ({ say, a: [a, ra], b: [b, rb] });
export interface Chapter { /** Days after your first evening. */ day: number; name: string; talk: Exchange[] }

export const LIVES: Record<LifeId, { who: string; where: string; tells: Chapter[] }> = {
  // She keeps the fire because, one night, somebody had kept it for her.
  elin: {
    who: 'Keeps the fire going', where: 'By your fire at night, or at Lantern Camp',
    tells: [
      { day: 2, name: 'The fire that was already lit', talk: [
        x('I did not light the first fire here, you know. I only found it.', 'Who lit it?', 'I have wondered for eleven years. Nobody was sitting at it. The logs were fresh.', 'Were you afraid?', 'I was too tired to be afraid. I sat down. It was warm on one side of me.'),
        x('There was a blanket on the log, folded. As if they knew somebody would be cold.', 'And you stayed', 'Until morning. I put on a log before I left. Then I came back to see if it was still going.', 'That was kind of them', 'Yes. I have been trying to be that kind ever since. It is harder than it looks.')] },
      { day: 5, name: 'Why she was walking', talk: [
        x('You never asked why I was out walking that night.', 'I thought you would say', 'I would have, in my own time. This is it, I suppose.', 'You need not say', 'I know. That is why I can.'),
        x('My daughter had moved out that week. Nobody died. The house was just very tidy.', 'That is a real loss', 'Do you think so? People said, how nice, all that time for yourself.', 'Did you call her?', 'I did not want to be a mother who calls. So I walked instead, and there was a light.')] },
      { day: 8, name: 'One more blanket', talk: [
        x('Everyone teases me about the blankets. I have nineteen.', 'Nineteen?', 'One for the log, and one for each time somebody came and was cold.', 'Start with one', 'I did start with one. It was not mine. I have been giving it back ever since.'),
        x('The first one, the folded one, had a name sewn in the corner. Only the first letter was left.', 'Which letter?', 'An I. Or a very tired T. I have looked at it for a long time.', 'Do you still have it?', 'You have been sitting on it since your first evening.')] },
      { day: 11, name: 'The letter she did not send', talk: [
        x('I write to my daughter. Hanna. I write, and then I light the fire with it.', 'Why not send them?', 'They all begin with sorry. I would like to send one that begins with something else.', 'What do you write?', 'What the weather did. Who came. That the fir is up to my shoulder.'),
        x('What would you begin with, if it were you?', 'With good morning', 'Good morning. That is not bad. It does not ask for anything.', 'With the fir', 'Ha. Dear Hanna, there is a fir. She would think I had finally gone mad. She might come and look.')] },
      { day: 14, name: 'A night with no fire', talk: [
        x('It rained so hard on Tuesday that the fire went out. First time in eleven years.', 'What did you do?', 'I sat in the dark, and waited to feel dreadful.', 'I am sorry', 'Do not be. Listen to what happened.'),
        x('Nothing. Nothing happened. It got light. I found some dry bark and began again.', 'So it did not matter', 'It mattered. It just was not the end of anything. I had always thought it would be.', 'You kept it going', 'I started it again. That is a different thing, and I think it might be a better one.')] },
      { day: 17, name: 'The names on the log', talk: [
        x('Run your hand along the underside of that log some time. There are letters cut in it.', 'Whose are they?', 'Nine of them. All different hands. Somebody sat here and waited while somebody else did theirs.', 'I felt them', 'So you did. You are the first one who ever noticed without being told.'),
        x('I never cut mine. It felt like signing something that I had not finished.', 'Cut it now', 'Not yet. But thank you for saying now, and not some day.', 'Perhaps they felt that too', 'Do you know, I had never thought of that.')] },
      { day: 20, name: 'Dear Hanna, there is a fir', talk: [
        x('I sent one.', 'You sent it!', 'I walked to the road and put it in the box, and stood there like a goose.', 'What did it say?', 'Good morning. There is a fir. Somebody I know planted it. That is all.'),
        x('Now I keep looking at the path. Is that silly, at my age?', 'Not at all', 'No. I do not think so either. It only feels it.', 'A little', 'Good. I should like to be a little silly. I have been sensible for years.')] },
      { day: 23, name: 'What waiting is', talk: [
        x('Eleven years I thought I was keeping this fire for whoever lit it. To say thank you.', 'And now?', 'Now I think they never meant to come back. You do not fold a blanket like that if you are coming back.', 'Who is it for?', 'Oh, for you. That night it was for you. Before that it was for Arthur. I only just worked it out.'),
        x('It is an odd thing, to find out that you are the one in the story who lit the fire.', 'It suits you', 'It does feel warm on this side as well.', 'You always were', 'Then I wish somebody had mentioned it. No, never mind. You just did.')] },
      { day: 26, name: 'The second log', talk: [
        x('There was a letter. Four lines. She has a garden. It is mostly nettles, she says.', 'She wrote back', 'She did. She asked how tall the fir is now. She asked it twice.', 'Will she come?', 'She did not say. She said, is there somewhere to sit?'),
        x('So I turned that log round, to be out of the smoke. Only in case.', 'It is a good log', 'It is the best one. I sat on all three of them to be certain.', 'Put a blanket on it', 'Folded. Yes. Of course. That is just what I shall do.')] },
      { day: 29, name: 'Eleven years', talk: [
        x('Eleven years ago tonight I walked in here with wet shoes.', 'Look at you now', 'Dry shoes. And a tenth letter under that log, since this morning. I was not going to tell you.', 'I am glad you did', 'So am I. I cut it this morning. An E. It is a little crooked.'),
        x('Hanna comes on Saturday. I have told her there will be a light between the trees.', 'She will see it', 'Yes. That is all it ever was, you know. A light, and somewhere to sit, and nobody asking.', 'I saw it too', 'I know you did. I watched you come the whole way.')] },
    ],
  },
  // He came with a list his wife had written, of what they would do when there was time.
  arthur: {
    who: 'Is in no hurry, for the first time in years', where: 'At Linden Farm by day, and by your fire some nights',
    tells: [
      { day: 3, name: 'The list', talk: [
        x('I have a list. My wife wrote it. Things to do when we had time.', 'What is on it?', 'Ten things. Lie in some hay. Learn the name of a hen. That sort of thing.', 'Is she here?', 'No. No, Ruth died a year ago in the spring. So I am doing them for two.'),
        x('I planned trains for thirty-four years. Forty seconds late was a bad day. She used to say, Arthur, the train is not the point.', 'What was the point?', 'She never told me. I think it may be the last thing on the list. I have not looked.', 'She sounds clever', 'Oh, a good deal cleverer than me. She let me find that out slowly.')] },
      { day: 6, name: 'Number one: learn the name of a hen', talk: [
        x('I have done number one. Her name is Margaret. She told me herself, more or less.', 'How did she tell you?', 'I tried all the names I knew, and at Margaret she looked at me as if to say, obviously.', 'Good for Margaret', 'She has views on everything. I had an aunt who was very like her.'),
        x('I looked after that farm for a week before I noticed that nobody had asked me to.', 'Who fed them before?', 'Elin did, it turns out, for years. But the note on the corn bin is not hers. It says: a handful each, and talk to them.', 'You are good at it', 'I am four minutes late with the corn every single day. Nobody has complained.')] },
      { day: 9, name: 'Number two: lie in the hay until it itches', talk: [
        x('Number two was the hay. Lie in it until it itches, she wrote. So I did.', 'How long was that?', 'I did not look at my watch! That is what I wanted to tell you. I did not look.', 'And then?', 'Then it itched. I laughed out loud, on my own, in a barn. It gave the donkey a fright.'),
        x('I took it off after that. The watch. It has left a white mark, look.', 'Does it feel strange?', 'I keep looking at the mark. It is always the same time. It is quite restful.', 'It will fade', 'I expect so. She said the same, about a good many things.')] },
      { day: 12, name: 'Number four: be rained on, on purpose', talk: [
        x('I skipped three. We will come to three. Number four is to be rained on, on purpose.', 'On purpose?', 'No hat, no umbrella, and no running. It is much more difficult than you would think.', 'What is number three?', 'Later. Let me tell you about the rain first.'),
        x('After the first minute you cannot get any wetter. Nobody ever tells you that.', 'That is true of a lot', 'Yes. I stood there and thought exactly that. It is true of quite a lot.', 'You will catch cold', 'I did! I had a splendid cold. Elin put four blankets on me.')] },
      { day: 15, name: 'The game', talk: [
        x('There is a chessboard down at the camp. Somebody has been playing against me.', 'That is me', 'Is it! You? You moved the bishop! I thought about that bishop for two days.', 'Who might it be?', 'I do not know, but they are kind. They had my queen on Thursday and did not take her.'),
        x('Ruth and I played by post, before we were married. One move in every letter.', 'Who won?', 'We never finished. We got married instead. She said that she had been about to lose.', 'One move a letter', 'And four pages round it. I did not see until much later that the chess was not the point either.')] },
      { day: 18, name: 'Number three', talk: [
        x('Number three. All right. It says: tell somebody what I was like.', 'I would like that', 'Yes. I thought that it might be you. I have been working up to it, since the hen.', 'Only if you want', 'I do. I have wanted to for a year. It is just that nobody has the time, and I never liked to be late.'),
        x('She sang in the car. The wrong words, always. She cried at brass bands. She could not walk past a dog.', 'She sounds wonderful', 'She was. And untidy! I should say that too. There was never one single pen in that house.', 'You miss her', 'All day long. But look, I have just been smiling for a whole minute. Did you see that?')] },
      { day: 21, name: 'Number seven: swim somewhere cold', talk: [
        x('Number seven said swim somewhere cold. I got in up to the knees and used some language.', 'That counts', 'Do you think so? I was not sure. I left it with a pencil mark. Half.', 'What language?', 'Railway language. A duck turned round.'),
        x('I have been wondering who gets to say that it counts. It was always her, before.', 'You do', 'Hm. Yes. That is what I was afraid of.', 'I say it counts', 'Then it is two against nobody. Carried. I shall ink it in.')] },
      { day: 24, name: 'Number eight: be late', talk: [
        x('Number eight is only two words. Be late.', 'Did you?', 'I said I would meet Noor at first light. I stopped to look at a beetle. An hour, I should say.', 'For what?', 'For anything, I imagine. For once.'),
        x('I ran the last part, sorry, sorry. She had not noticed. She was listening to a wren.', 'So nothing was lost', 'Thirty-four years of forty seconds. I sat down on a stone and laughed until I had to hold on to it.', 'What was the beetle like?', 'Green! Like the inside of a bottle. You see, now you have asked the right question.')] },
      { day: 27, name: 'Number nine', talk: [
        x('Number nine is to plant something, and not to tell Arthur what.', 'She wrote that?', 'She meant herself. She meant to plant something as a surprise. So I had to do it for her.', 'Do not tell me', 'I will not. I cannot. I shut my eyes and took one out of the bag. I truly have no idea.'),
        x('It is up behind the barn. Two leaves. I go and look at it, and I do not know what it is.', 'You could look it up', 'I could. I have the book. I have decided that I would rather be told by the tree.', 'She got her surprise', 'So she did. Oh. So she did. I had not seen it from that side.')] },
      { day: 30, name: 'Number ten', talk: [
        x('I looked at number ten this morning. Will you stay while I say it?', 'Of course', 'Thank you. I practised it on Margaret, but it is not the same.', 'Take your time', 'That is almost word for word what it says. Listen.'),
        x('Number ten. When you have done all these, make a list of your own. Take your time. Love, R.', 'What is first on it?', 'I have only the one so far. It says: ask your friend to come and see what comes up behind the barn.', 'The train is not the point', 'No. It was who you were sitting next to. I got there in the end. Not even very late.')] },
    ],
  },
  // She is losing her hearing, and is learning every bird by heart while she can.
  noor: {
    who: 'Is up before the birds, to hear them start', where: 'On the hill by the Watchtower, or walking in your forest by day',
    tells: [
      { day: 4, name: 'Before the birds', talk: [
        x('You are up. Good. If you stand on my left side, I will hear you better.', 'Is this better?', 'Much. The right one is only for decoration these days.', 'Are you all right?', 'I am. It is a long story and it is not a sad one. Not all the way through.'),
        x('The robin is always the first. Before it is even light. He cannot bear to wait.', 'I will listen for him', 'He sounds like water being poured out very fast. You will know him.', 'Why so early?', 'The air is still, so it carries. And I think that he is simply pleased.')] },
      { day: 7, name: 'What the doctor said', talk: [
        x('It started with the swifts. One summer they came back, and I could not hear them scream.', 'Just the swifts?', 'The highest ones go first. Then the goldcrest. It works its way down, like somebody closing a piano.', 'When was this?', 'Three years ago. The doctor was very kind and had a very quiet voice. I had to ask her twice.'),
        x('She said, perhaps five years, perhaps ten. So I made a plan.', 'What plan?', 'To learn every one of them by heart. So that I have them, when I do not have them.', 'You are brave', 'I am in a hurry. From far away they look the same.')] },
      { day: 10, name: 'How to keep a sound', talk: [
        x('You cannot remember a sound by the sound. I tried. It slips. You have to tie it to something.', 'Tie it to what?', 'The blackbird is my father, shaving. The great tit is a gate that somebody should have oiled.', 'And the robin?', 'I told you. Water, poured too fast. You see? You kept it. It works.'),
        x('What would you tie the pigeon to? That low one, in the tall trees.', 'An old sofa', 'Oh, that is good. That is exactly what he is. May I have it?', 'Somebody humming', 'Yes. In another room, while they do something with their hands. I will keep that one.')] },
      { day: 13, name: 'The recordings', talk: [
        x('My brother gave me a machine to record them with. It has four hundred hours on it.', 'That is a comfort', 'It should be. I have never once played it back.', 'Four hundred!', 'I know. I have more birds in that box than there are in the forest.'),
        x('I found out why. When I am recording, I am not listening. I am checking the batteries.', 'So you stopped', 'Last week. I put it in a drawer. My hands felt so light on the way up here.', 'Keep it anyway', 'I shall. It is for somebody else, I think. I only had to find out that it was not for me.')] },
      { day: 16, name: 'Hands', talk: [
        x('Come here. Put your hand flat on the trunk. No, all of it. Now wait for the woodpecker.', 'I feel it!', 'Yes! He goes all the way down. You can hear him with your wrist.', 'What am I waiting for?', 'You will not have to ask. There. That was him.'),
        x('I found it by accident. I was only leaning. I had not heard him for a month, and there he was.', 'In your hand', 'In my hand. I stood there so long that Arthur came to see if I was stuck.', 'He never left', 'No. He had only moved to another room.')] },
      { day: 19, name: 'The bad morning', talk: [
        x('I will not pretend. This morning I came up, and it was quiet, and I thought: so early today.', 'And it was not early', 'It was half past six. They were all singing. I could see their throats.', 'Oh, Noor', 'Yes. Sit with me a minute. You do not need to say anything clever.'),
        x('I was so angry. I threw a stone at nothing at all. It is a very poor way to spend a sunrise.', 'I would have too', 'Would you? Good. Then we are two people who would throw a stone.', 'And the sunrise?', 'It came up anyway. It did not take it personally.')] },
      { day: 22, name: 'Watching the wren', talk: [
        x('Look, on the post. The wren. Watch his tail. Every time it jumps, that is a verse.', 'He is so small', 'And so loud, for ten grams! He shakes from top to bottom. You cannot do that quietly.', 'I hear him', 'Tell me when he stops. I want to see whether I am right. ... Yes. I was right.'),
        x('I can see eleven kinds sing now. I never looked before. I always had my eyes shut, to listen.', 'You opened them', 'I had to. And there was a whole second forest, all this time, moving its mouth.', 'Teach me one', 'The robin puffs his chest first. Like somebody about to tell you some news.')] },
      { day: 25, name: 'Asking', talk: [
        x('I would like to ask you for something. I am not good at it, so I will do it quickly.', 'Anything', 'Do not say anything. Say yes to this one.', 'Take your time', 'If I take my time I will talk about swifts.'),
        x('There is a nightingale that comes in the late spring. If I miss him, will you tell me that he is here?', 'Yes. I will', 'Then I do not need to be afraid of that one. You have no idea how much room that makes.', 'How will I know him?', 'He sings where somebody has been sad. Slowly, then all at once. You have trees for that.')] },
      { day: 28, name: 'The drawer', talk: [
        x('I took the machine out of the drawer. I gave it to a school, down in the town. All of it.', 'The four hundred hours?', 'They play one at the start of the day. Thirty children, guessing. One of them said the pigeon is a sofa.', 'That was mine', 'So it was. It has gone out into the world. You can be very proud of that sofa.'),
        x('Do you know what I found, on the first tape? Three years ago? Behind the robin, very faint.', 'What was it?', 'Me. Laughing at something. I had forgotten that I was ever in it.', 'The swifts?', 'No. Better. Me, laughing. I had thought I was only holding the microphone.')] },
      { day: 30, name: 'All of them, by heart', talk: [
        x('I could not hear the robin today. But you turned your head. So I knew.', 'He was early', 'He always is. He cannot bear to wait. Was it water, poured too fast?', 'I did not notice', 'I know. That is what was so nice about it.'),
        x('I made a list of all I was going to lose. It was a very long list. This was not on it.', 'What was not?', 'Somebody next to me, on the left side, listening. I would not have known to look for that.', 'I will be here', 'Good. Come early. Bring the sofa.')] },
    ],
  },
};

/** What they say about something you planted since you last spoke. */
const NOTICED: Record<LifeId, Record<MoodId, string>> = {
  elin: { joy: 'I saw the oak you put in. I walked past it smiling, I think it is catching.', calm: 'You planted something quiet. I went and stood by it. I may have stayed too long.', love: 'There is a new jacaranda. I put my shawl round it when it blew. Do not laugh.', hope: 'Another fir. I had a word with it for you.', courage: 'You planted a pine. I hope that whatever it was for went well.', sorrow: 'I saw the olive. I did not go near. I only put another log on, in case you came.' },
  arthur: { joy: 'You have planted an oak! It has leaned a little to the south since. I take it as a wave.', calm: 'That new shade tree of yours. I sat beside it for, well, I do not know how long. That is rather the point.', love: 'A jacaranda. Ruth would have wanted to know who it is for. I only want to know that it is somebody nice.', hope: 'I counted the rings of needles on your fir. It is ahead of schedule. I do not say that lightly.', courage: 'A pine, in that wind. I took off my hat to it. I had to go and fetch the hat.', sorrow: 'I noticed the olive. I shall not say anything about it, except that I noticed.' },
  noor: { joy: 'There is a robin in your new oak already. He has told everybody.', calm: 'Your shade tree has a pigeon. You planted him a sofa.', love: 'I saw a blackbird look over your jacaranda, very carefully, like somebody buying a house.', hope: 'Your fir is small yet, but a tit has sat on it. It bent, and it came up again.', courage: 'I put my hand on your pine. Nobody is knocking yet. It is only a matter of time.', sorrow: 'You planted an olive. That is where the nightingale will go. I wanted you to know that.' },
};
const FLOWERED: Record<LifeId, string> = {
  elin: 'Your olive is in flower. I thought that you should hear it from somebody.',
  arthur: 'There is blossom on that olive of yours. White. I stood there like a fool.',
  noor: 'Your olive has flowered. It is full of bees. I could feel them in the bark.',
};
const LONG: Record<LifeId, string> = {
  elin: 'There you are. No, do not explain. Your place is where you left it.',
  arthur: 'Ah! I am told I should not look at the time, so I will only say how good it is to see you.',
  noor: 'I knew your step. I felt it in the log before I turned round.',
};

const key = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const noon = (t: number) => new Date(t).setHours(12, 0, 0, 0);
/** Real days since your first evening. */
export const daysIn = (s: Pick<Save, 'begun'>, now = Date.now()) => (s.begun ? Math.max(0, Math.round((noon(now) - noon(s.begun)) / 864e5)) : 0);
/** The next part of somebody's story, if its day has come and they have not told you one today. */
export function next(s: Save, id: LifeId, now = Date.now()): Chapter | null {
  const l = s.lives[id], c = LIVES[id].tells[l.n];
  return c && s.eve >= 9 && daysIn(s, now) >= c.day && l.day !== key(now) ? c : null;
}
export function told(s: Save, id: LifeId, now = Date.now()) {
  const l = s.lives[id];
  l.n = Math.min(LIVES[id].tells.length, l.n + 1);
  l.day = key(now);
}
/** Something they noticed about your forest since last time. Said once each. */
export function remembers(s: Save, id: LifeId, away: number, now = Date.now()): string {
  const l = s.lives[id], fresh = s.trees.filter((t) => t.id > l.tree && t.planted > 0), t: TreeSave | undefined = fresh[fresh.length - 1], olive = s.trees.find((q) => turned(q, now) && !s.met.includes(`flower-${id}`));
  if (olive) {
    s.met.push(`flower-${id}`);
    return FLOWERED[id];
  }
  if (t) {
    l.tree = t.id;
    return NOTICED[id][t.mood];
  }
  return away > 24 * 6 ? LONG[id] : '';
}
