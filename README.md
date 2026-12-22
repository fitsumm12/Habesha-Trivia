# Habesha Trivia

How well do you know Ethiopia? A fast, colourful quiz with **93 questions** across six categories: History, Geography, Food & Culture, Wildlife & Nature, Sports, and Language & Calendar. Every answer comes with a short fact.

**Play:** https://habesha-trivia.vercel.app

## Features

- **Three modes**
  - **Classic:** 10 questions from one category or all of them.
  - **Survival:** endless questions until you make three mistakes.
  - **Daily Challenge:** the same 10 questions for everyone, once per day.
- **Easy, Normal and Hard:** these change the timer (25 s, 18 s, 12 s), the question mix and the score multiplier.
- **Scoring:** faster answers earn more, and every answer in a streak adds +10%, up to double points.
- **Lifelines (one each per game):** 50:50, +10 seconds, and **Ask Fitsum**, who is right most of the time.
- **Results:** a rank title, stars, an answer review, emoji result sharing, and a local top-10 leaderboard for each mode.
- **Controls and accessibility:** keyboard play (1–4 or A–D to answer, Enter for next, Esc to quit), mobile-friendly layout, reduced-motion support.
- **Sound:** all sound effects are synthesised with Web Audio, so there are no asset files.

## Run locally

```bash
npm install
npm run dev     # http://localhost:5200
npm test        # validates every question, deck building, scoring and the daily seed
npm run build   # static site in dist/
```

## Add questions

Edit `src/questions.js`. Each entry is
`[category, difficulty 1–3, question, correct answer, wrong, wrong, wrong, fun fact]`.
Answers are shuffled at runtime, then run `npm test` to check the new entries.

## Credits

Made by **Fitsum**, powered by buna. A companion to [Habesha Quest](https://habesha-quest.vercel.app).
