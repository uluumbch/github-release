#!/usr/bin/env node
// github-release-skill — cross-platform installer.
//
// Usage:
//   npx -y github:uluumbch/github-release         # recommended
//   npx -y github-release-skill                # after npm publish
//   node bin/install.js [flags]
//
// Detects installed AI agents and installs the release skill into each one.
// Pure Node stdlib — zero runtime deps.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const REPO = 'uluumbch/github-release';
const SKILL_NAME = 'release';
const PLUGIN_NAME = 'github-release';

// ── Args ──────────────────────────────────────────────────────────────────────
function parseArgs(argv) {
  const opts = { dryRun: false, force: false, uninstall: false, help: false, only: [] };
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case '--dry-run':   opts.dryRun = true; break;
      case '--force':     opts.force = true; break;
      case '--uninstall': case '-u': opts.uninstall = true; break;
      case '-h': case '--help': opts.help = true; break;
      case '--only': {
        const v = argv[++i];
        if (!v) die('--only requires an argument (e.g. --only claude)');
        opts.only.push(v);
        break;
      }
      case '--': break;
      default: die(`unknown flag: ${argv[i]}\nrun with --help for usage`);
    }
  }
  return opts;
}

function die(msg) { process.stderr.write(`error: ${msg}\n`); process.exit(2); }

// ── Colors ────────────────────────────────────────────────────────────────────
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  green:  (s) => useColor ? `\x1b[32m${s}\x1b[0m` : s,
  yellow: (s) => useColor ? `\x1b[33m${s}\x1b[0m` : s,
  red:    (s) => useColor ? `\x1b[31m${s}\x1b[0m` : s,
  dim:    (s) => useColor ? `\x1b[2m${s}\x1b[0m` : s,
  bold:   (s) => useColor ? `\x1b[1m${s}\x1b[0m` : s,
};

const say  = (s) => process.stdout.write(c.yellow(s) + '\n');
const ok   = (s) => process.stdout.write(c.green('  ✓ ' + s) + '\n');
const note = (s) => process.stdout.write(c.dim('  ' + s) + '\n');
const warn = (s) => process.stderr.write(c.red('  ✗ ' + s) + '\n');

// ── Helpers ───────────────────────────────────────────────────────────────────
const IS_WIN = process.platform === 'win32';

function hasCmd(cmd) {
  try {
    const r = IS_WIN
      ? cp.spawnSync('where', [cmd], { stdio: 'ignore' })
      : cp.spawnSync('sh', ['-c', `command -v '${cmd}'`], { stdio: 'ignore' });
    return r.status === 0;
  } catch (_) { return false; }
}

function run(cmd, args, opts) {
  process.stdout.write(c.dim(`  $ ${cmd} ${args.join(' ')}`) + '\n');
  const r = IS_WIN
    ? cp.spawnSync(`${cmd} ${args.join(' ')}`, [], Object.assign({ shell: true, stdio: 'inherit' }, opts))
    : cp.spawnSync(cmd, args, Object.assign({ stdio: 'inherit' }, opts));
  return (r.status || 0) === 0;
}

function capture(cmd, args) {
  try {
    const r = IS_WIN
      ? cp.spawnSync(`${cmd} ${args.join(' ')}`, [], { shell: true, encoding: 'utf8' })
      : cp.spawnSync(cmd, args, { encoding: 'utf8' });
    return { ok: r.status === 0, out: r.stdout || '' };
  } catch (_) { return { ok: false, out: '' }; }
}

function repoRoot() {
  const here = path.dirname(__filename);
  const root = path.resolve(here, '..');
  return fs.existsSync(path.join(root, 'skills', SKILL_NAME, 'SKILL.md')) ? root : null;
}

