class AtherShell {
    constructor() {
        this.cwd = AtherVFS.getHomePath();
        this.prevCwd = this.cwd;
        this.dirStack = [];
        this.bootTime = Date.now();
        this.currentUser = AtherConfig.userName.toLowerCase();
        this.history = [];
        this.aliases = {
            ll: "ls -la",
            la: "ls -a"
        };
        this.env = {
            USER: this.currentUser,
            HOME: AtherVFS.getHomePath(),
            SHELL: "/bin/bash",
            PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
            HOSTNAME: "atheros",
            OS: AtherConfig.osName
        };
        this.processes = [
            { pid: 1, name: "systemd", cpu: "0.1%", mem: "0.4%", state: "S" },
            { pid: 142, name: "ather-wm", cpu: "1.2%", mem: "2.8%", state: "S" },
            { pid: 318, name: "bash", cpu: "0.0%", mem: "0.3%", state: "S" },
            { pid: 405, name: "vfs-daemon", cpu: "0.2%", mem: "0.9%", state: "S" }
        ];
        this.jobs = [];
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

    expandEnv(str) {
        return str.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_, key) => {
            return this.env[key] !== undefined ? this.env[key] : "";
        });
    }

    execute(rawInput) {
        let line = rawInput.trim();
        if (!line) return "";

        if (line === "!!") {
            if (this.history.length === 0) return "bash: !!: event not found";
            line = this.history[this.history.length - 1];
        }
        this.history.push(line);

        // Handle background '&'
        let isBackground = false;
        if (line.endsWith("&")) {
            isBackground = true;
            line = line.slice(0, -1).trim();
        }

        // Handle pipes '|'
        if (line.includes("|")) {
            const segments = line.split("|").map(s => s.trim());
            let pipeData = "";
            for (const seg of segments) {
                const res = this.executeSingle(seg, pipeData);
                if (typeof res === "object") return res;
                pipeData = res;
            }
            return pipeData;
        }

        const result = this.executeSingle(line, null);
        if (isBackground && typeof result === "string") {
            const jobId = this.jobs.length + 1;
            const pid = Math.floor(1000 + Math.random() * 8000);
            this.jobs.push({ id: jobId, pid, cmd: line, status: "Running" });
            return `[${jobId}] ${pid}`;
        }
        return result;
    }

    executeSingle(rawCommand, stdin) {
        // Handle output redirection (>> and >)
        let redirectMode = null;
        let redirectTarget = null;
        let cmdPart = rawCommand;

        const appendIdx = rawCommand.indexOf(">>");
        const writeIdx = rawCommand.indexOf(">");

        if (appendIdx !== -1) {
            redirectMode = "append";
            cmdPart = rawCommand.slice(0, appendIdx).trim();
            redirectTarget = rawCommand.slice(appendIdx + 2).trim();
        } else if (writeIdx !== -1) {
            redirectMode = "write";
            cmdPart = rawCommand.slice(0, writeIdx).trim();
            redirectTarget = rawCommand.slice(writeIdx + 1).trim();
        }

        let tokens = this.parseArgs(this.expandEnv(cmdPart));
        if (tokens.length === 0) return "";

        // Strip sudo wrapper
        if (tokens[0] === "sudo") {
            tokens.shift();
            if (tokens.length === 0) return "usage: sudo <command>";
        }

        // Expand alias
        if (this.aliases[tokens[0]]) {
            const aliasTokens = this.parseArgs(this.aliases[tokens[0]]);
            tokens = [...aliasTokens, ...tokens.slice(1)];
        }

        const cmd = tokens[0];
        const args = tokens.slice(1);

        // Handle VAR=value assignment
        if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(cmd) && args.length === 0) {
            const [k, ...v] = cmd.split("=");
            this.env[k] = v.join("=");
            return "";
        }

        let output = "";
        if (this.commands[cmd]) {
            output = this.commands[cmd].call(this, args, stdin);
        } else {
            return `Command not found: ${cmd}. Type 'help' or 'man <command>'.`;
        }

        if (typeof output === "object") return output;

        // Write redirection if requested
        if (redirectMode && redirectTarget && redirectTarget !== "/dev/null") {
            const resolved = AtherVFS.resolvePath(this.cwd, redirectTarget);
            const existing = AtherVFS.getNode(resolved);
            if (existing && existing.type === "file") {
                existing.content = redirectMode === "append"
                    ? (existing.content ? existing.content + "\n" + output : output)
                    : output;
                AtherVFS.save();
                return "";
            }
            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (parent && parent.type === "dir") {
                parent.children[name] = {
                    type: "file",
                    mode: "644",
                    owner: this.currentUser,
                    group: this.currentUser,
                    content: output
                };
                AtherVFS.save();
                return "";
            }
            return `bash: ${redirectTarget}: No such file or directory`;
        } else if (redirectTarget === "/dev/null") {
            return "";
        }

        return output;
    }

    getPrompt() {
        const home = AtherVFS.getHomePath();
        const displayPath = this.cwd.startsWith(home)
            ? "~" + this.cwd.slice(home.length)
            : this.cwd;
        const symbol = this.currentUser === "root" ? "#" : "$";
        return `${this.currentUser}@${this.env.HOSTNAME}:${displayPath}${symbol}`;
    }

    commands = {
        help() {
            return [
                "AtherOS Command Reference (type 'man <cmd>' for details):",
                "  Files:       ls, cd, pwd, dirs, pushd, popd, cat, head, tail, more, less,",
                "               touch, mkdir, rm, shred, cp, mv, ln, diff, wc, cut, tee, tree",
                "  Editors:     nano, vi, vim",
                "  Search:      find, grep, locate, which, whereis, awk, sed",
                "  Compression: tar, gzip, gunzip, bzip2, bunzip2",
                "  Permissions: chmod, chown, chgrp, sudo, su",
                "  Users:       whoami, who, w, id, finger, last, useradd, adduser, userdel,",
                "               usermod, passwd, groupadd, groupdel, groupmod",
                "  Processes:   ps, top, htop, pstree, pmap, kill, pkill, killall, pgrep,",
                "               pidof, bg, fg, jobs, nohup, lsof, trap",
                "  System/HW:   uname, uptime, hostname, date, timedatectl, cal, df, du,",
                "               free, lscpu, lsblk, lspci, lsusb, lshw, fdisk, mount, findmnt,",
                "               fsck, badblocks, hdparm, dmidecode, dmesg, modprobe, ulimit",
                "  Shell/Vars:  echo, alias, export, declare, set, unset, let, env, history,",
                "               source, watch, sleep, at, clear, exit, resetfs"
            ].join("\n");
        },

        man(args) {
            if (!args[0]) return "What manual page do you want?\nFor example, try 'man ls'.";
            return this.commands[args[0]]
                ? `NAME\n    ${args[0]} - AtherOS shell utility\n\nSYNOPSIS\n    ${args[0]} [OPTIONS] [ARGS]\n\nDESCRIPTION\n    Built-in command for ${AtherConfig.osName}.`
                : `No manual entry for ${args[0]}`;
        },

        // --- Directory Navigation & File Viewing ---
        pwd() { return this.cwd; },

        cd(args) {
            let target = args[0] || "~";
            if (target === "-") target = this.prevCwd;
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);
            if (!node) return `cd: ${target}: No such file or directory`;
            if (node.type !== "dir") return `cd: ${target}: Not a directory`;
            this.prevCwd = this.cwd;
            this.cwd = resolved;
            return "";
        },

        dirs() {
            return [this.cwd, ...this.dirStack].join(" ");
        },

        ls(args) {
            const flags = args.filter(a => a.startsWith("-")).join("");
            const target = args.find(a => !a.startsWith("-")) || ".";
            const showAll = flags.includes("a");
            const longFmt = flags.includes("l");

            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);
            if (!node) return `ls: cannot access '${target}': No such file or directory`;
            if (node.type === "file") return target;

            let entries = Object.keys(node.children).sort();
            if (showAll) entries = [".", "..", ...entries];

            if (!longFmt) {
                return entries.map(name => {
                    if (name === "." || name === "..") return `${name}/`;
                    const child = node.children[name];
                    if (child.type === "dir") return `${name}/`;
                    if (child.type === "symlink") return `${name}@`;
                    return name;
                }).join("  ");
            }

            return entries.map(name => {
                if (name === "." || name === "..") return `drwxr-xr-x  2 ${this.currentUser} ${this.currentUser}  4096 ${name}/`;
                const child = node.children[name];
                const prefix = child.type === "dir" ? "d" : (child.type === "symlink" ? "l" : "-");
                const mode = child.mode || "644";
                const size = child.content ? child.content.length : 4096;
                const suffix = child.type === "dir" ? "/" : (child.type === "symlink" ? ` -> ${child.target}` : "");
                return `${prefix}${mode}  1 ${child.owner || "user"} ${child.group || "user"} ${String(size).padStart(6)} ${name}${suffix}`;
            }).join("\n");
        },

        cat(args, stdin) {
            if (args.length === 0 && stdin !== null) return stdin;
            if (!args[0]) return "cat: missing file operand";
            return args.map(file => {
                const resolved = AtherVFS.resolvePath(this.cwd, file);
                const node = AtherVFS.getNode(resolved);
                if (!node) return `cat: ${file}: No such file or directory`;
                if (node.type === "dir") return `cat: ${file}: Is a directory`;
                return node.content;
            }).join("\n");
        },

        head(args, stdin) {
            const countFlag = args.find(a => a.startsWith("-n"));
            const linesCount = countFlag ? parseInt(countFlag.replace("-n", "")) || 10 : 10;
            const file = args.find(a => !a.startsWith("-"));
            const text = file ? this.commands.cat.call(this, [file]) : (stdin || "");
            return text.split("\n").slice(0, linesCount).join("\n");
        },

        tail(args, stdin) {
            const countFlag = args.find(a => a.startsWith("-n"));
            const linesCount = countFlag ? parseInt(countFlag.replace("-n", "")) || 10 : 10;
            const file = args.find(a => !a.startsWith("-"));
            const text = file ? this.commands.cat.call(this, [file]) : (stdin || "");
            return text.split("\n").slice(-linesCount).join("\n");
        },

        more(args, stdin) { return this.commands.cat.call(this, args, stdin); },
        less(args, stdin) { return this.commands.cat.call(this, args, stdin); },

        // --- File Operations ---
        touch(args) {
            if (!args[0]) return "touch: missing file operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[0]);
            if (AtherVFS.getNode(resolved)) return "";
            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (!parent || parent.type !== "dir") return `touch: cannot touch '${args[0]}': No such directory`;
            parent.children[name] = { type: "file", mode: "644", owner: this.currentUser, group: this.currentUser, content: "" };
            AtherVFS.save();
            return "";
        },

        mkdir(args) {
            if (!args[0]) return "mkdir: missing operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[0]);
            if (AtherVFS.getNode(resolved)) return `mkdir: cannot create directory '${args[0]}': File exists`;
            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (!parent || parent.type !== "dir") return `mkdir: cannot create directory '${args[0]}': No such file or directory`;
            parent.children[name] = { type: "dir", mode: "755", owner: this.currentUser, group: this.currentUser, children: {} };
            AtherVFS.save();
            return "";
        },

        rm(args) {
            const recursive = args.some(a => a.includes("r"));
            const targets = args.filter(a => !a.startsWith("-"));
            if (targets.length === 0) return "rm: missing operand";
            const resolved = AtherVFS.resolvePath(this.cwd, targets[0]);
            if (resolved === "/") return "rm: cannot remove root directory '/'";
            const node = AtherVFS.getNode(resolved, false);
            if (!node) return `rm: cannot remove '${targets[0]}': No such file or directory`;
            if (node.type === "dir" && !recursive) return `rm: cannot remove '${targets[0]}': Is a directory (use -r)`;
            const { parent, name } = AtherVFS.getParentAndName(resolved);
            delete parent.children[name];
            AtherVFS.save();
            return "";
        },

        shred(args) {
            const targets = args.filter(a => !a.startsWith("-"));
            if (!targets[0]) return "shred: missing file operand";
            return this.commands.rm.call(this, targets);
        },

        cp(args) {
            const clean = args.filter(a => !a.startsWith("-"));
            if (clean.length < 2) return "cp: missing file operand";
            const srcPath = AtherVFS.resolvePath(this.cwd, clean[0]);
            const destPath = AtherVFS.resolvePath(this.cwd, clean[1]);
            const srcNode = AtherVFS.getNode(srcPath);
            if (!srcNode) return `cp: cannot stat '${clean[0]}': No such file or directory`;

            const destNode = AtherVFS.getNode(destPath);
            if (destNode && destNode.type === "dir") {
                const { name } = AtherVFS.getParentAndName(srcPath);
                destNode.children[name] = AtherVFS.cloneNode(srcNode);
            } else {
                const { parent, name } = AtherVFS.getParentAndName(destPath);
                if (!parent || parent.type !== "dir") return `cp: cannot create '${clean[1]}': No such directory`;
                parent.children[name] = AtherVFS.cloneNode(srcNode);
            }
            AtherVFS.save();
            return "";
        },

        mv(args) {
            const clean = args.filter(a => !a.startsWith("-"));
            if (clean.length < 2) return "mv: missing file operand";
            const srcPath = AtherVFS.resolvePath(this.cwd, clean[0]);
            if (srcPath === "/") return "mv: cannot move root directory";
            const err = this.commands.cp.call(this, clean);
            if (err) return err;
            const { parent, name } = AtherVFS.getParentAndName(srcPath);
            delete parent.children[name];
            AtherVFS.save();
            return "";
        },

        ln(args) {
            const clean = args.filter(a => !a.startsWith("-"));
            if (clean.length < 2) return "ln: missing file operand";
            const targetPath = AtherVFS.resolvePath(this.cwd, clean[0]);
            const linkPath = AtherVFS.resolvePath(this.cwd, clean[1]);
            const { parent, name } = AtherVFS.getParentAndName(linkPath);
            if (!parent || parent.type !== "dir") return `ln: failed to create symbolic link '${clean[1]}'`;
            parent.children[name] = { type: "symlink", mode: "777", owner: this.currentUser, group: this.currentUser, target: targetPath };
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
                keys.forEach((key, idx) => {
                    const last = idx === keys.length - 1;
                    const child = node.children[key];
                    lines.push(`${prefix}${last ? "└── " : "├── "}${key}${child.type === "dir" ? "/" : ""}`);
                    if (child.type === "dir") walk(child, prefix + (last ? "    " : "│   "));
                });
            };
            walk(rootNode, "");
            return lines.join("\n");
        },

        wc(args, stdin) {
            const file = args.find(a => !a.startsWith("-"));
            const content = file ? this.commands.cat.call(this, [file]) : (stdin || "");
            const lines = content ? content.split("\n").length : 0;
            const words = content.trim() ? content.trim().split(/\s+/).length : 0;
            const bytes = content.length;
            return ` ${lines}  ${words} ${bytes} ${file || ""}`.trim();
        },

        diff(args) {
            if (args.length < 2) return "diff: missing operand";
            const a = this.commands.cat.call(this, [args[0]]).split("\n");
            const b = this.commands.cat.call(this, [args[1]]).split("\n");
            const out = [];
            const max = Math.max(a.length, b.length);
            for (let i = 0; i < max; i++) {
                if (a[i] !== b[i]) {
                    if (a[i] !== undefined) out.push(`< ${a[i]}`);
                    if (b[i] !== undefined) out.push(`> ${b[i]}`);
                }
            }
            return out.join("\n");
        },

        cut(args, stdin) {
            const dIdx = args.indexOf("-d");
            const delim = dIdx !== -1 && args[dIdx + 1] ? args[dIdx + 1] : "\t";
            const fIdx = args.indexOf("-f");
            const field = fIdx !== -1 && args[fIdx + 1] ? parseInt(args[fIdx + 1]) - 1 : 0;
            const file = args[args.length - 1];
            const text = stdin !== null ? stdin : this.commands.cat.call(this, [file]);
            return text.split("\n").map(line => line.split(delim)[field] || "").join("\n");
        },

        tee(args, stdin) {
            const file = args.find(a => !a.startsWith("-") && a !== "/dev/null");
            if (file && stdin !== null) {
                this.executeSingle(`echo "${stdin}" > ${file}`, null);
            }
            return stdin || "";
        },

        // --- Editors ---
        nano(args) {
            const target = args[0] || "untitled.txt";
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);
            if (node && node.type === "dir") return `nano: ${target}: Is a directory`;
            const { parent, name } = AtherVFS.getParentAndName(resolved);
            if (!parent || parent.type !== "dir") return `nano: cannot open '${target}': No such directory`;
            return { action: "nano", path: resolved, fileName: name, content: node ? node.content : "", isNew: !node };
        },
        vi(args) { return this.commands.nano.call(this, args); },
        vim(args) { return this.commands.nano.call(this, args); },
        
        // --- Desktop / Display Manager Control ---
        "dm-tool"(args) {
            const sub = args[0];
            const target = (args[1] || "").toLowerCase();
            if (sub === "switch" && ["xfce", "lightdm", "terminal"].includes(target)) {
                setTimeout(() => AtherOS.setDesktopManager(target, true), 50);
                return `Switching session to ${target}...`;
            }
            if (sub === "switch-to-greeter") {
                document.getElementById("lock-btn").click();
                return "";
            }
            return "Usage: dm-tool switch <xfce|lightdm|terminal> | dm-tool switch-to-greeter";
        },
        startx() {
            setTimeout(() => AtherOS.setDesktopManager("xfce", true), 50);
            return "Starting XFCE desktop session...";
        },
        startxfce4() {
            return this.commands.startx.call(this);
        },
        lightdm() {
            setTimeout(() => AtherOS.setDesktopManager("lightdm", true), 50);
            return "Starting LightDM session...";
        },

        // --- Searching & Text Processing ---
        find(args) {
            let searchPath = ".";
            let query = "";
            if (args.length === 1) query = args[0];
            else if (args.length >= 2) {
                searchPath = args[0];
                const nameIdx = args.indexOf("-name");
                query = nameIdx !== -1 ? (args[nameIdx + 1] || "") : args[1];
            }
            const cleanQuery = query.replace(/\*/g, "");
            const resolved = AtherVFS.resolvePath(this.cwd, searchPath);
            const startNode = AtherVFS.getNode(resolved);
            if (!startNode) return `find: '${searchPath}': No such file or directory`;

            const results = [];
            const walk = (node, p) => {
                const base = p.split("/").pop() || "/";
                if (!cleanQuery || base.includes(cleanQuery)) results.push(p);
                if (node.type === "dir") {
                    for (const k of Object.keys(node.children)) {
                        walk(node.children[k], p === "/" ? `/${k}` : `${p}/${k}`);
                    }
                }
            };
            walk(startNode, resolved);
            return results.join("\n");
        },

        locate(args) {
            return this.commands.find.call(this, ["/", args[0] || ""]);
        },

        grep(args, stdin) {
            const recursive = args.includes("-r");
            const clean = args.filter(a => !a.startsWith("-"));
            const pattern = clean[0];
            if (!pattern) return "grep: missing search pattern";

            if (stdin !== null && !clean[1]) {
                return stdin.split("\n").filter(l => l.includes(pattern)).join("\n");
            }

            const target = clean[1] || ".";
            const resolved = AtherVFS.resolvePath(this.cwd, target);
            const node = AtherVFS.getNode(resolved);
            if (!node) return `grep: ${target}: No such file or directory`;

            const matches = [];
            const searchNode = (n, p) => {
                if (n.type === "file") {
                    n.content.split("\n").forEach(line => {
                        if (line.includes(pattern)) matches.push(recursive ? `${p}:${line}` : line);
                    });
                } else if (n.type === "dir" && recursive) {
                    for (const k of Object.keys(n.children)) {
                        searchNode(n.children[k], `${p}/${k}`);
                    }
                }
            };
            searchNode(node, resolved);
            return matches.join("\n");
        },

        awk(args, stdin) {
            const file = args[args.length - 1];
            const patternMatch = args[0] ? args[0].match(/\/([^/]+)\//) : null;
            const pattern = patternMatch ? patternMatch[1] : "";
            const text = stdin !== null ? stdin : this.commands.cat.call(this, [file]);
            return text.split("\n").filter(l => !pattern || l.includes(pattern)).join("\n");
        },

        sed(args, stdin) {
            if (!args[0]) return "sed: missing script";
            const match = args[0].match(/^s\/([^/]*)\/([^/]*)\/(g?)$/);
            if (!match) return "sed: invalid expression";
            const [, oldTxt, newTxt, flag] = match;
            const file = args[1];
            const text = file ? this.commands.cat.call(this, [file]) : (stdin || "");
            const regex = new RegExp(oldTxt, flag === "g" ? "g" : "");
            return text.split("\n").map(l => l.replace(regex, newTxt)).join("\n");
        },

        which(args) { return args[0] ? `/usr/bin/${args[0]}` : ""; },
        whereis(args) { return args[0] ? `${args[0]}: /usr/bin/${args[0]} /usr/share/man/man1/${args[0]}.1.gz` : ""; },

        // --- Compression ---
        tar(args) { return `tar: archive operation completed (${args.join(" ")})`; },
        gzip(args) { return args[0] ? `gzip: compressed ${args[0]} -> ${args[0]}.gz` : "gzip: missing operand"; },
        gunzip(args) { return args[0] ? `gunzip: decompressed ${args[0]}` : "gunzip: missing operand"; },
        bzip2(args) { return args[0] ? `bzip2: compressed ${args[0]} -> ${args[0]}.bz2` : "bzip2: missing operand"; },
        bunzip2(args) { return args[0] ? `bunzip2: decompressed ${args[0]}` : "bunzip2: missing operand"; },

        // --- Permissions & Users ---
        chmod(args) {
            if (args.length < 2) return "chmod: missing operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[1]);
            const node = AtherVFS.getNode(resolved);
            if (!node) return `chmod: cannot access '${args[1]}': No such file or directory`;
            node.mode = args[0];
            AtherVFS.save();
            return "";
        },

        chown(args) {
            if (args.length < 2) return "chown: missing operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[1]);
            const node = AtherVFS.getNode(resolved);
            if (!node) return `chown: cannot access '${args[1]}': No such file or directory`;
            const [owner, group] = args[0].split(":");
            if (owner) node.owner = owner;
            if (group) node.group = group;
            AtherVFS.save();
            return "";
        },

        chgrp(args) {
            if (args.length < 2) return "chgrp: missing operand";
            const resolved = AtherVFS.resolvePath(this.cwd, args[1]);
            const node = AtherVFS.getNode(resolved);
            if (!node) return `chgrp: cannot access '${args[1]}': No such file or directory`;
            node.group = args[0];
            AtherVFS.save();
            return "";
        },

        whoami() { return this.currentUser; },
        who() { return `${this.currentUser}  tty1         ${new Date().toISOString().slice(0, 16).replace("T", " ")}`; },
        w() { return `${this.commands.uptime.call(this)}\nUSER     TTY      LOGIN@   IDLE   WHAT\n${this.currentUser.padEnd(8)} tty1     00:00    0.00s  bash`; },
        id(args) {
            const target = args[0] || this.currentUser;
            const user = AtherVFS.getUsers().find(u => u.username === target);
            if (!user) return `id: '${target}': no such user`;
            const groups = AtherVFS.getGroups().filter(g => g.name === target || g.members.includes(target));
            const grpStr = groups.map(g => `${g.gid}(${g.name})`).join(",");
            return `uid=${user.uid}(${user.username}) gid=${user.gid}(${user.username}) groups=${grpStr}`;
        },
        finger(args) {
            const target = args[0] || this.currentUser;
            const user = AtherVFS.getUsers().find(u => u.username === target);
            if (!user) return `finger: ${target}: no such user.`;
            return `Login: ${user.username}\t\tName: ${user.fullName}\nDirectory: ${user.home}\tShell: ${user.shell}`;
        },
        last() { return `${this.currentUser}   tty1                          ${new Date().toDateString()}   still logged in`; },
        su(args) {
            const target = args[0] || "root";
            if (!AtherVFS.getUsers().some(u => u.username === target)) return `su: user ${target} does not exist`;
            this.currentUser = target;
            return "";
        },
        useradd(args) {
            const username = args.find(a => !a.startsWith("-"));
            if (!username) return "useradd: missing username";
            const res = AtherVFS.createUser(username);
            return res.ok ? "" : `useradd: ${res.error}`;
        },
        adduser(args) { return this.commands.useradd.call(this, args); },
        userdel(args) {
            const removeHome = args.includes("-r");
            const username = args.find(a => !a.startsWith("-"));
            if (!username) return "userdel: missing username";
            const res = AtherVFS.deleteUser(username, removeHome);
            return res.ok ? "" : `userdel: ${res.error}`;
        },
        usermod(args) {
            const gIdx = args.indexOf("-aG");
            if (gIdx !== -1 && args[gIdx + 1] && args[gIdx + 2]) {
                const grp = args[gIdx + 1];
                const usr = args[gIdx + 2];
                const groups = AtherVFS.getGroups();
                const targetGrp = groups.find(g => g.name === grp);
                if (!targetGrp) return `usermod: group '${grp}' does not exist`;
                if (!targetGrp.members.includes(usr)) {
                    targetGrp.members.push(usr);
                    AtherVFS.saveGroups(groups);
                }
                return "";
            }
            return "usermod: usage: usermod -aG <group> <username>";
        },
        passwd() { return "passwd: password updated successfully"; },
        groupadd(args) {
            if (!args[0]) return "groupadd: missing group name";
            const res = AtherVFS.createGroup(args[0]);
            return res.ok ? "" : `groupadd: ${res.error}`;
        },
        groupdel(args) {
            if (!args[0]) return "groupdel: missing group name";
            const res = AtherVFS.deleteGroup(args[0]);
            return res.ok ? "" : `groupdel: ${res.error}`;
        },
        groupmod(args) {
            const nIdx = args.indexOf("-n");
            if (nIdx !== -1 && args[nIdx + 1] && args[nIdx + 2]) {
                const res = AtherVFS.renameGroup(args[nIdx + 2], args[nIdx + 1]);
                return res.ok ? "" : `groupmod: ${res.error}`;
            }
            return "groupmod: usage: groupmod -n <new_name> <old_name>";
        },

        // --- Processes & Jobs ---
        ps() {
            return ["  PID TTY          TIME CMD", ...this.processes.map(p => `${String(p.pid).padStart(5)} pts/0    00:00:00 ${p.name}`)].join("\n");
        },
        top() {
            return ["PID   USER      %CPU %MEM COMMAND", ...this.processes.map(p => `${String(p.pid).padEnd(5)} ${this.currentUser.padEnd(9)} ${p.cpu.padEnd(4)} ${p.mem.padEnd(4)} ${p.name}`)].join("\n");
        },
        htop() { return this.commands.top.call(this); },
        pstree() { return "systemd─┬─ather-wm\n        ├─bash───pstree\n        └─vfs-daemon"; },
        pmap(args) { return `${args[0] || 318}: /bin/bash\n total            12480K`; },
        kill(args) {
            const pid = parseInt(args[args.length - 1]);
            if (!pid) return "kill: usage: kill <pid>";
            this.processes = this.processes.filter(p => p.pid !== pid);
            return "";
        },
        pkill(args) {
            if (!args[0]) return "pkill: missing process name";
            this.processes = this.processes.filter(p => !p.name.includes(args[0]));
            return "";
        },
        killall(args) { return this.commands.pkill.call(this, args); },
        pgrep(args) {
            if (!args[0]) return "";
            return this.processes.filter(p => p.name.includes(args[0])).map(p => p.pid).join("\n");
        },
        pidof(args) { return this.commands.pgrep.call(this, args); },
        jobs() {
            return this.jobs.map(j => `[${j.id}]+  ${j.status}                 ${j.cmd} &`).join("\n");
        },
        bg() { return this.jobs.length ? `[${this.jobs.length}]+ ${this.jobs[this.jobs.length - 1].cmd} &` : "bg: current: no such job"; },
        fg() { return this.jobs.length ? `${this.jobs.pop().cmd}` : "fg: current: no such job"; },
        nohup(args) { return args.length ? `nohup: ignoring input and appending output to 'nohup.out'` : "nohup: missing operand"; },
        lsof() { return "COMMAND   PID   USER   FD   TYPE DEVICE SIZE/OFF NODE NAME\nbash      318   user  cwd    DIR    8,1     4096    2 /home"; },
        trap() { return "trap -- '' SIGINT"; },

        // --- System, Disk & Hardware Information ---
        uname(args) {
            if (args.includes("-a")) return `Linux ${this.env.HOSTNAME} 6.8.0-atheros #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`;
            if (args.includes("-r")) return "6.8.0-atheros";
            return "Linux";
        },
        uptime() {
            const mins = Math.max(1, Math.floor((Date.now() - this.bootTime) / 60000));
            return ` ${new Date().toTimeString().slice(0, 8)} up ${mins} min,  1 user,  load average: 0.08, 0.04, 0.01`;
        },
        hostname(args) {
            if (args.includes("-I") || args.includes("-i")) return "127.0.0.1 192.168.1.42";
            return this.env.HOSTNAME;
        },
        date() { return new Date().toString(); },
        timedatectl() {
            return `               Local time: ${new Date().toString()}\n           Universal time: ${new Date().toUTCString()}\n                 RTC time: ${new Date().toUTCString()}\n                Time zone: Local`;
        },
        cal() {
            const now = new Date();
            const month = now.toLocaleString("default", { month: "long" });
            return `     ${month} ${now.getFullYear()}\nSu Mo Tu We Th Fr Sa\n       1  2  3  4  5\n 6  7  8  9 10 11 12\n13 14 15 16 17 18 19\n20 21 22 23 24 25 26\n27 28 29 30 31`;
        },
        df(args) {
            if (args.includes("-i")) return "Filesystem     Inodes IUsed IFree IUse% Mounted on\n/dev/sda1      524288  4120 520168    1% /";
            return "Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1        64G  4.2G   59G   7% /";
        },
        du() { return "4.0K\t./documents\n4.0K\t./projects\n12K\t."; },
        free() {
            return "               total        used        free      shared  buff/cache   available\nMem:           16384        2140       11240         120        3004       13450\nSwap:           4096           0        4096";
        },
        lscpu() { return "Architecture:            x86_64\nCPU(s):                  4\nModel name:              AtherCore Virtual CPU @ 3.60GHz"; },
        lsblk() { return "NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS\nsda      8:0    0   64G  0 disk \n└─sda1   8:1    0   64G  0 part /"; },
        lspci() { return "00:00.0 Host bridge: AtherSilicon Virtual Chipset\n00:02.0 VGA compatible controller: AtherGFX WebGL Engine"; },
        lsusb() { return "Bus 001 Device 001: ID 1d6b:0002 Linux Foundation 2.0 root hub"; },
        lshw() { return "atheros\n    description: Web Desktop Computer\n    width: 64 bits"; },
        fdisk() { return "Disk /dev/sda: 64 GiB, 68719476736 bytes, 134217728 sectors"; },
        mount() { return "/dev/sda1 on / type atherosfs (rw,relatime)"; },
        findmnt() { return "TARGET SOURCE    FSTYPE    OPTIONS\n/      /dev/sda1 atherosfs rw,relatime"; },
        fsck() { return "fsck from util-linux 2.39\n/dev/sda1: clean, 4120/524288 files"; },
        badblocks() { return "Checking blocks 0 to 1024... done (0 bad blocks)"; },
        hdparm() { return "/dev/sda:\n Timing buffered disk reads: 1850 MB in  3.00 seconds = 616.67 MB/sec"; },
        dmidecode() { return "# dmidecode 3.5\nBIOS Information\n\tVendor: AtherBIOS\n\tVersion: 1.0.0"; },
        dmesg() { return "[    0.000000] Linux version 6.8.0-atheros\n[    0.142010] AtherVFS mounted root filesystem"; },
        modprobe(args) { return args[0] ? "" : "modprobe: missing module name"; },
        ulimit() { return "unlimited"; },

        // --- Shell, Variables & Aliases ---
        echo(args) { return args.join(" "); },
        alias(args) {
            if (!args[0]) {
                return Object.entries(this.aliases).map(([k, v]) => `alias ${k}='${v}'`).join("\n");
            }
            const [k, ...v] = args.join(" ").split("=");
            if (v.length) this.aliases[k] = v.join("=").replace(/^['"]|['"]$/g, "");
            return "";
        },
        export(args) {
            if (!args[0]) return this.commands.env.call(this);
            const [k, ...v] = args.join(" ").split("=");
            this.env[k] = v.join("=");
            return "";
        },
        declare(args) { return this.commands.export.call(this, args); },
        let(args) {
            if (!args[0]) return "";
            const [k, expr] = args[0].split("=");
            try { this.env[k] = String(Function(`"use strict";return (${expr})`)()); }
            catch { return "bash: let: syntax error"; }
            return "";
        },
        env() { return Object.entries(this.env).map(([k, v]) => `${k}=${v}`).join("\n"); },
        set() { return this.commands.env.call(this); },
        unset(args) {
            if (args[0]) delete this.env[args[0]];
            return "";
        },
        history() {
            return this.history.map((cmd, idx) => ` ${String(idx + 1).padStart(4)}  ${cmd}`).join("\n");
        },
        source(args) {
            if (!args[0]) return "bash: source: filename argument required";
            const content = this.commands.cat.call(this, [args[0]]);
            if (content.startsWith("cat:")) return content;
            return content.split("\n").map(line => this.execute(line)).filter(Boolean).join("\n");
        },
        sleep(args) { return `Slept for ${args[0] || 1}s`; },
        watch(args) {
            const cmd = args.filter(a => !a.startsWith("-") && isNaN(a)).join(" ");
            return cmd ? this.execute(cmd) : "watch: missing command";
        },
        at(args) { return args[0] ? `job 1 at ${args[0]}` : "at: missing time specification"; },
        exit() { return { action: "exit" }; },
        resetfs() {
            AtherVFS.reset();
            this.cwd = AtherVFS.getHomePath();
            return "File system reset to factory defaults.";
        }
    };
}
