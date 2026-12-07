const AtherApps = [
    {
        id: "files",
        name: "Files",
        icon: AtherConfig.appIcons.files,
        width: 560,
        height: 380,
        render: () => `
            <div style="display:flex; flex-direction:column; height:100%; gap:10px; font-size:13px;">
                <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; padding-bottom:8px; border-bottom:1px solid var(--glass-border);">
                    <button id="fm-up" class="btn-primary" style="padding:4px 10px;">↑ Up</button>
                    <button id="fm-home" class="btn-primary" style="padding:4px 10px;">⌂ Home</button>
                    <input id="fm-path" type="text" readonly style="flex:1; min-width:120px; padding:5px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(0,0,0,0.35); color:white; font-family:monospace;">
                    <button id="fm-new-folder" style="padding:5px 10px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.1); color:white; cursor:pointer;">+ Folder</button>
                    <button id="fm-new-file" style="padding:5px 10px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.1); color:white; cursor:pointer;">+ File</button>
                </div>
                <div id="fm-grid" style="flex:1; overflow-y:auto; display:grid; grid-template-columns:repeat(auto-fill, minmax(95px, 1fr)); grid-auto-rows:95px; gap:10px; align-content:start;"></div>
                <div id="fm-status" style="font-size:12px; color:var(--text-muted); border-top:1px solid var(--glass-border); padding-top:6px;">
                    Double-click to open • Right-click item to rename or delete
                </div>
            </div>
        `,
        onInit: (winEl) => {
            let currentPath = AtherVFS.getHomePath();
            const pathInput = winEl.querySelector("#fm-path");
            const grid = winEl.querySelector("#fm-grid");
            const status = winEl.querySelector("#fm-status");

            const renderDir = () => {
                const node = AtherVFS.getNode(currentPath);
                if (!node || node.type !== "dir") currentPath = "/";
                const dirNode = AtherVFS.getNode(currentPath);
                pathInput.value = currentPath;
                grid.innerHTML = "";

                const entries = Object.keys(dirNode.children).sort((a, b) => {
                    const aDir = dirNode.children[a].type === "dir";
                    const bDir = dirNode.children[b].type === "dir";
                    if (aDir !== bDir) return aDir ? -1 : 1;
                    return a.localeCompare(b);
                });

                if (entries.length === 0) {
                    grid.innerHTML = `<div style="grid-column:1/-1; color:var(--text-muted); padding:20px; text-align:center;">This folder is empty</div>`;
                    status.textContent = "0 items";
                    return;
                }

                status.textContent = `${entries.length} item(s) in ${currentPath}`;

                entries.forEach(name => {
                    const item = dirNode.children[name];
                    const itemPath = currentPath === "/" ? `/${name}` : `${currentPath}/${name}`;
                    const card = document.createElement("div");
                    card.style.cssText = "display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; padding:8px; border-radius:8px; cursor:pointer; text-align:center; background:rgba(255,255,255,0.04); transition:background 0.15s;";
                    card.onmouseenter = () => card.style.background = "rgba(255,255,255,0.12)";
                    card.onmouseleave = () => card.style.background = "rgba(255,255,255,0.04)";

                    const iconEmoji = item.type === "dir" ? "📁" : "📄";
                    card.innerHTML = `
                        <div style="font-size:32px; line-height:1;">${iconEmoji}</div>
                        <div style="font-size:12px; word-break:break-word; max-width:100%; overflow:hidden; text-overflow:ellipsis;">${name}</div>
                    `;

                    card.addEventListener("dblclick", () => {
                        if (item.type === "dir") {
                            currentPath = itemPath;
                            renderDir();
                        } else {
                            localStorage.setItem("atheros_active_file", itemPath);
                            AtherOS.openApp("notes");
                            window.dispatchEvent(new CustomEvent("atheros:open-file", { detail: { path: itemPath } }));
                        }
                    });

                    card.addEventListener("contextmenu", (e) => {
                        e.preventDefault();
                        const action = prompt(`Manage "${name}":\nType "rename" or "delete"`, "rename");
                        if (!action) return;

                        if (action.toLowerCase() === "delete") {
                            delete dirNode.children[name];
                            AtherVFS.save();
                            renderDir();
                        } else if (action.toLowerCase() === "rename") {
                            const newName = prompt("Enter new name:", name);
                            if (newName && newName !== name && !dirNode.children[newName]) {
                                dirNode.children[newName] = dirNode.children[name];
                                delete dirNode.children[name];
                                AtherVFS.save();
                                renderDir();
                            }
                        }
                    });

                    grid.appendChild(card);
                });
            };

            winEl.querySelector("#fm-up").addEventListener("click", () => {
                currentPath = AtherVFS.resolvePath(currentPath, "..");
                renderDir();
            });

            winEl.querySelector("#fm-home").addEventListener("click", () => {
                currentPath = AtherVFS.getHomePath();
                renderDir();
            });

            winEl.querySelector("#fm-new-folder").addEventListener("click", () => {
                const name = prompt("New folder name:");
                if (!name) return;
                const dirNode = AtherVFS.getNode(currentPath);
                if (dirNode.children[name]) return alert("An item with that name already exists.");
                dirNode.children[name] = { type: "dir", mode: "755", owner: AtherConfig.userName.toLowerCase(), group: AtherConfig.userName.toLowerCase(), children: {} };
                AtherVFS.save();
                renderDir();
            });

            winEl.querySelector("#fm-new-file").addEventListener("click", () => {
                const name = prompt("New file name (e.g. todo.txt):");
                if (!name) return;
                const dirNode = AtherVFS.getNode(currentPath);
                if (dirNode.children[name]) return alert("An item with that name already exists.");
                dirNode.children[name] = { type: "file", mode: "644", owner: AtherConfig.userName.toLowerCase(), group: AtherConfig.userName.toLowerCase(), content: "" };
                AtherVFS.save();
                renderDir();
            });

            renderDir();
        }
    },
    {
        id: "users",
        name: "Users & Groups",
        icon: AtherConfig.appIcons.users,
        width: 600,
        height: 430,
        render: () => `
            <div style="display:flex; flex-direction:column; height:100%; gap:12px; font-size:13px;">
                <!-- Top Tabs -->
                <div style="display:flex; gap:8px; border-bottom:1px solid var(--glass-border); padding-bottom:8px; align-items:center;">
                    <button id="ug-tab-users" class="btn-primary" style="padding:5px 14px;">Users</button>
                    <button id="ug-tab-groups" style="padding:5px 14px; border-radius:8px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.08); color:white; cursor:pointer;">Groups</button>
                    <span style="margin-left:auto; font-size:11px; color:var(--text-muted); font-family:monospace;">/etc/passwd • /etc/group</span>
                </div>

                <!-- USERS VIEW -->
                <div id="ug-view-users" style="flex:1; display:flex; flex-direction:column; gap:10px; overflow:hidden;">
                    <div style="display:flex; gap:6px; flex-wrap:wrap; background:rgba(255,255,255,0.04); padding:8px; border-radius:8px;">
                        <input id="ug-new-username" type="text" placeholder="username (e.g. alex)" style="flex:1; min-width:110px; padding:5px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(0,0,0,0.35); color:white;">
                        <input id="ug-new-fullname" type="text" placeholder="Full Name" style="flex:1; min-width:110px; padding:5px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(0,0,0,0.35); color:white;">
                        <label style="display:flex; align-items:center; gap:5px; font-size:12px; cursor:pointer;">
                            <input id="ug-new-sudo" type="checkbox"> sudo admin
                        </label>
                        <button id="ug-add-user-btn" class="btn-primary" style="padding:5px 12px;">+ Add User</button>
                    </div>
                    <div id="ug-users-list" style="flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:6px;"></div>
                </div>

                <!-- GROUPS VIEW -->
                <div id="ug-view-groups" class="hidden" style="flex:1; display:flex; flex-direction:column; gap:10px; overflow:hidden;">
                    <div style="display:flex; gap:6px; flex-wrap:wrap; background:rgba(255,255,255,0.04); padding:8px; border-radius:8px;">
                        <input id="ug-new-groupname" type="text" placeholder="group name (e.g. developers)" style="flex:1; min-width:140px; padding:5px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(0,0,0,0.35); color:white;">
                        <button id="ug-add-group-btn" class="btn-primary" style="padding:5px 12px;">+ Add Group</button>
                    </div>
                    <div id="ug-groups-list" style="flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:8px;"></div>
                </div>
            </div>
        `,
        onInit: (winEl) => {
            const tabUsers = winEl.querySelector("#ug-tab-users");
            const tabGroups = winEl.querySelector("#ug-tab-groups");
            const viewUsers = winEl.querySelector("#ug-view-users");
            const viewGroups = winEl.querySelector("#ug-view-groups");
            const usersList = winEl.querySelector("#ug-users-list");
            const groupsList = winEl.querySelector("#ug-groups-list");

            const switchTab = (tab) => {
                if (tab === "users") {
                    tabUsers.className = "btn-primary";
                    tabUsers.style.cssText = "padding:5px 14px;";
                    tabGroups.className = "";
                    tabGroups.style.cssText = "padding:5px 14px; border-radius:8px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.08); color:white; cursor:pointer;";
                    viewUsers.classList.remove("hidden");
                    viewGroups.classList.add("hidden");
                } else {
                    tabGroups.className = "btn-primary";
                    tabGroups.style.cssText = "padding:5px 14px;";
                    tabUsers.className = "";
                    tabUsers.style.cssText = "padding:5px 14px; border-radius:8px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.08); color:white; cursor:pointer;";
                    viewGroups.classList.remove("hidden");
                    viewUsers.classList.add("hidden");
                }
            };

            tabUsers.addEventListener("click", () => switchTab("users"));
            tabGroups.addEventListener("click", () => switchTab("groups"));

            const renderAll = () => {
                const users = AtherVFS.getUsers();
                const groups = AtherVFS.getGroups();

                // Render Users
                usersList.innerHTML = "";
                users.forEach(u => {
                    const userGroups = groups
                        .filter(g => g.name === u.username || g.members.includes(u.username))
                        .map(g => g.name);
                    const isSudo = userGroups.includes("sudo") || u.username === "root";

                    const row = document.createElement("div");
                    row.style.cssText = "display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px; border-radius:8px; background:rgba(255,255,255,0.05); border:1px solid var(--glass-border); flex-wrap:wrap;";
                    row.innerHTML = `
                        <div style="display:flex; flex-direction:column; gap:3px;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <b>${u.fullName}</b>
                                <span style="font-family:monospace; color:var(--accent); font-size:12px;">@${u.username}</span>
                                <span style="font-size:11px; padding:1px 6px; border-radius:4px; background:${isSudo ? "rgba(56,189,248,0.2)" : "rgba(255,255,255,0.1)"}; color:${isSudo ? "#38bdf8" : "#cbd5e1"};">
                                    ${u.username === "root" ? "root (UID 0)" : isSudo ? "Admin (sudo)" : `Standard (UID ${u.uid})`}
                                </span>
                            </div>
                            <div style="font-size:11px; color:var(--text-muted); font-family:monospace;">
                                Home: ${u.home} • Groups: ${userGroups.join(", ") || "none"}
                            </div>
                        </div>
                        <div style="display:flex; gap:6px; align-items:center;">
                            ${u.username !== "root" ? `
                                <button data-act="toggle-sudo" style="padding:4px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.08); color:white; cursor:pointer; font-size:11px;">
                                    ${isSudo ? "Revoke Sudo" : "Make Admin"}
                                </button>
                                <button data-act="switch" style="padding:4px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(56,189,248,0.18); color:#38bdf8; cursor:pointer; font-size:11px;">
                                    Switch User
                                </button>
                                <button data-act="delete" style="padding:4px 8px; border-radius:6px; border:none; background:rgba(239,68,68,0.25); color:#fca5a5; cursor:pointer; font-size:11px;">
                                    Delete
                                </button>
                            ` : `<span style="font-size:11px; color:var(--text-muted);">System Account</span>`}
                        </div>
                    `;

                    if (u.username !== "root") {
                        row.querySelector('[data-act="toggle-sudo"]').addEventListener("click", () => {
                            AtherVFS.toggleGroupMember("sudo", u.username);
                            renderAll();
                        });

                        row.querySelector('[data-act="switch"]').addEventListener("click", () => {
                            AtherOS.updateUserName(u.fullName || u.username);
                            alert(`Switched active desktop user to ${u.fullName} (${u.username}).`);
                        });

                        row.querySelector('[data-act="delete"]').addEventListener("click", () => {
                            const delHome = confirm(`Delete user "${u.username}"?\nClick OK to confirm.`);
                            if (!delHome) return;
                            const removeDir = confirm(`Also remove home directory ${u.home}?`);
                            const res = AtherVFS.deleteUser(u.username, removeDir);
                            if (!res.ok) alert(res.error);
                            renderAll();
                        });
                    }

                    usersList.appendChild(row);
                });

                // Render Groups
                groupsList.innerHTML = "";
                groups.forEach(g => {
                    const card = document.createElement("div");
                    card.style.cssText = "display:flex; flex-direction:column; gap:8px; padding:10px; border-radius:8px; background:rgba(255,255,255,0.05); border:1px solid var(--glass-border);";

                    const memberBadges = users.map(u => {
                        const isMember = g.members.includes(u.username) || g.name === u.username;
                        const locked = g.name === u.username;
                        return `
                            <button data-user="${u.username}" ${locked ? "disabled" : ""} style="padding:2px 8px; border-radius:12px; font-size:11px; cursor:${locked ? "default" : "pointer"}; border:1px solid ${isMember ? "var(--accent)" : "var(--glass-border)"}; background:${isMember ? "rgba(56,189,248,0.22)" : "transparent"}; color:${isMember ? "white" : "var(--text-muted)"};">
                                ${isMember ? "✓ " : "+ "}${u.username}
                            </button>
                        `;
                    }).join("");

                    card.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <b style="font-family:monospace; font-size:14px;">${g.name}</b>
                                <span style="font-size:11px; color:var(--text-muted); margin-left:8px;">GID: ${g.gid}</span>
                            </div>
                            <div style="display:flex; gap:6px;">
                                ${g.name !== "root" && g.name !== "sudo" ? `
                                    <button data-act="rename-grp" style="padding:3px 8px; border-radius:6px; border:1px solid var(--glass-border); background:rgba(255,255,255,0.08); color:white; cursor:pointer; font-size:11px;">Rename</button>
                                    <button data-act="del-grp" style="padding:3px 8px; border-radius:6px; border:none; background:rgba(239,68,68,0.25); color:#fca5a5; cursor:pointer; font-size:11px;">Delete</button>
                                ` : `<span style="font-size:11px; color:var(--text-muted);">System Group</span>`}
                            </div>
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                            <span style="font-size:11px; color:var(--text-muted);">Members:</span>
                            ${memberBadges}
                        </div>
                    `;

                    card.querySelectorAll("button[data-user]").forEach(btn => {
                        btn.addEventListener("click", () => {
                            AtherVFS.toggleGroupMember(g.name, btn.dataset.user);
                            renderAll();
                        });
                    });

                    const renameBtn = card.querySelector('[data-act="rename-grp"]');
                    if (renameBtn) {
                        renameBtn.addEventListener("click", () => {
                            const next = prompt(`Rename group "${g.name}" to:`, g.name);
                            if (!next || next === g.name) return;
                            const res = AtherVFS.renameGroup(g.name, next);
                            if (!res.ok) alert(res.error);
                            renderAll();
                        });
                    }

                    const delBtn = card.querySelector('[data-act="del-grp"]');
                    if (delBtn) {
                        delBtn.addEventListener("click", () => {
                            if (!confirm(`Delete group "${g.name}"?`)) return;
                            const res = AtherVFS.deleteGroup(g.name);
                            if (!res.ok) alert(res.error);
                            renderAll();
                        });
                    }

                    groupsList.appendChild(card);
                });
            };

            winEl.querySelector("#ug-add-user-btn").addEventListener("click", () => {
                const uInput = winEl.querySelector("#ug-new-username");
                const fInput = winEl.querySelector("#ug-new-fullname");
                const sInput = winEl.querySelector("#ug-new-sudo");
                const res = AtherVFS.createUser(uInput.value, fInput.value, sInput.checked);
                if (!res.ok) return alert(res.error);
                uInput.value = "";
                fInput.value = "";
                sInput.checked = false;
                renderAll();
            });

            winEl.querySelector("#ug-add-group-btn").addEventListener("click", () => {
                const gInput = winEl.querySelector("#ug-new-groupname");
                const res = AtherVFS.createGroup(gInput.value);
                if (!res.ok) return alert(res.error);
                gInput.value = "";
                renderAll();
            });

            window.addEventListener("atheros:vfs-updated", renderAll);
            renderAll();
        }
    },
    {
        id: "notes",
        name: "Notes",
        icon: AtherConfig.appIcons.notes,
        width: 440,
        height: 340,
        render: () => `
            <div style="display:flex; flex-direction:column; height:100%; gap:8px;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--glass-border); padding-bottom:6px; font-size:12px;">
                    <span id="notes-filepath" style="font-family:monospace; color:var(--accent);"></span>
                    <button id="notes-save-as" class="btn-primary" style="padding:3px 10px; font-size:12px;">Save As...</button>
                </div>
                <textarea id="notes-area" style="flex:1; width:100%; background:transparent; border:none; color:white; resize:none; outline:none; font-size:14px; line-height:1.5;"></textarea>
            </div>
        `,
        onInit: (winEl) => {
            const area = winEl.querySelector("#notes-area");
            const fileLabel = winEl.querySelector("#notes-filepath");
            let activePath = localStorage.getItem("atheros_active_file") || `${AtherVFS.getHomePath()}/welcome.txt`;

            const loadFile = (path) => {
                const node = AtherVFS.getNode(path);
                if (node && node.type === "file") {
                    activePath = path;
                    localStorage.setItem("atheros_active_file", path);
                    fileLabel.textContent = path;
                    area.value = node.content;
                } else {
                    fileLabel.textContent = "Scratchpad (unsaved)";
                    area.value = localStorage.getItem("atheros_notes") || "";
                }
            };

            area.addEventListener("input", () => {
                const node = AtherVFS.getNode(activePath);
                if (node && node.type === "file") {
                    node.content = area.value;
                    AtherVFS.save();
                } else {
                    localStorage.setItem("atheros_notes", area.value);
                }
            });

            winEl.querySelector("#notes-save-as").addEventListener("click", () => {
                const target = prompt("Save file path (e.g. ~/documents/idea.txt):", activePath);
                if (!target) return;
                const resolved = AtherVFS.resolvePath(AtherVFS.getHomePath(), target);
                const { parent, name } = AtherVFS.getParentAndName(resolved);
                if (!parent || parent.type !== "dir") return alert("Target directory does not exist.");
                parent.children[name] = { type: "file", mode: "644", owner: AtherConfig.userName.toLowerCase(), group: AtherConfig.userName.toLowerCase(), content: area.value };
                AtherVFS.save();
                loadFile(resolved);
            });

            window.addEventListener("atheros:open-file", (e) => {
                if (e.detail && e.detail.path) loadFile(e.detail.path);
            });

            loadFile(activePath);
        }
    },
    {
        id: "terminal",
        name: "Terminal",
        icon: AtherConfig.appIcons.terminal,
        width: 580,
        height: 390,
        render: () => `
            <div style="font-family:monospace; font-size:13px; color:#22c55e; height:100%; display:flex; flex-direction:column; position:relative;">
                <div id="term-shell-view" style="height:100%; display:flex; flex-direction:column;">
                    <div id="term-output" style="flex:1; overflow-y:auto; margin-bottom:8px; white-space:pre-wrap; line-height:1.4;">AtherOS Kernel v2.0.0 — Type 'help' or 'man &lt;cmd&gt;' for commands.\n\n</div>
                    <div style="display:flex; gap:6px; align-items:center;">
                        <span id="term-prompt" style="color:#38bdf8; white-space:nowrap;"></span>
                        <input id="term-input" type="text" autocomplete="off" spellcheck="false" style="flex:1; min-width:0; background:transparent; border:none; color:white; font-family:monospace; outline:none;" autofocus>
                    </div>
                </div>

                <div id="term-nano-view" class="hidden" style="height:100%; display:flex; flex-direction:column; color:white;">
                    <div style="background:white; color:#0f172a; padding:2px 8px; display:flex; justify-content:space-between; font-weight:bold;">
                        <span>GNU nano 7.2</span>
                        <span id="nano-filename">File: untitled.txt</span>
                        <span id="nano-modified"></span>
                    </div>
                    <textarea id="nano-editor" spellcheck="false" style="flex:1; width:100%; background:transparent; border:none; color:#f8fafc; font-family:monospace; font-size:13px; line-height:1.45; resize:none; outline:none; padding:8px 2px;"></textarea>
                    <div id="nano-status" style="text-align:center; background:rgba(255,255,255,0.12); color:#facc15; font-size:12px; min-height:18px; padding:1px 6px;"></div>
                    <div style="display:flex; gap:14px; flex-wrap:wrap; padding-top:4px; font-size:12px;">
                        <span id="nano-btn-save" style="cursor:pointer;"><b style="background:white; color:#0f172a; padding:0 4px;">^O</b> Write Out</span>
                        <span id="nano-btn-exit" style="cursor:pointer;"><b style="background:white; color:#0f172a; padding:0 4px;">^X</b> Exit</span>
                    </div>
                </div>
            </div>
        `,
        onInit: (winEl) => {
            const shell = new AtherShell();
            const shellView = winEl.querySelector("#term-shell-view");
            const input = winEl.querySelector("#term-input");
            const output = winEl.querySelector("#term-output");
            const promptEl = winEl.querySelector("#term-prompt");

            const nanoView = winEl.querySelector("#term-nano-view");
            const nanoFilename = winEl.querySelector("#nano-filename");
            const nanoModified = winEl.querySelector("#nano-modified");
            const nanoEditor = winEl.querySelector("#nano-editor");
            const nanoStatus = winEl.querySelector("#nano-status");

            let nanoState = null;
            let yankBuffer = "";
            let historyIndex = 0;

            const escapeHTML = (str) => str
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");

            const openNano = (data) => {
                nanoState = { ...data, dirty: false };
                nanoFilename.textContent = `File: ${data.fileName}${data.isNew ? " (New File)" : ""}`;
                nanoModified.textContent = "";
                nanoStatus.textContent = data.isNew ? "[ New File ]" : `[ Read ${data.content.split("\n").length} lines ]`;
                nanoEditor.value = data.content;

                shellView.classList.add("hidden");
                nanoView.classList.remove("hidden");
                nanoEditor.focus();
            };

            const saveNano = () => {
                if (!nanoState) return;
                const { parent, name } = AtherVFS.getParentAndName(nanoState.path);
                if (!parent || parent.type !== "dir") {
                    nanoStatus.textContent = "[ Error writing file: Invalid directory ]";
                    return false;
                }
                parent.children[name] = { type: "file", mode: "644", owner: shell.currentUser, group: shell.currentUser, content: nanoEditor.value };
                AtherVFS.save();
                nanoState.dirty = false;
                nanoState.isNew = false;
                nanoFilename.textContent = `File: ${name}`;
                nanoModified.textContent = "";
                const lineCount = nanoEditor.value.split("\n").length;
                nanoStatus.textContent = `[ Wrote ${lineCount} line${lineCount === 1 ? "" : "s"} ]`;
                return true;
            };

            const closeNano = () => {
                if (nanoState && nanoState.dirty) {
                    const saveFirst = confirm(`Save modified buffer "${nanoState.fileName}" before exiting?`);
                    if (saveFirst && !saveNano()) return;
                }
                nanoState = null;
                nanoView.classList.add("hidden");
                shellView.classList.remove("hidden");
                promptEl.textContent = shell.getPrompt();
                input.focus();
            };

            nanoEditor.addEventListener("input", () => {
                if (nanoState && !nanoState.dirty) {
                    nanoState.dirty = true;
                    nanoModified.textContent = "Modified";
                    nanoStatus.textContent = "";
                }
            });

            nanoEditor.addEventListener("keydown", (e) => {
                if (e.ctrlKey && e.key.toLowerCase() === "o") {
                    e.preventDefault();
                    saveNano();
                } else if (e.ctrlKey && e.key.toLowerCase() === "x") {
                    e.preventDefault();
                    closeNano();
                }
            });

            winEl.querySelector("#nano-btn-save").addEventListener("click", saveNano);
            winEl.querySelector("#nano-btn-exit").addEventListener("click", closeNano);

            promptEl.textContent = shell.getPrompt();
            winEl.querySelector(".window-body").addEventListener("click", () => {
                if (!nanoView.classList.contains("hidden")) nanoEditor.focus();
                else input.focus();
            });

            input.addEventListener("keydown", (e) => {
                if (e.key === "ArrowUp") {
                    e.preventDefault();
                    if (historyIndex > 0) {
                        historyIndex--;
                        input.value = shell.history[historyIndex] || "";
                    }
                    return;
                }
                if (e.key === "ArrowDown") {
                    e.preventDefault();
                    if (historyIndex < shell.history.length - 1) {
                        historyIndex++;
                        input.value = shell.history[historyIndex] || "";
                    } else {
                        historyIndex = shell.history.length;
                        input.value = "";
                    }
                    return;
                }

                if (e.ctrlKey) {
                    const k = e.key.toLowerCase();
                    const pos = input.selectionStart;

                    if (k === "c") {
                        e.preventDefault();
                        output.innerHTML += `<div><span style="color:#38bdf8;">${escapeHTML(shell.getPrompt())}</span> <span style="color:white;">${escapeHTML(input.value)}^C</span></div>`;
                        input.value = "";
                        output.scrollTop = output.scrollHeight;
                    } else if (k === "z") {
                        e.preventDefault();
                        if (input.value.trim()) {
                            const jobId = shell.jobs.length + 1;
                            shell.jobs.push({ id: jobId, pid: 1000 + jobId, cmd: input.value.trim(), status: "Stopped" });
                            output.innerHTML += `<div>[${jobId}]+  Stopped                 ${escapeHTML(input.value)}</div>`;
                            input.value = "";
                        }
                    } else if (k === "l") {
                        e.preventDefault();
                        output.innerHTML = "";
                    } else if (k === "u") {
                        e.preventDefault();
                        yankBuffer = input.value.slice(0, pos);
                        input.value = input.value.slice(pos);
                        input.setSelectionRange(0, 0);
                    } else if (k === "k") {
                        e.preventDefault();
                        yankBuffer = input.value.slice(pos);
                        input.value = input.value.slice(0, pos);
                    } else if (k === "w") {
                        e.preventDefault();
                        const before = input.value.slice(0, pos);
                        const after = input.value.slice(pos);
                        const match = before.match(/(\S+\s*)$/);
                        if (match) {
                            yankBuffer = match[0];
                            const nextBefore = before.slice(0, before.length - match[0].length);
                            input.value = nextBefore + after;
                            input.setSelectionRange(nextBefore.length, nextBefore.length);
                        }
                    } else if (k === "y") {
                        e.preventDefault();
                        const before = input.value.slice(0, pos);
                        const after = input.value.slice(pos);
                        input.value = before + yankBuffer + after;
                        const nextPos = pos + yankBuffer.length;
                        input.setSelectionRange(nextPos, nextPos);
                    } else if (k === "r") {
                        e.preventDefault();
                        const query = input.value;
                        const found = [...shell.history].reverse().find(h => h.includes(query));
                        if (found) input.value = found;
                    } else if (k === "d" && input.value === "") {
                        e.preventDefault();
                        AtherOS.closeApp("terminal");
                    }
                    return;
                }

                if (e.key === "Enter") {
                    const cmd = input.value;
                    const currentPrompt = shell.getPrompt();

                    output.innerHTML += `<div><span style="color:#38bdf8;">${escapeHTML(currentPrompt)}</span> <span style="color:white;">${escapeHTML(cmd)}</span></div>`;

                    if (cmd.trim() === "clear") {
                        output.innerHTML = "";
                    } else {
                        const result = shell.execute(cmd);
                        if (result && typeof result === "object") {
                            if (result.action === "nano") {
                                input.value = "";
                                historyIndex = shell.history.length;
                                openNano(result);
                                return;
                            } else if (result.action === "exit") {
                                AtherOS.closeApp("terminal");
                                return;
                            }
                        } else if (result) {
                            output.innerHTML += `<div>${escapeHTML(result)}</div>`;
                        }
                    }

                    historyIndex = shell.history.length;
                    promptEl.textContent = shell.getPrompt();
                    input.value = "";
                    output.scrollTop = output.scrollHeight;
                }
            });
        }
    },
    {
        id: "calculator",
        name: "Calculator",
        icon: AtherConfig.appIcons.calculator,
        width: 280,
        height: 360,
        render: () => `
            <div style="display:flex; flex-direction:column; height:100%; gap:8px;">
                <input id="calc-display" type="text" readonly style="width:100%; padding:10px; font-size:20px; text-align:right; background:rgba(0,0,0,0.4); border:none; color:white; border-radius:6px;">
                <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; flex:1;">
                    ${['7','8','9','/','4','5','6','*','1','2','3','-','C','0','=','+'].map(btn => 
                        `<button class="calc-btn" style="background:rgba(255,255,255,0.1); border:none; color:white; border-radius:6px; font-size:16px; cursor:pointer;">${btn}</button>`
                    ).join('')}
                </div>
            </div>
        `,
        onInit: (winEl) => {
            const display = winEl.querySelector("#calc-display");
            winEl.querySelectorAll(".calc-btn").forEach(btn => {
                btn.addEventListener("click", () => {
                    const val = btn.textContent;
                    if (val === "C") display.value = "";
                    else if (val === "=") {
                        try { display.value = Function('"use strict";return (' + display.value + ')')(); }
                        catch { display.value = "Error"; }
                    } else {
                        display.value += val;
                    }
                });
            });
        }
    },
    {
                 {
        id: "settings",
        name: "Settings",
        icon: AtherConfig.appIcons.settings,
        width: 440,
        height: 460,
        render: () => `
            <div style="display:flex; flex-direction:column; gap:15px; font-size:13px;">
                <h3>Personalize AtherOS</h3>
                <p style="color:var(--text-muted);">Customize your desktop manager, icons, and wallpaper live, or edit <b>js/config.js</b> for GitHub.</p>
                
                <div>
                    <label><b>Desktop / Display Manager:</b></label><br>
                    <select id="settings-dm-select" style="margin-top:5px; padding:6px 10px; border-radius:6px; border:1px solid var(--glass-border); background:#0f172a; color:white; width:100%;">
                        <option value="xfce" ${AtherOS.desktopManager === "xfce" ? "selected" : ""}>XFCE Desktop Environment</option>
                        <option value="lightdm" ${AtherOS.desktopManager === "lightdm" ? "selected" : ""}>LightDM Greeter & Dock Session</option>
                        <option value="terminal" ${AtherOS.desktopManager === "terminal" ? "selected" : ""}>Terminal (Full-Screen TTY1 Console)</option>
                    </select>
                </div>

                <div>
                    <label><b>Change Wallpaper:</b></label><br>
                    <input type="file" id="upload-wallpaper" accept="image/*" style="margin-top:5px; max-width:100%;">
                </div>

                <div>
                    <label><b>Change OS Icon:</b></label><br>
                    <input type="file" id="upload-os-icon" accept="image/*" style="margin-top:5px; max-width:100%;">
                </div>

                <div>
                    <label><b>Change User Avatar:</b></label><br>
                    <input type="file" id="upload-user-icon" accept="image/*" style="margin-top:5px; max-width:100%;">
                </div>

                <div>
                    <label><b>Change Username:</b></label><br>
                    <div style="display:flex; gap:8px; margin-top:5px; flex-wrap:wrap;">
                        <input type="text" id="change-username" value="${AtherConfig.userName}" style="padding:5px 8px; border-radius:4px; border:none; flex:1; min-width:120px;">
                        <button id="save-username" class="btn-primary" style="padding:5px 12px;">Apply</button>
                    </div>
                </div>
            </div>
        `,
        onInit: (winEl) => {
            winEl.querySelector("#settings-dm-select").addEventListener("change", (e) => {
                AtherOS.setDesktopManager(e.target.value, true);
            });

            const readImage = (input, callback) => {
                input.addEventListener("change", (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => callback(reader.result);
                    reader.readAsDataURL(file);
                });
            };

            readImage(winEl.querySelector("#upload-wallpaper"), (dataUrl) => {
                AtherOS.updateWallpaper(dataUrl);
            });

            readImage(winEl.querySelector("#upload-os-icon"), (dataUrl) => {
                AtherOS.updateOSIcon(dataUrl);
            });

            readImage(winEl.querySelector("#upload-user-icon"), (dataUrl) => {
                AtherOS.updateUserAvatar(dataUrl);
            });

            winEl.querySelector("#save-username").addEventListener("click", () => {
                const newName = winEl.querySelector("#change-username").value.trim();
                if (newName) AtherOS.updateUserName(newName);
            });
        }
    }
]
