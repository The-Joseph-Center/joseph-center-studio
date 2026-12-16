// Repairs the Angel Tree cap's "Use this answer as evidence" box, which holds
// the string "98" instead of a field name.
//
// What went wrong: `estimateField` names a question on the form, whose answers
// are summed over the sign-ups that carry no child count. Someone evidently
// set `alreadyCounted` to 98 and typed the same number into the box beside it.
// Nothing broke loudly — the dashboard looked up a question called "98", found
// none, and reported an estimate of zero. So the one number meant to say how
// far past 98 the real total might be has been reading as nothing, on a form
// that is live now and stops at 150.
//
// The cap itself was never wrong: `countField` and `alreadyCounted` are both
// correct, and the estimate is reported, never enforced. No sign-up was
// turned away and none was miscounted.
//
// `alreadyCounted: 98` is deliberate and is left alone — it is staff's own
// figure for the sign-ups taken before the child-count question existed, which
// is exactly what the original patch asked someone to set by hand.
//
// Run from studio/:
//   SANITY_STUDIO_DATASET=staging pnpm sanity exec patch-angel-tree-estimate-field.ts --with-user-token
//   CONFIRM_PRODUCTION=yes SANITY_STUDIO_DATASET=production pnpm sanity exec patch-angel-tree-estimate-field.ts --with-user-token
import { getCliClient } from 'sanity/cli'

const client = getCliClient()
const dataset = client.config().dataset

if (dataset === 'production' && process.env.CONFIRM_PRODUCTION !== 'yes') {
  console.error(
    'Refusing to patch the Angel Tree form on production.\n' +
      '  CONFIRM_PRODUCTION=yes SANITY_STUDIO_DATASET=production pnpm sanity exec patch-angel-tree-estimate-field.ts --with-user-token'
  )
  process.exit(1)
}

const WANT = 'householdSize'

interface Field { name?: string }
interface Form { _id: string; fields?: Field[]; cap?: { estimateField?: string } }

async function run() {
  console.log(`Dataset: ${dataset}`)

  const form = await client.fetch<Form | null>(
    `*[_type=="dynamicForm" && slug.current=="angel-tree"][0]{_id, fields, cap}`
  )
  if (!form) {
    console.error('  No angel-tree form found. Nothing changed.')
    process.exit(1)
  }

  const names = (form.fields ?? []).map((f) => f.name).filter(Boolean) as string[]
  // The whole bug is a value that names no question. Refuse to write a
  // replacement that would repeat it.
  if (!names.includes(WANT)) {
    console.error(
      `  The form has no question called "${WANT}". Found: ${names.join(', ') || '(none)'}.\n` +
        '  Nothing changed — fix the field name in this script before running it again.'
    )
    process.exit(1)
  }

  const current = form.cap?.estimateField
  if (current === WANT) {
    console.log(`  estimateField is already "${WANT}". Nothing to do.`)
    return
  }

  console.log(`  estimateField: ${JSON.stringify(current)} -> ${JSON.stringify(WANT)}`)
  await client.patch(form._id).set({ 'cap.estimateField': WANT }).commit()
  console.log('  Done.')
}

run().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
