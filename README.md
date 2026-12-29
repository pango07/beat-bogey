<p align="center">
  <img src="docs/images/logo.png" alt="Beat Bogey" width="420">
</p>

<p align="center">
  <b>Free golf GPS for your next round. It works with no signal.</b><br>
  An open source, free to use alternative to 18Birdies.
</p>

<p align="center">
  <a href="https://www.beatbogey.com"><b>Play it at beatbogey.com</b></a>
</p>

<p align="center">
  <img src="docs/images/app.png" alt="Four screens: a hole in 3D, the view from behind the ball, a green's slopes, and the scorecard" width="840">
</p>

## What it does

- **Yardages:** front, middle and back of the green, plus every bunker and pond.
- **Works offline:** save a course over cellular or Wi-Fi, then play it with no signal.
- **3D holes:** look down on the hole, stand behind the ball, or use a flat yardage book.
- **Plays-like distance:** uphill, downhill and wind.
- **Green slopes:** which way your putt falls, and by how much.
- **Your clubs:** type in your yardages and it picks one for each shot.
- **Shot distances:** it follows you from the tee, and one tap at your ball measures the shot.
- **Your tee shots:** where they go on each hole, and the side you usually miss on.
- **Scores:** one tap a hole, with a running match against Bogey.
- **Your round, your way:** 18 holes or a nine, from any hole, picked before you tee off.
- **Handicap estimate:** unofficial, from your own rounds.
- **Play with friends:** keep everyone's score on one phone, or share the round and see each other's scores come in. No accounts needed for either, but sharing needs a database.
- **Request a course:** one tap on a course that isn't ready yet, no account. The owner sees which ones people want most, and can email whoever asked once it's in. Needs a database.
- **Leaderboards:** for you and your friends, if you turn accounts on.
- **Growth page:** for whoever runs it, with an alert when someone new starts playing.
- **News:** whoever runs it can write to everyone who plays. Notifications are up to each player.
- **Over 10,000 courses** in the US, Canada and New Zealand. On nearly 1,000 of them you number the holes yourself, because the open map has the greens and no numbers.

## Try it

Open [beatbogey.com](https://www.beatbogey.com) on your phone and tap **Start free in your browser**. You don't need an account. Add it to your home screen so your phone keeps your scores.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer, and Git.

```
git clone https://github.com/pango07/beat-bogey.git
cd beat-bogey
npm install
npm run dev
```

Open http://localhost:4173. You get 28 courses: 27 in Orange County, California, and one in Star, Idaho.

**Add your state.** This downloads every course we have there, from [beat-bogey-courses](https://github.com/pango07/beat-bogey-courses):

```
npm run courses -- NY
```

Use any two-letter state or province, or a few, like `CA NV AZ`. `NZ` is New Zealand. Then refresh the page.

**Not on a golf course?** Tap **Get** on any course, go back, tap **More**, then **Practice round**. It walks the course for you.

## Put up your own

It runs on [Vercel](https://vercel.com) as it is, and the free plan is enough to start.

1. Fork this repo.
2. In Vercel, add a new project and pick your fork. Leave the settings alone.
3. To include more courses, add an environment variable named `COURSES` with your states or provinces, like `CA,NV`.
4. Deploy.

That gives you the whole app, with scores kept on each phone. Accounts and leaderboards need a database. [docs/DEPLOY.md](docs/DEPLOY.md) has those steps, and what to change before other people use your copy.

## Where the courses come from

Holes, greens and pars come from [OpenStreetMap](https://www.openstreetmap.org), which volunteers draw. Heights come from public laser surveys by the U.S. Geological Survey, Natural Resources Canada and Land Information New Zealand. No scorecard sites are used.

So check the card on the first tee. About one course in eight has a wrong par, and you can fix a par on your own scorecard.

Your course isn't there? Usually its greens or hole numbers aren't on the map yet. [Add them to OpenStreetMap](CONTRIBUTING.md#fix-or-add-a-course) and it can go in the next update.

## Good to know

- It's new. Live GPS, bright sun and battery life haven't been tested over a full round yet. [Tell us how yours went](https://github.com/pango07/beat-bogey/issues).
- A browser can't follow GPS while the phone is locked or in another app. Shots still measure from where you last hit, and you can add one it missed.
- Wind comes from the National Weather Service, so it only works in the US. Anywhere else, set it by hand.
- Playing a tournament? Turn on tournament mode. It hides slopes, wind and club picks.

## What it counts

beatbogey.com counts a few things, by itself and with PostHog and the Meta Pixel, like how many people finish a round. It never sends your position, your course or your scores, and you can [turn it off](https://www.beatbogey.com/privacy#choices). A copy you run yourself counts nothing unless you add your own IDs. [The full list](docs/TRACKING.md).

## Help out

Play a round and [tell us what was off](https://github.com/pango07/beat-bogey/issues). Fix your course on the map. Or pick up some code. [CONTRIBUTING.md](CONTRIBUTING.md) shows you around.

## Licenses

- **Code:** [MIT](LICENSE). Use it for anything.
- **Course data:** [Open Database License](DATA-LICENSE.md). Use it for anything, keep the credit, and share your changes to it the same way. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Heights: U.S. Geological Survey. Trees: Meta and World Resources Institute, CC BY 4.0.
- **In the box:** [Next.js](https://github.com/vercel/next.js), [React](https://github.com/facebook/react) and [three.js](public/vendor/LICENSE-three.txt) (all MIT). Builds with PostHog turned on add [posthog-js](https://github.com/PostHog/posthog-js) (Apache 2.0 and MIT). Kanit and Barlow [fonts](public/fonts) (SIL Open Font License).
- **Name and logo:** not included. If you run your own version for other people, give it your own name and logo.

Beat Bogey isn't connected with 18Birdies. That name belongs to its owner. The handicap here is an estimate, not an official one.
