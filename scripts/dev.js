// Starts the server and the website together, and restarts them when the code changes.
import { spawn } from 'node:child_process';

const run = (folder) => spawn('npm run dev', { cwd: new URL(`../${folder}/`, import.meta.url), stdio: 'inherit', shell: true });
const parts = [run('server'), run('client')];

for (const part of parts) {
  part.on('exit', () => {
    for (const other of parts) other.kill();
  });
}
