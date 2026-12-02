import { FileSystem } from './filesystem.js';
import { PackageManager, generateCowsay } from './packages.js';

const fs = new FileSystem();
const pkgManager = new PackageManager();

// Terminal Elements
const outputEl = document.getElementById('output');
const inputEl = document.getElementById('command-input');
const inputLineEl = document.querySelector('.input-line');
const promptEl = document.getElementById('prompt');
const terminalBody = document.getElementById('terminal-body');
const titleEl = document.querySelector('.title');

// Nano Elements
const nanoEditor = document.getElementById('nano-editor');
const nanoFilename = document.getElementById('nano-filename');
const nanoStatus = document.getElementById('nano-status');
const nanoTextarea = document.getElementById('nano-textarea');

let commandHistory = [];
let historyIndex = -1;
let activeNanoPath = null;
let isBusy = false;

function updatePrompt() {
  const path = fs.getPathString();
  promptEl.textContent = `guest@webconsole:${path}$`;
  titleEl.textContent = `guest@webconsole: ${path}`;
}

function printLine(text = '', className = '') {
  const div = document.createElement('div');
  div.className = `line ${className}`.trim();
  div.textContent = text;
  outputEl.appendChild(div);
  terminalBody.scrollTop = terminalBody.scrollHeight;
}

function printHTML(html) {
  const div = document.createElement('div');
  div.className = 'line';
  div.innerHTML = html;
  outputEl.appendChild(div);
  terminalBody.scrollTop = terminalBody.scrollHeight;
}

// --- Nano Editor Controls ---
function openNano(fileData) {
  activeNanoPath = fileData.resolvedPath;
  nanoFilename.textContent = `File: ${fileData.fileName}`;
  nanoStatus.textContent = '';
  nanoTextarea.value = fileData.content;

  terminalBody.classList.add('hidden');
  nanoEditor.classList.remove('hidden');
  nanoTextarea.focus();
}

function closeNano() {
  activeNanoPath = null;
  nanoEditor.classList.add('hidden');
  terminalBody.classList.remove('hidden');
  inputEl.focus();
}

nanoTextarea.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === 'o') {
    e.preventDefault();
    if (activeNanoPath) {
      fs.writeFile(activeNanoPath, nanoTextarea.value);
      nanoStatus.textContent = '[ Wrote file ]';
      setTimeout(() => { nanoStatus.textContent = ''; }, 2000);
    }
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'x') {
    e.preventDefault();
    closeNano();
  }
});

// --- Boot / Restart Sequence ---
function bootSystem() {
  isBusy = true;
  inputLineEl.classList.add('hidden');
  outputEl.innerHTML = '';
  commandHistory = [];
  historyIndex = -1;
  fs.cwd = ['home', 'guest'];
  updatePrompt();

  const bootSteps = [
    { text: 'WebConsole BIOS v2.4 initializing...', delay: 100 },
    { text: 'Mounting virtual filesystem... [OK]', delay: 400 },
    { text: 'Starting shell session for guest... [OK]', delay: 750 }
  ];

  bootSteps.forEach(step => {
    setTimeout(() => printLine(step.text), step.delay);
  });

  setTimeout(() => {
    outputEl.innerHTML = '';
    printLine('WebConsole OS v1.0.0', 'success');
    printLine('Type "help" to see available commands.\n');
    inputLineEl.classList.remove('hidden');
    isBusy = false;
    inputEl.focus();
  }, 1150);
}

// --- Shared APT / APT-GET Handler ---
async function handleApt(args) {
  const subcommand = args[0];
  const target = args[1];

  if (subcommand === 'update') {
    await pkgManager.update(printLine);
  } else if (subcommand === 'install') {
    await pkgManager.install(target, printLine);
  } else {
    printLine('Usage: apt [update | install <package>]', 'error');
  }
}