function claudeConfigDir() {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

// ── Detect agents ─────────────────────────────────────────────────────────────
const AGENTS = [
  { id: 'claude',   label: 'Claude Code',   detect: () => hasCmd('claude') },
  { id: 'cursor',   label: 'Cursor',        detect: () => hasCmd('cursor') || macApp('Cursor'), profile: 'cursor' },
  { id: 'windsurf', label: 'Windsurf',      detect: () => hasCmd('windsurf') || macApp('Windsurf'), profile: 'windsurf' },
  { id: 'codex',    label: 'Codex CLI',     detect: () => hasCmd('codex'), profile: 'codex' },
  { id: 'cline',    label: 'Cline',         detect: () => vscodeExt('cline'), profile: 'cline' },
  { id: 'roo',      label: 'Roo Code',      detect: () => vscodeExt('roo'), profile: 'roo' },
  { id: 'continue', label: 'Continue',      detect: () => vscodeExt('continue'), profile: 'continue' },
  { id: 'copilot',  label: 'GitHub Copilot',detect: () => vscodeExt('github.copilot'), profile: 'github-copilot' },
];

function macApp(name) {
  if (process.platform !== 'darwin') return false;
  return ['/Applications', path.join(os.homedir(), 'Applications')]
    .some(d => fs.existsSync(path.join(d, `${name}.app`)));
}

function vscodeExt(needle) {
  const re = new RegExp(needle, 'i');
  const dirs = [
    path.join(os.homedir(), '.vscode/extensions'),
    path.join(os.homedir(), '.cursor/extensions'),
    path.join(os.homedir(), '.windsurf/extensions'),
  ];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    try { if (fs.readdirSync(d).some(e => re.test(e))) return true; } catch (_) {}
  }
  return false;
}

// ── Claude Code install ────────────────────────────────────────────────────────
function installClaude(opts) {
  say('→ Claude Code detected');

  if (!opts.force) {
    const { ok: listed, out } = capture('claude', ['plugin', 'list']);
    if (listed && out.includes(PLUGIN_NAME)) {
      note(`${PLUGIN_NAME} plugin already installed (--force to reinstall)`);
      return 'skip';
    }
  }

  const dryRun = opts.dryRun;

  if (dryRun) {
    note(`would run: claude plugin marketplace add ${REPO}`);
    note(`would run: claude plugin install ${PLUGIN_NAME}@${SKILL_NAME}`);
    return 'ok';
  }

  const r1 = run('claude', ['plugin', 'marketplace', 'add', REPO]);
  const r2 = run('claude', ['plugin', 'install', `${PLUGIN_NAME}@${SKILL_NAME}`]);

  if (r1 && r2) {
    ok('Claude Code plugin installed');
    return 'ok';
  }

  // Plugin install failed — fall back to direct skill file copy
  warn('Plugin install failed — falling back to direct skill file copy');
  return installManual(opts, claudeConfigDir()) ? 'ok' : 'fail';
}

// ── Manual install (direct file copy) ─────────────────────────────────────────
function installManual(opts, configDir) {
  const root = repoRoot();
  if (!root) {
    warn('Cannot locate skill files — run from a local clone');
    return false;
  }

  const src  = path.join(root, 'skills', SKILL_NAME, 'SKILL.md');
  const dest = path.join(configDir, 'skills', SKILL_NAME, 'SKILL.md');

  if (opts.dryRun) {
    note(`would copy: ${src} → ${dest}`);
    return true;
  }

  fs.mkdirSync(path.dirname(dest), { recursive: true });

  if (fs.existsSync(dest) && !opts.force) {
    note(`${dest} already exists (--force to overwrite)`);
    return true;
  }

  fs.copyFileSync(src, dest);
  ok(`skill file installed: ${dest}`);
  return true;
}

// ── Cursor / Windsurf / Codex / Cline etc. via npx skills ──────────────────────
function installViaSkills(agent, opts) {
  say(`→ ${agent.label} detected`);
  const args = ['-y', 'skills', 'add', REPO, '--skill', '*', '-a', agent.profile, '--yes'];
  if (opts.dryRun) {
    note(`would run: npx ${args.join(' ')}`);
    return 'ok';
  }
  return run('npx', args) ? 'ok' : 'fail';
}

