// Rewrites the IFS published fee schedule: correct 2027 figures, and a
// structure a client can actually read.
//
// ─── Where the numbers come from ─────────────────────────────────────────
// IFS received Form SSA-L252-SM (11-2026), dated 1 Dec 2026, scanned to
// docs/programs/ifs-rep-payee-fees-2027-federal-register.pdf. Confirmed against the Federal Register notice of
// 26 Oct 2026 (FR 2026-21796), a 3.6% COLA on 2026's $57 and $106.
//
// The letter's own wording is "a fee of up to 10 percent of the total monthly
// benefits, up to a maximum amount of $59.00 per month". So the 10% rule is
// not an interpretation — it is how SSA states it, and a page quoting only the
// dollar cap overstates the fee for every client whose benefit is under $590.
//
// The letter says the $110 begins December 2026 but that "this increase should
// be taken from the payment you receive in January 2027", so January is the
// date given here: it is the one a client would act on.
//
// ─── Why this replaces one paragraph with seven blocks ───────────────────
// The old fee text was a single 70-word italic paragraph sitting directly
// beneath the "Guardianship" h4, which means a client scanning the page read
// representative payee fees as guardianship fees. It now gets its own "Fees"
// heading and a bulleted list, so each of the three fee structures is a
// separate line.
//
// Three things are stated that the old copy left out, each of them a
// correction rather than an addition:
//
//   - that the fee is capped at 10% of the benefit, so a smaller benefit means
//     a smaller fee. Stated plainly because the cap is the part that protects
//     low-benefit clients, and a bare "$59" hides it.
//   - that the fee is deducted from the benefit rather than billed. Clients
//     reading a fee schedule reasonably fear a bill arriving.
//   - that the $110 maximum applies ONLY where SSA has made a determination.
//     Without "only", a reader with a substance use history assumes it applies
//     to them.
//
// ─── Why this reads the live document first ──────────────────────────────
// The live document has DRIFTED from the archived patch-program-content.ts
// that first wrote it: the script says a $350 guardianship startup fee, live
// says $500. Rebuilding from the file would quietly cut that fee by $150. So
// this reads the current array, asserts the fee block is one it recognises,
// and splices — it never replays a remembered document.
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
const OLD_KEY = 'ifs-h-6' // the single fee paragraph being replaced
const NEW_HEAD_KEY = 'ifs-fee-h' // marks the document as already restructured

// Texts this script is willing to replace. Anything else means someone edited
// the line in the Studio and we stop rather than clobber their work.
//
// [0] is production as the archived script left it. [1] and [2] are drafts
// staged on 4 and 8 Dec; staging still holds one of them, so the script must
// accept its own earlier output or it could never correct it.
const KNOWN_PRIOR = [
  'Fees: Representative Payee — $57 per month for 2026 (set annually by the ' +
    'Social Security Administration). VA Fiduciary Fee — a percentage of the ' +
    "veteran's benefit, set by the VA. Guardianship — $500 startup fee plus " +
    '$50 per hour. No sliding scale available.',

  'Fees: Representative Payee — the lesser of 10% of the monthly benefit or a ' +
    'cap set each year by the Social Security Administration: $57 per month in ' +
    '2026, and $59 beginning with the January 2027 payment. Social Security may ' +
    'authorize a higher cap — $110 per month in 2027 — where it has determined ' +
    'that a beneficiary has a drug or alcohol condition and is unable to manage ' +
    "their own benefits. VA Fiduciary Fee — a percentage of the veteran's " +
    'benefit, set by the VA. Guardianship — $500 startup fee plus $50 per hour. ' +
    'No sliding scale available.',

  'Fees: Representative Payee — up to 10% of the total monthly benefit, to a ' +
    'maximum set each year by the Social Security Administration. The maximum ' +
    'is $57 per month through December 2026. From the January 2027 payment it ' +
    'rises to $59, or $110 where Social Security has determined that a ' +
    'beneficiary entitled to disability benefits has a drug addiction or ' +
    "alcoholism condition. VA Fiduciary Fee — a percentage of the veteran's " +
    'benefit, set by the VA. Guardianship — $500 startup fee plus $50 per hour. ' +
    'No sliding scale available.',
]

