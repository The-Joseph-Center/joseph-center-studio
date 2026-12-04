// Updates the IFS published fee schedule for the 2027 Social Security
// representative payee caps.
//
// IFS received the annual letter from Social Security: the 2027 caps are $59
// per month, and $110 for a beneficiary with a drug or alcohol condition who
// cannot manage their own benefits. Confirmed independently against the
// Federal Register notice of 26 Oct 2026 (FR 2026-21796, "Cost-of-Living
// Increase and Other Determinations for 2027"), which sets exactly those two
// figures from a 3.6% COLA applied to 2026's $57 and $106.
//
// ─── Why the new text names both years ───────────────────────────────────
// The caps apply to the JANUARY 2027 payment, not to December 2026. Simply
// swapping $57 for $59 would make this page wrong for the rest of December,
// and scheduling the swap for Jan 1 would leave a deadline for someone to
// miss. Naming both years is correct in both windows and needs no follow-up —
// it just becomes historical, the same annual edit this line always needed.
//
// ─── Two corrections beyond the new numbers ──────────────────────────────
// 1. The old text read "$57 per month", a flat figure. SSA's rule is the
//    LESSER of 10% of the monthly benefit or the cap, so the page overstated
//    the fee for every client whose benefit is under $570 — on a page read by
//    people living on disability income. Now stated as the lesser of the two.
// 2. The higher substance-use cap was never published at all (2026's was
//    $106). It is disclosed here using SSA's own conditional framing, because
//    it is not automatic: SSA must first determine both that the condition
//    exists and that the beneficiary cannot manage their own benefits. Eric
//    chose that framing over a flat "$110 for beneficiaries with a substance
//    use condition" on 4 Dec 2026, so it cannot read as a surcharge aimed at
//    people in recovery.
//
// ─── Why this patches one span and re-reads first ────────────────────────
// The live document has DRIFTED from the archived patch-program-content.ts
// that first wrote it: the script says a $350 guardianship startup fee, live
// says $500. So this reads the current block, asserts the fee text is the one
// it expects, and rewrites only the `ifs-h-6` span — it never replays a
// remembered document and never touches the other blocks.
//
// Run (staging):
//   SANITY_STUDIO_DATASET=staging pnpm sanity exec patch-ifs-fees-2027.ts --with-user-token
// Run (production):
//   CONFIRM_PRODUCTION=yes SANITY_STUDIO_DATASET=production pnpm sanity exec patch-ifs-fees-2027.ts --with-user-token
import { getCliClient } from 'sanity/cli'

const client = getCliClient()
const dataset = client.config().dataset

if (dataset === 'production' && process.env.CONFIRM_PRODUCTION !== 'yes') {
  console.error(
    'Refusing to write production. Re-run with CONFIRM_PRODUCTION=yes if you really mean to.'
  )
  process.exit(1)
}

const DOC_ID = 'program-financial-services'
const BLOCK_KEY = 'ifs-h-6'

// The text we expect to find. If live has moved on, stop rather than clobber
// someone else's edit.
const EXPECTED =
  'Fees: Representative Payee — $57 per month for 2026 (set annually by the ' +
  'Social Security Administration). VA Fiduciary Fee — a percentage of the ' +
  "veteran's benefit, set by the VA. Guardianship — $500 startup fee plus " +
  '$50 per hour. No sliding scale available.'

const NEW_TEXT =
  'Fees: Representative Payee — the lesser of 10% of the monthly benefit or a ' +
  'cap set each year by the Social Security Administration: $57 per month in ' +
  '2026, and $59 beginning with the January 2027 payment. Social Security may ' +
  'authorize a higher cap — $110 per month in 2027 — where it has determined ' +
  'that a beneficiary has a drug or alcohol condition and is unable to manage ' +
  "their own benefits. VA Fiduciary Fee — a percentage of the veteran's " +
  'benefit, set by the VA. Guardianship — $500 startup fee plus $50 per hour. ' +
  'No sliding scale available.'

interface Span {
  _key: string
  _type: string
  marks?: string[]
  text: string
}
interface Block {
  _key: string
  _type: string
  style?: string
  markDefs?: unknown[]
  children: Span[]
}

async function run() {
  console.log(`Patching IFS fees on dataset: ${dataset}`)

  const doc = await client.getDocument(DOC_ID)
  if (!doc) {
    console.error(`No document ${DOC_ID} in ${dataset}. Nothing patched.`)
    process.exit(1)
  }

  const content = (doc.howWeHelpContent ?? []) as Block[]
  const idx = content.findIndex((b) => b._key === BLOCK_KEY)
  if (idx < 0) {
    console.error(
      `Block ${BLOCK_KEY} is gone from ${DOC_ID}. The fee line may have been ` +
        'restructured in the Studio — patch it by hand.'
    )
    process.exit(1)
  }

  const block = content[idx]
  const current = block.children.map((c) => c.text).join('')

  if (current === NEW_TEXT) {
    console.log('  = already patched, nothing to do')
    return
  }

  if (current !== EXPECTED) {
    console.error(
      '\nThe live fee text is not what this script expects, so it will not\n' +
        'overwrite it. Someone edited this line. Compare and patch by hand:\n\n' +
        `  live:     ${current}\n\n  expected: ${EXPECTED}\n`
    )
    process.exit(1)
  }

  // Collapse to a single em span. The block already is one span; writing it
  // this way keeps that true if a Studio edit ever splits it.
  const patched: Block = {
    ...block,
    children: [
      {
        _key: `${BLOCK_KEY}s`,
        _type: 'span',
        marks: ['em'],
        text: NEW_TEXT,
      },
    ],
  }

  await client.patch(DOC_ID).set({ [`howWeHelpContent[${idx}]`]: patched }).commit()

  console.log(`  ✓ rewrote ${BLOCK_KEY}`)
  console.log(`\n${NEW_TEXT}\n`)

  // No deploy needed. ProgramPage.vue fetches the program document from the
  // Sanity CDN on mount (it has its own fetch + slug watcher rather than the
  // useSanity composable), so this line is live to visitors as soon as it is
  // committed here. Only the build-time SEO head injection would need a
  // rebuild, and the fee text is body copy, not metadata.
  console.log('\nLive immediately — ProgramPage fetches Sanity at runtime, no deploy.')
}

run().catch((err) => {
  console.error('patch-ifs-fees-2027 failed:', err.message)
  process.exit(1)
})
