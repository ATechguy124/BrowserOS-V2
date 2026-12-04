const AtherVFS = {
    storageKey: "atheros_vfs_v1",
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
            children: {
                home: {
                    type: "dir",
                    children: {
                        [user]: {
                            type: "dir",
                            children: {
                                "welcome.txt": {
                                    type: "file",
                                    content: `Welcome to ${AtherConfig.osName}!\nType 'help' in the terminal to explore commands.`
                                },
                                documents: {
                                    type: "dir",
                                    children: {
                                        "notes.md": {
                                            type: "file",
                                            content: "# Project Ideas\n- Build a web OS\n- Host on GitHub Pages"
                                        }
                                    }
                                },
                                projects: {
                                    type: "dir",
                                    children: {}
                                }
                            }
                        }
                    }
                },
                etc: {
                    type: "dir",
                    children: {
                        "os-release": {
                            type: "file",
                            content: `NAME="${AtherConfig.osName}"\nVERSION="1.1.0"\nKERNEL="AtherJS"`
                        }
                    }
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

    // Resolves relative/absolute paths (handles ~, ., ..) into normalized path string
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

    getNode(path) {
        if (path === "/") return this.tree;
        const parts = path.split("/").filter(Boolean);
        let current = this.tree;

        for (const part of parts) {
            if (!current || current.type !== "dir" || !current.children[part]) {
                return null;
            }
            current = current.children[part];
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
