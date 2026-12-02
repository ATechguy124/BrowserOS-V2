import { FileSystem } from './filesystem.js';

const fs = new FileSystem();
const outputEl = document.getElementById('output');
const inputEl = document.getElementById('command-input');
const promptEl = document.getElementById('prompt');
const terminalBody = document.getElementById('terminal-body');
const titleEl = document.querySelector('.title');

let commandHistory = [];
let historyIndex = -1;

function updatePrompt() {
  const path = fs.getPathString();
  promptEl.textContent = `guest@webconsole:${path}$`;
  titleEl.textContent = `guest@webconsole: ${path}`; }  function printLine(text = '', className = '') { const div = document.createElement('div'); div.className = `line ${className}`.trim();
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

const commands = {
  help() {
    printLine('Available commands:', 'success');
    printLine('  help                 Show this help message');
    printLine('  clear                Clear the terminal screen');
    printLine('  ls [path]            List directory contents');
    printLine('  cd [path]            Change directory');
    printLine('  pwd                  Print working directory');
    printLine('  mkdir <name>         Create a new directory');
    printLine('  touch <file>         Create an empty file');
    printLine('  write <file> <text>  Write text to a file');
    printLine('  cat <file>           Display file contents');
    printLine('  rm <name>            Remove a file or directory');
    printLine('  echo <text>          Print text to the console');
    printLine('  whoami               Display current user');
    printLine('  date                 Show current date and time');
    printLine('  reset                Reset filesystem to default');
  },

  clear() {
    outputEl.innerHTML = '';
  },

  pwd() {
    printLine('/' + fs.cwd.join('/'));
  },

  whoami() {
    printLine('guest');
  },

  date() {
    printLine(new Date().toString());
  },

  echo(args) {
    printLine(args.join(' '));
  },

  ls(args) {
    const res = fs.ls(args[0]);
    if (res.error) return printLine(res.error, 'error');
    if (res.items.length === 0) return;

    const formatted = res.items
      .map(item => `<span class="${item.type}">${item.name}${item.type === 'dir' ? '/' : ''}</span>`) .join('   '); printHTML(formatted); },  cd(args) { const err = fs.cd(args[0]); if (err) printLine(err, 'error'); else updatePrompt(); },  mkdir(args) { const err = fs.mkdir(args[0]); if (err) printLine(err, 'error'); },  touch(args) { const err = fs.touch(args[0]); if (err) printLine(err, 'error'); },  write(args) { const fileName = args[0]; const content = args.slice(1).join(' '); const err = fs.write(fileName, content); if (err) printLine(err, 'error'); },  cat(args) { const res = fs.cat(args[0]); if (res.error) printLine(res.error, 'error'); else printLine(res.content); },  rm(args) { const err = fs.rm(args[0]); if (err) printLine(err, 'error'); },  reset() { fs.reset(); updatePrompt(); printLine('Filesystem reset to default.', 'success'); } };  function executeCommand(rawInput) { const trimmed = rawInput.trim(); printLine(`${promptEl.textContent} ${rawInput}`, 'prompt-echo');  if (!trimmed) return;  commandHistory.push(rawInput); historyIndex = commandHistory.length;  const [cmd, ...args] = trimmed.split(/\s+/);  if (commands[cmd]) { commands[cmd](args); } else { printLine(`${cmd}: command not found. Type "help" for a list of commands.`, 'error');
  }
}

// Event Listeners
inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    executeCommand(inputEl.value);
    inputEl.value = '';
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
      // Autocomplete command
      const match = Object.keys(commands).find(c => c.startsWith(currentWord));
      if (match) inputEl.value = match + ' ';
    } else {
      // Autocomplete file/folder in current directory
      const { items } = fs.ls();
      const match = items?.find(i => i.name.startsWith(currentWord));
      if (match) {
        parts[parts.length - 1] = match.name;
        inputEl.value = parts.join(' ');
      }
    }
  }
});

// Keep input focused when clicking anywhere in the terminal
terminalBody.addEventListener('click', () => inputEl.focus());

// Boot message
updatePrompt();
printLine('WebConsole OS v1.0.0', 'success');
printLine('Type "help" to view available commands.\n');