interface Span {
  _key: string
  _type: 'span'
  marks: string[]
  text: string
}
interface Block {
  _key: string
  _type: 'block'
  style: string
  listItem?: 'bullet'
  level?: number
  markDefs: unknown[]
  children: Span[]
}

const block = (
  key: string,
  text: string,
  opts: { style?: string; marks?: string[]; bullet?: boolean } = {}
): Block => ({
  _key: key,
  _type: 'block',
  style: opts.style ?? 'normal',
  ...(opts.bullet ? { listItem: 'bullet' as const, level: 1 } : {}),
  markDefs: [],
  children: [{ _key: `${key}s`, _type: 'span', marks: opts.marks ?? [], text }],
})

const NEW_BLOCKS: Block[] = [
  block(NEW_HEAD_KEY, 'Fees', { style: 'h4' }),

  block(
    'ifs-fee-lead',
    'Representative payee fees are set each year by the Social Security ' +
      'Administration. The fee is taken out of the monthly benefit we receive ' +
      'on your behalf — it is not billed to you separately.'
  ),

  block(
    'ifs-fee-payee',
    'Representative Payee — up to 10% of the monthly benefit, to a maximum of ' +
      '$57 per month through December 2026. From the January 2027 payment the ' +
      'maximum is $59. Because the fee is capped at 10%, a smaller benefit ' +
      'means a smaller fee.',
    { bullet: true }
  ),

  block(
    'ifs-fee-daa',
    'A higher maximum of $110 per month applies only where Social Security has ' +
      'determined that someone receiving disability benefits has a drug ' +
      'addiction or alcoholism condition.',
    { bullet: true }
  ),

  block(
    'ifs-fee-va',
    "VA Fiduciary Fee — a percentage of the veteran's benefit, set by the VA.",
    { bullet: true }
  ),

  block('ifs-fee-guard', 'Guardianship — $500 startup fee, then $50 per hour.', {
    bullet: true,
  }),

  block(
    'ifs-fee-note',
    'No sliding scale is available. If you ever have a question about a fee, ' +
      'ask us — or call Social Security directly at 1-800-772-1213.',
    { marks: ['em'] }
  ),
]

async function run() {
  console.log(`Patching IFS fees on dataset: ${dataset}`)

  const doc = await client.getDocument(DOC_ID)
  if (!doc) {
    console.error(`No document ${DOC_ID} in ${dataset}. Nothing patched.`)
    process.exit(1)
  }

  const content = (doc.howWeHelpContent ?? []) as Block[]

  if (content.some((b) => b._key === NEW_HEAD_KEY)) {
    console.log('  = already restructured, nothing to do')
    return
  }

  const idx = content.findIndex((b) => b._key === OLD_KEY)
  if (idx < 0) {
    console.error(
      `Block ${OLD_KEY} is gone from ${DOC_ID} and the new "Fees" heading is ` +
        'not there either. The section was restructured by hand — patch it in ' +
        'the Studio.'
    )
    process.exit(1)
  }

  const current = content[idx].children.map((c) => c.text).join('')
  if (!KNOWN_PRIOR.includes(current)) {
    console.error(
      '\nThe live fee text is not one this script knows how to replace, so it\n' +
        'will not overwrite it. Someone edited this line in the Studio.\n' +
        'Compare and patch by hand:\n\n' +
        `  live: ${current}\n`
    )
    process.exit(1)
  }

  const next = [...content.slice(0, idx), ...NEW_BLOCKS, ...content.slice(idx + 1)]
  await client.patch(DOC_ID).set({ howWeHelpContent: next }).commit()

  console.log(`  ✓ replaced ${OLD_KEY} with ${NEW_BLOCKS.length} blocks\n`)
  for (const b of NEW_BLOCKS) {
    const prefix = b.style === 'h4' ? '## ' : b.listItem ? '  • ' : '  '
    console.log(prefix + b.children[0].text)
  }

  // No deploy needed. ProgramPage.vue fetches the program document from the
  // Sanity CDN on mount (it has its own fetch + slug watcher rather than the
  // useSanity composable), so this is live to visitors as soon as it commits.
  // Only the build-time SEO head injection would need a rebuild, and this is
  // body copy, not metadata.
  console.log('\nLive immediately — ProgramPage fetches Sanity at runtime, no deploy.')
}

run().catch((err) => {
  console.error('patch-ifs-fees-2027 failed:', err.message)
  process.exit(1)
})
