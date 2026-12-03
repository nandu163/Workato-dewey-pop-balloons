# Workato meetup : Dewey Pop (fan-made, voice-hosted)

## Run locally
    DEEPGRAM_API_KEY=your_key node server.mjs
Open http://localhost:3000 (Node 18+). The key needs at least Member permission to mint tokens.

## Deploy on Vercel
1. Import this folder (framework preset: Other).
2. Add env var DEEPGRAM_API_KEY.
3. Recommended: add GAME_CODE and share the link as https://your-app.vercel.app/?code=YOURCODE
   Without it, anyone with the link can use your Deepgram credits. The code in a shared link is only light protection.

## Edit words
Change the WORDS list in game.js: [word, clue, [spoken aliases]].
