// Creates (or replaces) the Giving Tuesday 2026 site banner.
//
// Dec 1 2026 is JC's first Giving Tuesday, and 253 subscribers are being
// pointed at /donate?campaign=giving-tuesday-2026 today. The site had no
// banner at all: the Angel Tree deadline notice expired at the start of today
// and the Christmas closure notice does not start until Dec 7.
//
// Time-boxed, as every temporary banner should be — `endsAt` is midnight
// Mountain tonight, so this cannot outlive the day it is about. The link is
// relative and carries `?campaign=`, which is the one place on the frontend
// where that parameter is actually read (DonationFlow.vue), so the clicks
// attribute to the campaign.
//
// Fixed `_id` + createOrReplace, so re-running edits rather than duplicates.
//
// Run (staging):
//   SANITY_STUDIO_DATASET=staging pnpm sanity exec create-giving-tuesday-banner.ts --with-user-token
// Run (production):
//   CONFIRM_PRODUCTION=yes SANITY_STUDIO_DATASET=production pnpm sanity exec create-giving-tuesday-banner.ts --with-user-token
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
const STARTS_AT = '2026-12-01T07:00:00Z' // Dec 1, 00:00 Mountain
const ENDS_AT = '2026-12-02T07:00:00Z' // Dec 2, 00:00 Mountain — end of the day

const doc = {
  _id: 'banner-giving-tuesday-2026',
  _type: 'banner',
  title: 'Giving Tuesday 2026 (Dec 1 only)',
  active: true,
  startsAt: STARTS_AT,
  endsAt: ENDS_AT,
  message: [
    {
      _type: 'block',
      _key: 'gt2026msg',
      style: 'normal',
      markDefs: [
        { _key: 'gt2026link', _type: 'link', href: '/donate?campaign=giving-tuesday-2026' },
      ],
      children: [
        {
          _type: 'span',
          _key: 'gt2026a',
          marks: [],
          text: 'Today is our first Giving Tuesday. What comes in today goes to meals, supplies, and keeping the doors unlocked. ',
        },
        { _type: 'span', _key: 'gt2026b', marks: ['strong', 'gt2026link'], text: 'Give Today →' },
      ],
    },
  ],
}

async function run() {
  console.log(`Writing the Giving Tuesday banner to dataset: ${dataset}`)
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
  console.log(`\nThe site will show: ${live ? `${live.title} (${live._id})` : 'nothing'}`)
}

run().catch((err) => {
  console.error('create-giving-tuesday-banner failed:', err.message)
  process.exit(1)
})
