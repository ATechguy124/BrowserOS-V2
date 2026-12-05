class AtherShell {
    constructor() {
        this.cwd = AtherVFS.getHomePath();
    }

    parseArgs(input) {
        const regex = /[^\s"']+|"([^"]*)"|'([^']*)'/g;
        const args = [];
        let match;
        while ((match = regex.exec(input)) !== null) {
            args.push(match[1] ?? match[2] ?? match[0]);
        }
        return args;
    }

    execute(rawInput) {
        const tokens = this.parseArgs(rawInput.trim());
        if (tokens.length === 0) return "";

        const cmd = tokens[0];
        const args = tokens.slice(1);

        if (this.commands[cmd]) {
            return this.commands[cmd].call(this, args);
        }
        return `Command not found: ${cmd}. Type 'help' for available commands.`;
    }

    getPrompt() {
        const home = AtherVFS.getHomePath();
        const displayPath = this.cwd.startsWith(home)
            ? "~" + this.cwd.slice(home.length)
            : this.cwd;
        return `${AtherConfig.userName.toLowerCase()}@atheros:${displayPath}$`;
    }

    commands = {
        help() {
            return [
                "Available commands:",
                "  pwd              - Print working directory",
                "  ls [path]        - List directory contents",
                "  cd [path]        - Change directory",
                "  cat <file>       - Display file contents",
                "  nano <file>      - Edit or create a file in terminal",
                "  touch <file>     - Create an empty file",
                "  mkdir <dir>      - Create a directory",
                "  cp <src> <dest>  - Copy a file or directory",
                "  mv <src> <dest>  - Move or rename a file/directory",
                "  rm [-r] <target> - Remove a file or directory",
                "  tree [path]      - Display directory tree",
                "  find [path] <q>  - Search files/folders by name",
                "  whoami, date, clear, resetfs"
            ].join("\n");
        },

        pwd() {
            return this.cwd;
        },

        cd(args) {
            const target = args[0] || "~";
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);

            if (!node) return `cd: ${target}: No such file or directory`;
            if (node.type !== "dir") return `cd: ${target}: Not a directory`;

            this.cwd = resolved;
            return "";
        },

        ls(args) {
            const target = args[0] || ".";
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);

            if (!node) return `ls: cannot access '${target}': No such file or directory`;
            if (node.type === "file") return target;

            const entries = Object.keys(node.children).sort();
            if (entries.length === 0) return "";

            return entries.map(name => {
                return node.children[name].type === "dir" ? `${name}/` : name;
            }).join("  ");
        },

        cat(args) {
            if (!args[0]) return "cat: missing file operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[0]);
            const node = AtherVFS.getNode(resolved);

            if (!node) return `cat: ${args[0]}: No such file or directory`;
            if (node.type === "dir") return `cat: ${args[0]}: Is a directory`;

            return node.content;
        },

        nano(args) {
            const target = args[0] || "untitled.txt";
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);

            if (node && node.type === "dir") {
                return `nano: ${target}: Is a directory`;
            }

            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (!parent || parent.type !== "dir") {
                return `nano: cannot open '${target}': No such directory`;
            }

            return {
                action: "nano",
                path: resolved,
                fileName: name,
                content: node ? node.content : "",
                isNew: !node
            };
        },

        touch(args) {
            if (!args[0]) return "touch: missing file operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[0]);
            const existing = AtherVFS.getNode(resolved);

            if (existing) return "";

            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (!parent || parent.type !== "dir") {
                return `touch: cannot touch '${args[0]}': No such directory`;
            }

            parent.children[name] = { type: "file", content: "" };
            AtherVFS.save();
            return "";
        },

        mkdir(args) {
            if (!args[0]) return "mkdir: missing operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[0]);
            if (AtherVFS.getNode(resolved)) {
                return `mkdir: cannot create directory '${args[0]}': File exists`;
            }

            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (!parent || parent.type !== "dir") {
                return `mkdir: cannot create directory '${args[0]}': No such file or directory`;
            }

            parent.children[name] = { type: "dir", children: {} };
            AtherVFS.save();
            return "";
        },

        rm(args) {
            const recursive = args.includes("-r") || args.includes("-rf");
            const targets = args.filter(a => !a.startsWith("-"));
            if (targets.length === 0) return "rm: missing operand";

            const target = targets[0];
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            if (resolved === "/") return "rm: cannot remove root directory '/'";

            const node = AtherVFS.getNode(resolved);
            if (!node) return `rm: cannot remove '${target}': No such file or directory`;
            if (node.type === "dir" && !recursive) {
                return `rm: cannot remove '${target}': Is a directory (use -r)`;
            }

            const { parent, name } = AtherVFS.getParentAndName(resolved);
            delete parent.children[name];
            AtherVFS.save();
            return "";
        },

        cp(args) {
            if (args.length < 2) return "cp: missing file operand";
            const srcPath = AtherVFS.resolvePath(this.cwd, args[0]);
            const destPath = AtherVFS.resolvePath(this.cwd, args[1]);

            const srcNode = AtherVFS.getNode(srcPath);
            if (!srcNode) return `cp: cannot stat '${args[0]}': No such file or directory`;

            const destNode = AtherVFS.getNode(destPath);
            if (destNode && destNode.type === "dir") {
                const { name } = AtherVFS.getParentAndName(srcPath);
                destNode.children[name] = AtherVFS.cloneNode(srcNode);
            } else {
                const { parent, name } = AtherVFS.getParentAndName(destPath);
                if (!parent || parent.type !== "dir") {
                    return `cp: cannot create '${args[1]}': No such directory`;
                }
                parent.children[name] = AtherVFS.cloneNode(srcNode);
            }

            AtherVFS.save();
            return "";
        },

        mv(args) {
            if (args.length < 2) return "mv: missing file operand";
            const srcPath = AtherVFS.resolvePath(this.cwd, args[0]);
            const destPath = AtherVFS.resolvePath(this.cwd, args[1]);

            if (srcPath === "/") return "mv: cannot move root directory";
            const srcNode = AtherVFS.getNode(srcPath);
            if (!srcNode) return `mv: cannot stat '${args[0]}': No such file or directory`;

            const copyError = this.commands.cp.call(this, args);
            if (copyError) return copyError;

            const { parent, name } = AtherVFS.getParentAndName(srcPath);
            delete parent.children[name];
            AtherVFS.save();
            return "";
        },

        tree(args) {
            const target = args[0] || ".";
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const rootNode = AtherVFS.getNode(resolved);

            if (!rootNode) return `tree: '${target}': No such file or directory`;
            const lines = [target];

            const walk = (node, prefix) => {
                if (node.type !== "dir") return;
                const keys = Object.keys(node.children).sort();
                keys.forEach((key, index) => {
                    const isLast = index === keys.length - 1;
                    const connector = isLast ? "└── " : "├── ";
                    const child = node.children[key];
                    lines.push(`${prefix}${connector}${key}${child.type === "dir" ? "/" : ""}`);
                    if (child.type === "dir") {
                        walk(child, prefix + (isLast ? "    " : "│   "));
                    }
                });
            };

            walk(rootNode, "");
            return lines.join("\n");
        },

        find(args) {
            let searchPath = ".";
            let query = "";

            if (args.length === 1) {
                query = args[0];
            } else if (args.length >= 2) {
                searchPath = args[0];
                query = args[1];
            }

            const resolved = AtherVFS.resolvePath(this.cwd, searchPath);
            const startNode = AtherVFS.getNode(resolved);
            if (!startNode) return `find: '${searchPath}': No such file or directory`;

            const results = [];
            const search = (node, currentPath) => {
                const baseName = currentPath.split("/").pop() || "/";
                if (!query || baseName.includes(query)) {
                    results.push(currentPath);
                }
                if (node.type === "dir") {
                    for (const key of Object.keys(node.children)) {
                        const nextPath = currentPath === "/" ? `/${key}` : `${currentPath}/${key}`;
                        search(node.children[key], nextPath);
                    }
                }
            };

            search(startNode, resolved);
            return results.join("\n");
        },

        whoami() {
            return AtherConfig.userName;
        },

        date() {
            return new Date().toString();
        },

        resetfs() {
            AtherVFS.reset();
            this.cwd = AtherVFS.getHomePath();
            return "File system reset to factory defaults.";
        }
    };
}
