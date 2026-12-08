# Publishing a game file (and counting downloads)

Game files are not served from this repository. Each one is a GitHub Release asset,
so GitHub counts its downloads and `assets/downloads.js` shows the counts on the site.

To publish a new version:
1. Put the file in the game's folder, e.g. `last-shadow-2/TheLastShadow2_v1.2.zip`.
2. Add an entry to `releases.json` with a tag named `<game-folder>-v<version>`
   (or `<game-folder>-windows` / `<game-folder>-android`), e.g.
   `{"game": "last-shadow-2", "tag": "last-shadow-2-v1.2", "file": "last-shadow-2/TheLastShadow2_v1.2.zip", "title": "The Last Shadow 2 v1.2"}`.
3. Point the page's download buttons (and its JSON-LD `downloadUrl`) at
   `https://github.com/eng4d4m/Adam/releases/download/<tag>/<file name>`.
4. Push. The "Publish game releases" workflow creates the release, then removes the file
   from the repository in a follow-up commit, so the repository does not grow.

The tag prefix (the game folder name) is what groups downloads: all releases of a game
are added together, so the count keeps growing across versions.
Counts under 10 are hidden on the site.

# Ratings & suggestions

`assets/reviews.js` adds the "التقييمات والاقتراحات" section to every game page and the average rating
to the home cards. It talks to a Cloudflare Worker (`pixelnile-reviews`, code kept outside this repo)
backed by a D1 database. Set the Worker address in `API` at the top of `assets/reviews.js` and in the
admin script of `stats/index.html`. With `API` empty, nothing is shown.
A new game needs its folder name added to `GAMES` in both `assets/reviews.js` and the Worker.
