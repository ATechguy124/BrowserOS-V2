const AtherVFS = {
    storageKey: "atheros_vfs_v2",
    tree: null,

    init() {
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
            this.tree = JSON.parse(saved);
        } else {
            this.reset();
        }
    },

    reset() {
        const user = AtherConfig.userName.toLowerCase();
        this.tree = {
            type: "dir",
            mode: "755",
            owner: "root",
            group: "root",
            children: {
                home: {
                    type: "dir",
                    mode: "755",
                    owner: "root",
                    group: "root",
                    children: {
                        [user]: {
                            type: "dir",
                            mode: "755",
                            owner: user,
                            group: user,
                            children: {
                                "welcome.txt": {
                                    type: "file",
                                    mode: "644",
                                    owner: user,
                                    group: user,
                                    content: `Welcome to ${AtherConfig.osName}!\nType 'help' or 'man <command>' in the terminal to explore commands.`
                                },
                                documents: {
                                    type: "dir",
                                    mode: "755",
                                    owner: user,
                                    group: user,
                                    children: {
                                        "notes.md": {
                                            type: "file",
                                            mode: "644",
                                            owner: user,
                                            group: user,
                                            content: "# Project Ideas\n- Build a web OS\n- Host on GitHub Pages\n- Master Linux CLI"
                                        }
                                    }
                                },
                                projects: {
                                    type: "dir",
                                    mode: "755",
                                    owner: user,
                                    group: user,
                                    children: {}
                                }
                            }
                        }
                    }
                },
                etc: {
                    type: "dir",
                    mode: "755",
                    owner: "root",
                    group: "root",
                    children: {
                        "os-release": {
                            type: "file",
                            mode: "644",
                            owner: "root",
                            group: "root",
                            content: `NAME="${AtherConfig.osName}"\nVERSION="2.0.0"\nKERNEL="AtherJS 6.8.0-atheros"`
                        },
                        passwd: {
                            type: "file",
                            mode: "644",
                            owner: "root",
                            group: "root",
                            content: `root:x:0:0:root:/root:/bin/bash\n${user}:x:1000:1000:${AtherConfig.userName}:/home/${user}:/bin/bash`
                        },
                        group: {
                            type: "file",
                            mode: "644",
                            owner: "root",
                            group: "root",
                            content: `root:x:0:\nsudo:x:27:${user}\n${user}:x:1000:`
                        }
                    }
                },
                proc: {
                    type: "dir",
                    mode: "555",
                    owner: "root",
                    group: "root",
                    children: {
                        cpuinfo: {
                            type: "file",
                            mode: "444",
                            owner: "root",
                            group: "root",
                            content: "processor\t: 0\nvendor_id\t: AtherSilicon\nmodel name\t: AtherCore Virtual CPU @ 3.60GHz\ncpu cores\t: 4"
                        },
                        meminfo: {
                            type: "file",
                            mode: "444",
                            owner: "root",
                            group: "root",
                            content: "MemTotal:       16384000 kB\nMemFree:        11240000 kB\nMemAvailable:   13450000 kB\nBuffers:          420000 kB"
                        },
                        mounts: {
                            type: "file",
                            mode: "444",
                            owner: "root",
                            group: "root",
                            content: "/dev/sda1 / atherosfs rw,relatime 0 0\nproc /proc proc rw,nosuid,nodev,noexec 0 0"
                        }
                    }
                },
                tmp: {
                    type: "dir",
                    mode: "777",
                    owner: "root",
                    group: "root",
                    children: {}
                }
            }
        };
        this.save();
    },

    save() {
        localStorage.setItem(this.storageKey, JSON.stringify(this.tree));
        window.dispatchEvent(new CustomEvent("atheros:vfs-updated"));
    },

    getHomePath() {
        return `/home/${AtherConfig.userName.toLowerCase()}`;
    },

    resolvePath(cwd, targetPath = ".") {
        if (!targetPath || targetPath === "~") return this.getHomePath();
        if (targetPath.startsWith("~/")) {
            targetPath = this.getHomePath() + targetPath.slice(1);
        }

        const rawParts = targetPath.startsWith("/")
            ? targetPath.split("/")
            : [...cwd.split("/"), ...targetPath.split("/")];

        const stack = [];
        for (const part of rawParts) {
            if (!part || part === ".") continue;
            if (part === "..") {
                if (stack.length > 0) stack.pop();
            } else {
                stack.push(part);
            }
        }
        return "/" + stack.join("/");
    },

    getNode(path, followSymlinks = true) {
        if (path === "/") return this.tree;
        const parts = path.split("/").filter(Boolean);
        let current = this.tree;

        for (const part of parts) {
            if (!current || current.type !== "dir" || !current.children[part]) {
                return null;
            }
            current = current.children[part];
            if (followSymlinks && current && current.type === "symlink") {
                current = this.getNode(current.target, true);
            }
        }
        return current;
    },

    getParentAndName(path) {
        if (path === "/") return { parent: null, name: "/" };
        const parts = path.split("/").filter(Boolean);
        const name = parts.pop();
        const parentPath = "/" + parts.join("/");
        return { parent: this.getNode(parentPath), name };
    },

    cloneNode(node) {
        return JSON.parse(JSON.stringify(node));
    },

    // --- Shared /etc/passwd & /etc/group Account Managers ---
    getUsers() {
        const node = this.getNode("/etc/passwd");
        if (!node || !node.content) return [];
        return node.content.split("\n").filter(Boolean).map(line => {
            const [username, , uid, gid, fullName, home, shell] = line.split(":");
            return {
                username,
                uid: parseInt(uid, 10),
                gid: parseInt(gid, 10),
                fullName: fullName || username,
                home: home || `/home/${username}`,
                shell: shell || "/bin/bash"
            };
        });
    },

    saveUsers(users) {
        const node = this.getNode("/etc/passwd");
        if (!node) return;
        node.content = users
            .map(u => `${u.username}:x:${u.uid}:${u.gid}:${u.fullName}:${u.home}:${u.shell}`)
            .join("\n");
        this.save();
    },

    getGroups() {
        const node = this.getNode("/etc/group");
        if (!node || !node.content) return [];
        return node.content.split("\n").filter(Boolean).map(line => {
            const [name, , gid, membersStr] = line.split(":");
            return {
                name,
                gid: parseInt(gid, 10),
                members: membersStr ? membersStr.split(",").filter(Boolean) : []
            };
        });
    },

    saveGroups(groups) {
        const node = this.getNode("/etc/group");
        if (!node) return;
        node.content = groups
            .map(g => `${g.name}:x:${g.gid}:${g.members.join(",")}`)
            .join("\n");
        this.save();
    },

    createUser(username, fullName = "", isSudo = false) {
        const clean = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
        if (!clean) return { ok: false, error: "Invalid username." };

        const users = this.getUsers();
        if (users.some(u => u.username === clean)) {
            return { ok: false, error: `User '${clean}' already exists.` };
        }

        const groups = this.getGroups();
        const maxUid = users.reduce((m, u) => (u.uid >= 1000 && u.uid > m ? u.uid : m), 999);
        const nextId = maxUid + 1;

        users.push({
            username: clean,
            uid: nextId,
            gid: nextId,
            fullName: fullName.trim() || clean,
            home: `/home/${clean}`,
            shell: "/bin/bash"
        });

        if (!groups.some(g => g.name === clean)) {
            groups.push({ name: clean, gid: nextId, members: [] });
        }

        if (isSudo) {
            const sudoGrp = groups.find(g => g.name === "sudo");
            if (sudoGrp && !sudoGrp.members.includes(clean)) {
                sudoGrp.members.push(clean);
            }
        }

        const homeDir = this.getNode("/home");
        if (homeDir && !homeDir.children[clean]) {
            homeDir.children[clean] = {
                type: "dir",
                mode: "755",
                owner: clean,
                group: clean,
                children: {}
            };
        }

        this.saveUsers(users);
        this.saveGroups(groups);
        return { ok: true, username: clean };
    },

    deleteUser(username, removeHome = false) {
        if (username === "root") return { ok: false, error: "Cannot delete system root account." };
        const users = this.getUsers();
        if (!users.some(u => u.username === username)) {
            return { ok: false, error: `User '${username}' does not exist.` };
        }

        this.saveUsers(users.filter(u => u.username !== username));

        const groups = this.getGroups()
            .filter(g => g.name !== username)
            .map(g => ({ ...g, members: g.members.filter(m => m !== username) }));
        this.saveGroups(groups);

        if (removeHome) {
            const homeDir = this.getNode("/home");
            if (homeDir && homeDir.children[username]) {
                delete homeDir.children[username];
                this.save();
            }
        }
        return { ok: true };
    },

    createGroup(groupName) {
        const clean = groupName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
        if (!clean) return { ok: false, error: "Invalid group name." };
        const groups = this.getGroups();
        if (groups.some(g => g.name === clean)) {
            return { ok: false, error: `Group '${clean}' already exists.` };
        }
        const maxGid = groups.reduce((m, g) => (g.gid >= 1000 && g.gid > m ? g.gid : m), 999);
        groups.push({ name: clean, gid: maxGid + 1, members: [] });
        this.saveGroups(groups);
        return { ok: true, name: clean };
    },

    deleteGroup(groupName) {
        if (groupName === "root" || groupName === "sudo") {
            return { ok: false, error: `Cannot delete protected system group '${groupName}'.` };
        }
        const groups = this.getGroups();
        if (!groups.some(g => g.name === groupName)) {
            return { ok: false, error: `Group '${groupName}' does not exist.` };
        }
        this.saveGroups(groups.filter(g => g.name !== groupName));
        return { ok: true };
    },

    renameGroup(oldName, newName) {
        const clean = newName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
        if (!clean) return { ok: false, error: "Invalid new group name." };
        const groups = this.getGroups();
        const grp = groups.find(g => g.name === oldName);
        if (!grp) return { ok: false, error: `Group '${oldName}' not found.` };
        if (groups.some(g => g.name === clean)) return { ok: false, error: `Group '${clean}' already exists.` };
        grp.name = clean;
        this.saveGroups(groups);
        return { ok: true };
    },

    toggleGroupMember(groupName, username) {
        const groups = this.getGroups();
        const grp = groups.find(g => g.name === groupName);
        if (!grp) return { ok: false, error: `Group '${groupName}' not found.` };
        if (grp.members.includes(username)) {
            grp.members = grp.members.filter(m => m !== username);
        } else {
            grp.members.push(username);
        }
        this.saveGroups(groups);
        return { ok: true };
    }
};

AtherVFS.init();
