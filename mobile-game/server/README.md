# The lake

A very small server, so that people using the phone app can sit in the same "Breathe together" circle.
The web version of the game has its own live room and does not use it.

It runs on Cloudflare Workers with one Durable Object class (`src/index.ts`); what it accepts is in `src/rules.ts`.

**What it passes on:** which circle, which seat, breathing in or out, which feeling is left, who you walk as and what
you wear. No names, no text, no position, no forest. Any message with anything malformed in it closes the connection.
**What it keeps:** nothing. A seat lives with its connection. Logging is switched off. To stop one place
filling the lake, an address is reduced to one of 65,536 numbers, held only while connected.
**Sizes:** 12 to a circle, 300 to a lake, 8 lakes, 40 connections from one address in each lake.

## Try it here

    npm install
    npm test          # the server alone
    cd .. && npm run test:lake   # two phones and the server

## Put it online

Needs a Cloudflare account. The free plan is enough to start; if its daily limits are reached, the app says the lake
cannot be reached and people practise alone until the limits reset at 00:00 UTC.

    npx wrangler login
    npm run deploy

It prints an address. Put it in `mobile-game/.env.production` (it is not a secret) and build the app again:

    VITE_LAKE=https://mood-garden-lake.YOUR-NAME.workers.dev

Without that line the app never contacts anything and circles are practised alone.

## Changing the exercise

If `PLAN` or its lengths in `src/session.ts` change, raise `TIMETABLE` there, or old and new apps will sit in one
circle doing different things. Deploy the server again as well.
