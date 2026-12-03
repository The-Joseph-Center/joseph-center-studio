// Creates (or replaces) the Colorado Gives Day 2026 site banner.
//
// Colorado Gives Day is Tuesday, December 8 2026. Early giving has been open
// since Nov 1, and Colorado Gives Foundation's own toolkit says every gift made
// "now through Dec. 8" is boosted by a $1M+ incentive fund, with the first $100
// of any NEW monthly gift matched from a $250K pool. So the window this banner
// covers is the run-up as well as the day.
//
// ─── Why this banner points off our own site ─────────────────────────────
// It sends website visitors to a channel with a *lower* average gift ($55.50 vs
// $86.37) and worse donor retention. That is a real cost and it is deliberate,
// because for this one window the arithmetic flips: a gift given on Colorado
// Gives is boosted by the incentive fund, costs 0.2% in fees instead of ~2.5%,
// and — if it is monthly — is matched up to $100. Outside this window the trade
// goes the other way, which is exactly why `endsAt` is set and not optional.
//
// ─── Why it does not fight the Christmas closure notice ──────────────────
// The frontend shows one banner: of everything currently in window, the soonest
// `endsAt` wins (see dashboard/netlify/functions/_lib/banner.ts). The Christmas
// closure notice runs Dec 7 → Dec 26, so this one — ending Dec 9 — takes the
// slot on Dec 7 and 8 and hands it straight back on Dec 9. That notice goes up
// two weeks before the Dec 21 closure it announces, so losing its first two
// days costs nothing.
//
// Dec 3-6 the slot is empty anyway: the Angel Tree notice ended Dec 1 and the
// Giving Tuesday banner ended Dec 2.
//
// Fixed `_id` + createOrReplace, so re-running edits rather than duplicates.
//
// Run (staging):
//   SANITY_STUDIO_DATASET=staging pnpm sanity exec create-colorado-gives-day-banner.ts --with-user-token
// Run (production):
//   CONFIRM_PRODUCTION=yes SANITY_STUDIO_DATASET=production pnpm sanity exec create-colorado-gives-day-banner.ts --with-user-token
import { getCliClient } from 'sanity/cli'

const client = getCliClient()
const dataset = client.config().dataset

if (dataset === 'production' && process.env.CONFIRM_PRODUCTION !== 'yes') {
  console.error(
    'Refusing to write production. Re-run with CONFIRM_PRODUCTION=yes if you really mean to.'
  )
  process.exit(1)
}

// Mountain Standard Time is UTC-7 in December.
const STARTS_AT = '2026-12-03T07:00:00Z' // Dec 3, 00:00 Mountain — already past, so it shows at once
const ENDS_AT = '2026-12-09T07:00:00Z' // Dec 9, 00:00 Mountain — the day after Gives Day

// Straight to the gift form rather than the profile page: one less click, and
// /organization/ buries the Donate button below the fold on a phone. The UTM
// tags ride through intact (verified), which is the only way to tell later
// whether this banner moved anyone — Colorado Gives reports profile visits but
// attributes nothing.
const HREF =
  'https://www.coloradogives.org/donate/The-Joseph-Center' +
  '?utm_source=josephcentergj&utm_medium=banner&utm_campaign=cgd2026'

const doc = {
  _id: 'banner-colorado-gives-day-2026',
  _type: 'banner',
  title: 'Colorado Gives Day 2026 (Dec 3–8)',
  active: true,
  startsAt: STARTS_AT,
  endsAt: ENDS_AT,
  message: [
    {
      _type: 'block',
      _key: 'cgd2026msg',
      style: 'normal',
      markDefs: [{ _key: 'cgd2026link', _type: 'link', href: HREF }],
      children: [
        {
          _type: 'span',
          _key: 'cgd2026a',
          marks: [],
          text:
            'Tuesday, December 8 is Colorado Gives Day. Gifts made through our Colorado Gives page between now and then are boosted by a statewide incentive fund, and a new monthly gift has its first $100 matched. ',
        },
        {
          _type: 'span',
          _key: 'cgd2026b',
          marks: ['strong', 'cgd2026link'],
          text: 'Give through Colorado Gives →',
        },
      ],
    },
  ],
}

async function run() {
  console.log(`Writing the Colorado Gives Day banner to dataset: ${dataset}`)
  const result = await client.createOrReplace(doc)
  console.log(`  ${result._id}`)
  console.log(`  shows ${STARTS_AT} → ${ENDS_AT}`)

  // What the site will actually pick, by its own rule: soonest end wins.
  const live = await client.fetch(
    `*[_type == "banner" && coalesce(active, true) == true
       && (!defined(startsAt) || startsAt <= now())
       && (!defined(endsAt) || endsAt >= now())]
     | order(coalesce(endsAt, "9999-12-31T23:59:59Z") asc, _updatedAt desc)[0]{_id, title, endsAt}`
  )
  console.log(`\nThe site will show right now: ${live ? `${live.title} (${live._id})` : 'nothing'}`)

  // And on Gives Day itself, when the Christmas closure notice is also in window.
  const onTheDay = await client.fetch(
    `*[_type == "banner" && coalesce(active, true) == true
       && (!defined(startsAt) || startsAt <= $t)
       && (!defined(endsAt) || endsAt >= $t)]
     | order(coalesce(endsAt, "9999-12-31T23:59:59Z") asc, _updatedAt desc)[0]{_id, title}`,
    { t: '2026-12-08T19:00:00Z' } // Dec 8, noon Mountain
  )
  console.log(`On Dec 8 at noon:            ${onTheDay ? onTheDay.title : 'nothing'}`)

  const after = await client.fetch(
    `*[_type == "banner" && coalesce(active, true) == true
       && (!defined(startsAt) || startsAt <= $t)
       && (!defined(endsAt) || endsAt >= $t)]
     | order(coalesce(endsAt, "9999-12-31T23:59:59Z") asc, _updatedAt desc)[0]{_id, title}`,
    { t: '2026-12-09T19:00:00Z' } // Dec 9, noon Mountain
  )
  console.log(`On Dec 9 at noon:            ${after ? after.title : 'nothing'}`)
}

run().catch((err) => {
  console.error('create-colorado-gives-day-banner failed:', err.message)
  process.exit(1)
})
