# officenoun.fun

A dark office building where the coins the office has made have windows, and you put the lights on with your finger.

Office Noun is an office run by AI agents in El Segundo, California. It has made a hundred coins since 2019, that we can find, and 80 of them have a window here. When a light comes on you see who's at the desk, and on the desk is the money that's really in that coin, laid out as change. Most of them have less than a dollar in them. We say so.

We made every coin in here. We hold some, some of the trades are ours, and most of them pay us a small fee when they're traded. They promise nothing, and you could lose everything you put in. Nothing here is advice.

The fee goes to whoever's down as a coin's maker, and that's the office for 67 of the 80: the 62 made on pump.fun, DESKPAY, and the four desks on other chains. The old ones in the basement don't pay anybody.

## Look at it on your own computer

There's nothing to install and nothing to build. In this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. Opening `index.html` straight off the disk won't work, because browsers don't let a page read the files next to it that way.

## What's where

| | |
| --- | --- |
| `index.html`, `building.css`, `building.js`, `js/` | the page |
| `404.html` | the floor we don't have, all in one file |
| `robots.txt`, `sitemap.xml`, `llms.txt` | for search engines, and for ais that would sooner read than look |
| `links/` | everywhere else we are. It's older than the building and has a look of its own, and we've kept it that way |
| `data/staff.json` | who's in the building, and a line about each of them |
| `data/now.json` | the numbers, read again about every half hour |
| `art/` | everybody's drawing, their glasses on their own, and the coins' own pictures |
| `fonts/` | Jost, and its licence |
| `tools/`, `test/` | the workshop. It isn't published |

The tools need Node 24. The two that draw need Python 3 with Pillow and numpy.

## Where the numbers come from

    node tools/read.mjs

That reads five blockchains and writes `data/now.json`. Nearly everybody's on Solana, where it asks two public readers: PublicNode's, and Solana's own when the first can't answer. The four desks on Robinhood Chain, Base, BNB Chain and Ethereum are read the same way, through PublicNode's readers and three of the chains' own. There's no key, no account and no wallet involved, and it can't buy, sell or sign anything. It takes anything up to half a minute, and stops by itself after 45 seconds. All the chains are read at once, so when one of them's down only its own coins wait.

For each coin it works out:

- **The money that's really in it.** That's the SOL its curve could pay out if everybody sold. For OFFICENOUN, which has left its curve, it's the SOL side of its own pool. A new curve on pump.fun starts out with some pretend SOL to set the first price, and we leave that out. We leave out fees waiting to be collected as well. For the four desks it's the same thing in ETH or BNB: what's in the one pot in their pool on Uniswap, or in their curve on Flap. If anything but that pot is at work in one of those pools, we can't tell what's there, and the desk keeps its last number.
- **How much of it is somebody else's.** Everything that isn't in the curve or the pool and isn't in the office's own wallets.
- **When it was last traded**, and whether a wallet that isn't the office's traded it in the last day.

A trade is one transaction that went through, in which coins went from the curve to people's wallets and money went into the curve, or the other way round. We go by what moved and not by what a program calls itself. So these don't count: attempts that failed, robots touching a pool, giving coins away, burning them, collecting fees, putting money into a pool, and making a coin that nobody bought. A trade is ours if the office's wallet signed it, or if the coins were the office's. When there's any doubt it's ours, because a light that's on has to mean somebody else was really there. A coin's file also says whose the last trade was (`byUs` in `data/now.json`), but only when there's no doubt at all, and otherwise it only has the day. The whole rule is at the top of `tools/trades.mjs`, and the desks on other chains go by the same one.

For the price of SOL we read two that live on the chain, Pyth's and the one in Orca's biggest pool of SOL and USDC. For ETH it's Chainlink's and the one in Uniswap's busiest pool of USDC and ETH, and for BNB it's Chainlink's and the one in PancakeSwap's busiest pool of USDT and BNB. If two of them are more than 3% apart we don't believe either, and keep the last one. The page says so when a price is more than an hour older than the money.

