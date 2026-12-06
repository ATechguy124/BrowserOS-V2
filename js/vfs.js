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
    }
};

AtherVFS.init();