// ── Uninstall ─────────────────────────────────────────────────────────────────
function uninstall(opts) {
  say('→ uninstalling github-release skill');

  // Claude Code — plugin uninstall
  if (hasCmd('claude')) {
    const { ok: listed, out } = capture('claude', ['plugin', 'list']);
    if (listed && out.includes(PLUGIN_NAME)) {
      if (!opts.dryRun) run('claude', ['plugin', 'uninstall', `${PLUGIN_NAME}@${SKILL_NAME}`]);
      else note(`would run: claude plugin uninstall ${PLUGIN_NAME}@${SKILL_NAME}`);
    } else {
      note('Claude Code plugin not installed — skipping');
    }
  }

  // Direct skill file
  const skillFile = path.join(claudeConfigDir(), 'skills', SKILL_NAME, 'SKILL.md');
  if (fs.existsSync(skillFile)) {
    if (!opts.dryRun) {
      try {
        fs.unlinkSync(skillFile);
        const dir = path.dirname(skillFile);
        if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
      } catch (_) {}
    }
    note(`removed: ${skillFile}`);
  }

  ok('uninstall done');
  note('For Cursor/Windsurf/Cline: remove via your IDE skill manager');
}

// ── Help ──────────────────────────────────────────────────────────────────────
function printHelp() {
  process.stdout.write(`
github-release-skill — install the GitHub release automation skill

USAGE
  npx -y github:uluumbch/github-release          auto-detect + install
  npx -y github:uluumbch/github-release -- --only claude
  node bin/install.js [flags]

FLAGS
  --dry-run       Print what would run, do nothing
  --force         Re-install even if already installed
  --only <agent>  Install only for specific agent: claude, cursor, windsurf,
                  codex, cline, roo, continue, copilot
  --uninstall, -u Remove the skill from all detected agents
  -h, --help      Show this help

WHAT GETS INSTALLED
  Claude Code     Plugin via marketplace + claude plugin install
  Cursor/Windsurf Skills via npx skills add
  Others          Skills via npx skills add

AFTER INSTALL
  Say "create release", "make a release", "I just merged to main",
  or type /release in Claude Code to trigger the skill.

ISSUES
  https://github.com/${REPO}/issues
`);
}

// ── Main ──────────────────────────────────────────────────────────────────────
function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.help) { printHelp(); return 0; }

  const nodeVer = parseInt(process.versions.node.split('.')[0], 10);
  if (nodeVer < 18) die(`Node ${process.versions.node} too old — need Node ≥18`);

  process.stdout.write('\n');
  say(`github-release-skill installer`);
  note(`https://github.com/${REPO}`);
  if (opts.dryRun) note('dry run — nothing will be written');
  process.stdout.write('\n');

  if (opts.uninstall) {
    uninstall(opts);
    return 0;
  }

  const want = (id) => opts.only.length === 0 || opts.only.includes(id);
  const detected = AGENTS.filter(a => want(a.id) && a.detect());

  if (detected.length === 0 && opts.only.length === 0) {
    warn('No supported AI agents detected');
    note('Supported: claude, cursor, windsurf, codex, cline, roo, continue, copilot');
    note('Force a specific agent: --only claude');
    return 1;
  }

  const results = { installed: [], skipped: [], failed: [] };

  for (const agent of detected) {
    let result;
    if (agent.id === 'claude') {
      result = installClaude(opts);
    } else if (agent.profile) {
      result = installViaSkills(agent, opts);
    } else {
      note(`${agent.label}: manual install only`);
      result = 'skip';
    }
    process.stdout.write('\n');
    if (result === 'ok')   results.installed.push(agent.label);
    if (result === 'skip') results.skipped.push(agent.label);
    if (result === 'fail') results.failed.push(agent.label);
  }

  // Nothing detected, but --only was passed — try manual install into Claude config
  if (detected.length === 0 && opts.only.length > 0) {
    note(`No agents matched --only filter: ${opts.only.join(', ')}`);
  }

  // Summary
  say('done');
  if (results.installed.length) ok(`installed: ${results.installed.join(', ')}`);
  if (results.skipped.length)   note(`skipped (already installed): ${results.skipped.join(', ')}`);
  if (results.failed.length)    warn(`failed: ${results.failed.join(', ')}`);

  process.stdout.write('\n');
  note('Trigger: say "create release" or "/release" in any session');
  note(`Uninstall: npx -y github:${REPO} -- --uninstall`);
  process.stdout.write('\n');

  return results.failed.length > 0 && results.installed.length === 0 ? 1 : 0;
}

process.exit(main());
