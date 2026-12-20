/**
 * Create an admin user.
 *
 *   npm run admin:create -- --email you@example.com
 *
 * The password is prompted for interactively (and never echoed). Only a bcrypt
 * hash is written to admin_users.password_hash — the plaintext is never stored.
 *
 * Existing tables are used as-is; this script never creates or alters schema.
 */
import readline from 'node:readline'

import { closePool } from '../src/config/db.js'
import { findByEmail, insert } from '../src/repositories/adminUser.repository.js'
import { hashPassword } from '../src/services/adminAuth.service.js'

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--email') args.email = argv[i + 1]
    else if (argv[i] === '--password') args.password = argv[i + 1]
  }
  return args
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close()
    resolve(answer)
  }))
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    })
    // Suppress the echo of typed characters while the prompt is shown.
    rl._writeToOutput = (str) => {
      if (str.includes('\n')) process.stdout.write('\n')
    }
    process.stdout.write(question)
    rl.question('', (answer) => {
      rl.close()
      resolve(answer)
    })
  })
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  const email = (args.email ?? (await ask('Admin email: '))).trim().toLowerCase()
  if (!email || !email.includes('@')) {
    throw new Error('A valid email is required (--email).')
  }

  const password = args.password ?? (await askHidden('Admin password: '))
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters.')
  }

  if (await findByEmail(email)) {
    throw new Error(`An admin with email ${email} already exists.`)
  }

  const user = await insert({ email, passwordHash: await hashPassword(password) })
  console.log(`Created admin ${user.email} (${user.id}).`)
}

main()
  .catch((err) => {
    console.error(`✗ ${err.message}`)
    process.exitCode = 1
  })
  .finally(() => closePool())
