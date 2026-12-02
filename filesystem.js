const DEFAULT_FS = {
  name: '/',
  type: 'dir',
  children: {
    home: {
      type: 'dir',
      children: {
        guest: {
          type: 'dir',
          children: {
            'readme.txt': {
              type: 'file',
              content: 'Welcome to WebConsole!\nType "help" to see available commands.'
            },
            projects: {
              type: 'dir',
              children: {
                'hello.js': {
                  type: 'file',
                  content: 'console.log("Hello from the virtual filesystem!");'
                }
              }
            }
          }
        }
      }
    }
  }
};

export class FileSystem {
  constructor() {
    const saved = localStorage.getItem('webconsole_fs');
    this.root = saved ? JSON.parse(saved) : structuredClone(DEFAULT_FS);
    this.cwd = ['home', 'guest'];
  }

  save() {
    localStorage.setItem('webconsole_fs', JSON.stringify(this.root));
  }

  reset() {
    this.root = structuredClone(DEFAULT_FS);
    this.cwd = ['home', 'guest'];
    this.save();
  }

  getPathString() {
    if (this.cwd.length === 2 && this.cwd[0] === 'home' && this.cwd[1] === 'guest') {
      return '~';
    }
    return '/' + this.cwd.join('/');
  }

  resolvePath(pathStr) {
    if (!pathStr || pathStr === '.') return [...this.cwd];
    if (pathStr === '~') return ['home', 'guest'];

    let parts = pathStr.startsWith('/') ? [] : [...this.cwd];
    if (pathStr.startsWith('~/')) {
      parts = ['home', 'guest'];
      pathStr = pathStr.slice(2);
    }

    for (const part of pathStr.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') {
        if (parts.length > 0) parts.pop();
      } else {
        parts.push(part);
      }
    }
    return parts;
  }

  getNode(pathArray) {
    let current = this.root;
    for (const part of pathArray) {
      if (current.type !== 'dir' || !current.children[part]) {
        return null;
      }
      current = current.children[part];
    }
    return current;
  }

  ls(targetPath) {
    const resolved = this.resolvePath(targetPath);
    const node = this.getNode(resolved);
    if (!node) return { error: `ls: cannot access '${targetPath}': No such file or directory` };
    if (node.type === 'file') return { items: [{ name: resolved[resolved.length - 1], type: 'file' }] };

    const items = Object.entries(node.children).map(([name, child]) => ({
      name,
      type: child.type
    }));
    return { items };
  }

  cd(targetPath) {
    const resolved = this.resolvePath(targetPath || '~');
    const node = this.getNode(resolved);
    if (!node) return `cd: ${targetPath}: No such file or directory`;
    if (node.type !== 'dir') return `cd: ${targetPath}: Not a directory`;
    this.cwd = resolved;
    return null;
  }

  mkdir(dirName) {
    if (!dirName) return 'mkdir: missing operand';
    const currentDir = this.getNode(this.cwd);
    if (currentDir.children[dirName]) {
      return `mkdir: cannot create directory '${dirName}': File exists`;
    }
    currentDir.children[dirName] = { type: 'dir', children: {} };
    this.save();
    return null;
  }

  touch(fileName) {
    if (!fileName) return 'touch: missing file operand';
    const currentDir = this.getNode(this.cwd);
    if (!currentDir.children[fileName]) {
      currentDir.children[fileName] = { type: 'file', content: '' };
      this.save();
    }
    return null;
  }

  write(fileName, content) {
    if (!fileName) return 'write: missing file operand';
    const currentDir = this.getNode(this.cwd);
    currentDir.children[fileName] = { type: 'file', content };
    this.save();
    return null;
  }

  cat(fileName) {
    if (!fileName) return { error: 'cat: missing file operand' };
    const resolved = this.resolvePath(fileName);
    const node = this.getNode(resolved);
    if (!node) return { error: `cat: ${fileName}: No such file or directory` };
    if (node.type === 'dir') return { error: `cat: ${fileName}: Is a directory` };
    return { content: node.content };
  }

  rm(targetName) {
    if (!targetName) return 'rm: missing operand';
    const currentDir = this.getNode(this.cwd);
    if (!currentDir.children[targetName]) {
      return `rm: cannot remove '${targetName}': No such file or directory`;
    }
    delete currentDir.children[targetName];
    this.save();
    return null;
  }
}
