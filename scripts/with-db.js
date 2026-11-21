import { spawn } from 'node:child_process';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const rawArgs = process.argv.slice(2);
const separator = rawArgs.indexOf('--');
const flags = separator === -1 ? rawArgs : rawArgs.slice(0, separator);
const command = separator === -1 ? [] : rawArgs.slice(separator + 1);

if (command.length === 0) {
  console.error(
    'Usage: node scripts/with-db.js [--test] [--external] [--port=N] -- <command> [args...]',
  );
  process.exit(1);
}

const isTest = flags.includes('--test');
const forceExternal = flags.includes('--external');
const portFlag = flags.find((flag) => flag.startsWith('--port='));
const port = portFlag ? Number(portFlag.split('=')[1]) : isTest ? 5433 : 5432;

function loopbackHost(value) {
  if (!value) return true;
  try {
    return ['', 'localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(value).hostname);
  } catch {
    return false;
  }
}

const shouldStartDb = !forceExternal && loopbackHost(process.env.DATABASE_URL);

let db;
let server;
let child;
let stopping = false;
let finalized = false;

function finalize(code) {
  if (finalized) return;
  finalized = true;
  process.exit(code);
}

async function stopDb() {
  if (server) await server.stop().catch(() => {});
  if (db) await db.close().catch(() => {});
}

function stop(code) {
  if (stopping) return;
  stopping = true;
  if (child && child.exitCode === null) {
    child.kill('SIGTERM');
    child.once('exit', () => stopDb().finally(() => finalize(code)));
    setTimeout(() => stopDb().finally(() => finalize(code)), 3000).unref();
  } else {
    stopDb().finally(() => finalize(code));
  }
}

async function startSocket(database, initialPort) {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidatePort = initialPort + attempt;
    const candidate = new PGLiteSocketServer({
      db: database,
      port: candidatePort,
      host: '127.0.0.1',
      maxConnections: 5,
    });
    try {
      await candidate.start();
      return { server: candidate, port: candidatePort };
    } catch (error) {
      await candidate.stop().catch(() => {});
      if (error.code !== 'EADDRINUSE') throw error;
    }
  }
  throw new Error(`No free port found starting at ${initialPort}`);
}

async function main() {
  let env = { ...process.env };

  if (shouldStartDb) {
    db = await PGlite.create(isTest ? undefined : './.pgdata');
    const started = await startSocket(db, port);
    server = started.server;

    const url = `postgresql://postgres:postgres@127.0.0.1:${started.port}/postgres`;
    env = { ...env, DATABASE_URL: url };
    if (isTest) env.DATABASE_URL_TEST = url;
    console.log(`[skyroute-db] ready at ${url}`);
  } else {
    console.log('[skyroute-db] using configured DATABASE_URL');
  }

  const spawnOptions = { stdio: 'inherit', env };
  child =
    process.platform === 'win32'
      ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', command.join(' ')], spawnOptions)
      : spawn(command[0], command.slice(1), spawnOptions);

  child.on('exit', (code, signal) => finalize(code ?? (signal ? 1 : 0)));
  child.on('error', (error) => {
    console.error('[skyroute-db] failed to start command:', error);
    stop(1);
  });

  process.on('SIGINT', () => stop(130));
  process.on('SIGTERM', () => stop(143));
}

main().catch((error) => {
  console.error('[skyroute-db] startup failed:', error);
  stop(1);
});