// --- Shell Commands ---
const commands = {
  help() {
    printLine('Available commands:', 'success');
    printLine('  help                 Show this list of commands');
    printLine('  ls [path]            List files and directories');
    printLine('  cd [path]            Change current directory');
    printLine('  nano <file>          Open or create a file in the text editor');
    printLine('  apt update           Refresh package repository lists');
    printLine('  apt install <pkg>    Install a package (e.g., cowsay)');
    printLine('  apt-get <cmd>        Alias for apt (update / install)');
    if (pkgManager.hasPackage('cowsay')) {
      printLine('  cowsay [message]     Generate an ASCII cow with your message');
    }
    printLine('  restart              Reboot the console session');
  },

  ls(args) {
    const res = fs.ls(args[0]);
    if (res.error) return printLine(res.error, 'error');
    if (res.items.length === 0) return;

    const formatted = res.items
      .map(item => `<span class="${item.type}">${item.name}${item.type === 'dir' ? '/' : ''}</span>`)
      .join('   ');
    printHTML(formatted);
  },

  cd(args) {
    const err = fs.cd(args[0]);
    if (err) printLine(err, 'error');
    else updatePrompt();
  },

  nano(args) {
    const res = fs.openFile(args[0]);
    if (res.error) return printLine(res.error, 'error');
    openNano(res);
  },

  async apt(args) {
    await handleApt(args);
  },

  async 'apt-get'(args) {
    await handleApt(args);
  },

  cowsay(args) {
    if (!pkgManager.hasPackage('cowsay')) {
      printLine("Command 'cowsay' not found, but can be installed with:", 'error');
      printLine('  apt install cowsay');
      return;
    }
    printLine(generateCowsay(args));
  },

  restart() {
    printLine('System is restarting...', 'success');
    setTimeout(bootSystem, 400);
  }
};

async function executeCommand(rawInput) {
  if (isBusy) return;

  const trimmed = rawInput.trim();
  printLine(`${promptEl.textContent} ${rawInput}`, 'prompt-echo');

  if (!trimmed) return;

  commandHistory.push(rawInput);
  historyIndex = commandHistory.length;

  const [cmd, ...args] = trimmed.split(/\s+/);

  if (commands[cmd]) {
    isBusy = true;
    inputLineEl.classList.add('hidden');
    await commands[cmd](args);
    if (cmd !== 'restart') {
      isBusy = false;
      inputLineEl.classList.remove('hidden');
      inputEl.focus();
    }
  } else {
    printLine(`${cmd}: command not found. Type "help" for available commands.`, 'error');
  }
}

// --- Input & Autocomplete Listeners ---
inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const val = inputEl.value;
    inputEl.value = '';
    executeCommand(val);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (historyIndex > 0) {
      historyIndex--;
      inputEl.value = commandHistory[historyIndex];
    }
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (historyIndex < commandHistory.length - 1) {
      historyIndex++;
      inputEl.value = commandHistory[historyIndex];
    } else {
      historyIndex = commandHistory.length;
      inputEl.value = '';
    }
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const parts = inputEl.value.split(/\s+/);
    const currentWord = parts[parts.length - 1];
    if (!currentWord) return;

    if (parts.length === 1) {
      const availableCmds = Object.keys(commands).filter(
        c => c !== 'cowsay' || pkgManager.hasPackage('cowsay')
      );
      const match = availableCmds.find(c => c.startsWith(currentWord));
      if (match) inputEl.value = match + ' ';
    } else if (
      (parts[0] === 'apt' || parts[0] === 'apt-get') &&
      parts[1] === 'install' &&
      parts.length === 3
    ) {
      const match = Object.keys(pkgManager.repository).find(p => p.startsWith(currentWord));
      if (match) {
        parts[2] = match;
        inputEl.value = parts.join(' ');
      }
    } else {
      const { items } = fs.ls();
      const match = items?.find(i => i.name.startsWith(currentWord));
      if (match) {
        parts[parts.length - 1] = match.name;
        inputEl.value = parts.join(' ');
      }
    }
  }
});

terminalBody.addEventListener('click', () => {
  if (!isBusy) inputEl.focus();
});

// Start initial session
bootSystem();
