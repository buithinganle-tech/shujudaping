import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(scriptDir, '..')
const tempDir = path.join(projectRoot, '.vite-temp')

mkdirSync(tempDir, { recursive: true })

const viteBin = path.join(projectRoot, 'node_modules', 'vite', 'bin', 'vite.js')

const child = spawn(process.execPath, [viteBin], {
  cwd: projectRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    TEMP: tempDir,
    TMP: tempDir,
    TMPDIR: tempDir,
  },
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
    return
  }

  process.exit(code ?? 0)
})