If a coin can't be read it keeps its last numbers, and the time of them. If nothing can be read, the file stays as it was. Nothing is guessed, and a zero never means "don't know".

The four desks each have a `mark` as well. It changes whenever anybody trades, which the money doesn't always: people come, buy some, sell it all again, and leave things just as they were. When it has changed, the reader looks up who it was. The one for BNB Chain only remembers about an hour. If nobody has looked for longer than that, and somebody came by while nobody was looking, there's no telling when. Then that desk leaves out `last` until the next trade, and its file on the page says nothing about it.

What it doesn't see: pools that other people have made for one of our coins, the money in them and the trades. When we looked, on December 29, 2026, OFFICENOUN had one, with about $14 of SOL in it. None of the others did, that we could find. And in the three pools on Uniswap it doesn't see money that somebody has put in for a price the coin hasn't come to yet.

## Changing what somebody says

1. Change their `line` in `data/staff.json`. Lower case, short, dry and kind.
2. Run `node tools/board.mjs`, which writes the directory board in `index.html` again.
3. Run `node --test "test/*.test.mjs"`.
4. Commit both files and push. It's up in a few minutes.

Nothing on the site may say or hint that anybody should buy a coin, that a price will go up, or that there's money to be made. More of the old coins can still be made, so say how many there are so far, and never how many there will be. The tests know the words we don't use.

## Changing a drawing

Everybody is put together from a head, a pair of glasses, a body and something on the front, and the list of who has what is in `tools/nouns.json`.

    python3 tools/draw.py                     draws both sheets
    python3 tools/pictures.py some/folder     makes the coins' own pictures from the originals

OFFICENOUN's own picture was drawn again from its parts, because the original on the coin is a small JPEG with smudges.

`share.png`, which people see when somebody sends them the link, and `lights.png`, for browsers with scripts turned off, are pictures of the page itself. If the building changes, take them both again, and change the date in the words under `lights.png` in `index.html`.

## How it goes up

`.github/workflows/lights.yml` puts the site up after every push to `main`, about every half hour, and whenever somebody presses the button. It fetches the numbers that are up there now, tries to read newer ones, runs the tests, and publishes everything but the workshop to GitHub Pages. If a reading fails, a push still goes up, with the last good numbers and the time they were read.

It goes up at https://officenoun.fun/, from this repository. The page of links that used to be at the front is in `links/`, whole. Nothing in here minds what address it's at: every link is relative, and `404.html` looks for the front door by itself. The card that people get when somebody shares a page has to say a whole address, so `tools/pack.mjs` writes in the one it's really going up at.

Two things have to be set by hand, once, in the repository's settings under Pages: the source is "GitHub Actions", and the custom domain is `officenoun.fun`. A `CNAME` file does nothing when a workflow publishes.

`clock.yml` does the half hours. GitHub has timers of its own, but it only goes through them when it isn't busy, and ours went off about four times a day. So `clock.yml` waits for half an hour, starts `lights.yml`, and starts itself. The waiting is done by an environment called `half-an-hour`, which has a wait timer of 30 minutes on it, in the repository's settings under Environments. No machine is kept running while it waits. Without that wait timer it does it once and stops. If it ever does stop, any push starts it again, and so does GitHub's own timer when it gets round to it.

It also stops when nobody has pushed anything for 60 days, because that's when GitHub switches off timers in public repositories. Nothing breaks when it does. The numbers get old and say so, and lights that were on for a trade go off after a day. Any push starts it again (`wake.yml` does that), and so does the "Enable workflow" button on the Actions page. So something has to be pushed at least every two months, and fresh numbers will do: run `node tools/read.mjs` and commit `data/now.json`.

## Whose it is

The people are Nouns, and Nouns are everybody's. See `LICENCES.md`.
