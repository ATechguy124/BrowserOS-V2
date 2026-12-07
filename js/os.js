const AtherOS = {
    zIndexCounter: 100,
    openWindows: {},
    desktopManager: localStorage.getItem("atheros_dm") || AtherConfig.defaultDesktopManager || "xfce",

    init() {
        this.applyBranding();
        this.syncDMSelectors();
        this.renderDesktopIcons();
        this.renderStartMenu();
        this.setupEventListeners();
        this.startClock();
    },

    applyBranding() {
        document.title = AtherConfig.osName;
        document.getElementById("boot-os-name").textContent = AtherConfig.osName;
        this.updateWallpaper(AtherConfig.wallpaper);

        this.updateOSIcon(AtherConfig.osIcon);
        this.updateUserAvatar(AtherConfig.userAvatar);
        this.updateUserName(AtherConfig.userName);
    },

    syncDMSelectors() {
        const loginSelect = document.getElementById("login-dm-select");
        const ldmSelect = document.getElementById("ldm-quick-switch");
        if (loginSelect) loginSelect.value = this.desktopManager;
        if (ldmSelect) ldmSelect.value = this.desktopManager;
    },

    setDesktopManager(mode, isLoggedIn = true) {
        const validModes = ["xfce", "lightdm", "terminal"];
        if (!validModes.includes(mode)) return false;

        this.desktopManager = mode;
        localStorage.setItem("atheros_dm", mode);
        this.syncDMSelectors();

        // Update body theme class
        document.body.classList.remove("dm-xfce", "dm-lightdm", "dm-terminal");
        document.body.classList.add(`dm-${mode}`);

        // Update labels
        const label = mode === "xfce" ? "XFCE" : mode === "lightdm" ? "LightDM" : "TTY1";
        const startLabel = document.getElementById("start-dm-label");
        const trayLabel = document.getElementById("tray-dm-indicator");
        if (startLabel) startLabel.textContent = label;
        if (trayLabel) trayLabel.textContent = label;

        if (!isLoggedIn) return true;

        const desktop = document.getElementById("desktop");
        const ttyDesktop = document.getElementById("tty-desktop");
        const lightdmTopbar = document.getElementById("lightdm-topbar");
        const bootScreen = document.getElementById("boot-screen");

        bootScreen.classList.add("hidden");

        if (mode === "terminal") {
            desktop.classList.add("hidden");
            ttyDesktop.classList.remove("hidden");
            this.mountTTYTerminal();
        } else {
            ttyDesktop.classList.add("hidden");
            desktop.classList.remove("hidden");

            if (mode === "lightdm") {
                lightdmTopbar.classList.remove("hidden");
            } else {
                lightdmTopbar.classList.add("hidden");
            }
            this.rescaleAllWindows();
        }
        return true;
    },

    mountTTYTerminal() {
        const tty = document.getElementById("tty-desktop");
        const termApp = AtherApps.find(a => a.id === "terminal");
        if (!termApp) return;

        tty.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #1e293b; padding-bottom:8px; margin-bottom:10px; font-size:12px; color:#94a3b8;">
                <span>AtherOS TTY1 (Console Session) — Type <b>startx</b> for XFCE or <b>dm-tool switch lightdm</b> for LightDM</span>
                <div style="display:flex; gap:6px;">
                    <button id="tty-to-xfce" class="btn-primary" style="padding:3px 10px; font-size:11px;">Switch to XFCE</button>
                    <button id="tty-to-lightdm" style="padding:3px 10px; font-size:11px; border-radius:6px; border:1px solid #334155; background:#1e293b; color:white; cursor:pointer;">Switch to LightDM</button>
                </div>
            </div>
            <div class="window-body" style="flex:1; padding:0; overflow:hidden;">
                ${termApp.render()}
            </div>
        `;

        tty.querySelector("#tty-to-xfce").addEventListener("click", () => this.setDesktopManager("xfce", true));
        tty.querySelector("#tty-to-lightdm").addEventListener("click", () => this.setDesktopManager("lightdm", true));
        termApp.onInit(tty);
    },

    updateWallpaper(wp) {
        if (!wp) return;
        const isCssFunc = wp.startsWith("url(") || wp.includes("gradient(");
        document.body.style.backgroundImage = isCssFunc ? wp : `url("${wp}")`;
        document.body.style.backgroundSize = "contain";
        document.body.style.backgroundPosition = "center center";
        document.body.style.backgroundRepeat = "no-repeat";
    },

    updateOSIcon(src) {
        document.getElementById("os-favicon").href = src;
        document.getElementById("boot-os-logo").src = src;
        document.getElementById("taskbar-os-logo").src = src;
    },

    updateUserAvatar(src) {
        document.getElementById("login-user-avatar").src = src;
        document.getElementById("start-user-avatar").src = src;
    },

    updateUserName(name) {
        AtherConfig.userName = name;
        document.getElementById("login-user-name").textContent = name;
        document.getElementById("start-user-name").textContent = name;
    },

    getTopOffset() {
        return this.desktopManager === "lightdm" ? 32 : 0;
    },

    getTaskbarHeight() {
        const tb = document.getElementById("taskbar");
        return (tb && tb.offsetHeight ? tb.offsetHeight : 48) + (this.desktopManager === "lightdm" ? 12 : 0);
    },

    getScaledDimensions(preferredW, preferredH, indexOffset = 0) {
        const vw = window.innerWidth;
        const topOffset = this.getTopOffset();
        const vh = window.innerHeight - this.getTaskbarHeight() - topOffset;

        if (vw <= 768) {
            return {
                width: vw - 16,
                height: vh - 16,
                left: 8,
                top: topOffset + 8
            };
        }

        const width = Math.min(preferredW, Math.floor(vw * 0.88));
        const height = Math.min(preferredH, Math.floor(vh * 0.85));

        const maxLeft = Math.max(10, vw - width - 10);
        const maxTop = Math.max(topOffset + 10, topOffset + vh - height - 10);

        const left = Math.min(80 + indexOffset * 28, maxLeft);
        const top = Math.min(topOffset + 40 + indexOffset * 28, maxTop);

        return { width, height, left, top };
    },

    renderDesktopIcons() {
        const container = document.getElementById("desktop-icons");
        container.innerHTML = "";
        AtherApps.forEach(app => {
            const el = document.createElement("div");
            el.className = "desktop-icon";
            el.innerHTML = `<img src="${app.icon}" alt="${app.name}"><span>${app.name}</span>`;
            el.addEventListener("dblclick", () => this.openApp(app.id));
            el.addEventListener("click", () => {
                if (window.innerWidth <= 768) this.openApp(app.id);
            });
            container.appendChild(el);
        });
    },

    renderStartMenu() {
        const container = document.getElementById("start-menu-apps");
        container.innerHTML = "";
        AtherApps.forEach(app => {
            const el = document.createElement("div");
            el.className = "start-app-item";
            el.innerHTML = `<img src="${app.icon}" alt="${app.name}"><span>${app.name}</span>`;
            el.addEventListener("click", () => {
                this.openApp(app.id);
                document.getElementById("start-menu").classList.add("hidden");
            });
            container.appendChild(el);
        });
    },

    openApp(appId) {
        if (this.desktopManager === "terminal") return;

        if (this.openWindows[appId]) {
            const existing = this.openWindows[appId];
            existing.el.classList.remove("hidden");
            this.focusWindow(appId);
            return;
        }

        const app = AtherApps.find(a => a.id === appId);
        if (!app) return;

        const rect = this.getScaledDimensions(
            app.width,
            app.height,
            Object.keys(this.openWindows).length
        );

        const winEl = document.createElement("div");
        winEl.className = "window glass";
        winEl.style.width = `${rect.width}px`;
        winEl.style.height = `${rect.height}px`;
        winEl.style.left = `${rect.left}px`;
        winEl.style.top = `${rect.top}px`;
        winEl.style.zIndex = ++this.zIndexCounter;

        winEl.innerHTML = `
            <div class="window-header">
                <div class="window-title">
                    <img src="${app.icon}" alt="">
                    <span>${app.name}</span>
                </div>
                <div class="window-controls">
                    <button class="win-btn win-min" title="Minimize"></button>
                    <button class="win-btn win-max" title="Maximize"></button>
                    <button class="win-btn win-close" title="Close"></button>
                </div>
            </div>
            <div class="window-body">${app.render()}</div>
        `;

        document.getElementById("windows-container").appendChild(winEl);

        const taskItem = document.createElement("div");
        taskItem.className = "taskbar-item active";
        taskItem.innerHTML = `<img src="${app.icon}" alt=""><span>${app.name}</span>`;
        taskItem.addEventListener("click", () => {
            if (winEl.classList.contains("hidden")) {
                winEl.classList.remove("hidden");
            }
            this.focusWindow(appId);
        });
        document.getElementById("taskbar-apps").appendChild(taskItem);

        this.openWindows[appId] = {
            el: winEl,
            taskItem,
            isMaximized: window.innerWidth <= 768
        };

        winEl.addEventListener("mousedown", () => this.focusWindow(appId));
        winEl.addEventListener("touchstart", () => this.focusWindow(appId), { passive: true });
        winEl.querySelector(".win-close").addEventListener("click", () => this.closeApp(appId));
        winEl.querySelector(".win-min").addEventListener("click", () => {
            winEl.classList.add("hidden");
            taskItem.classList.remove("active");
        });
        winEl.querySelector(".win-max").addEventListener("click", () => this.toggleMaximize(appId));

        this.makeDraggable(winEl, winEl.querySelector(".window-header"));
        if (app.onInit) app.onInit(winEl);
        this.focusWindow(appId);
    },

    closeApp(appId) {
        const win = this.openWindows[appId];
        if (!win) return;
        win.el.remove();
        win.taskItem.remove();
        delete this.openWindows[appId];
    },

    focusWindow(appId) {
        Object.keys(this.openWindows).forEach(id => {
            this.openWindows[id].taskItem.classList.remove("active");
        });
        const win = this.openWindows[appId];
        if (win) {
            win.el.style.zIndex = ++this.zIndexCounter;
            win.taskItem.classList.add("active");
        }
    },

    toggleMaximize(appId) {
        const win = this.openWindows[appId];
        if (!win) return;
        const topOffset = this.getTopOffset();
        const availHeight = window.innerHeight - this.getTaskbarHeight() - topOffset;

        if (!win.isMaximized) {
            win.prevRect = {
                top: win.el.style.top,
                left: win.el.style.left,
                width: win.el.style.width,
                height: win.el.style.height
            };
            win.el.style.top = `${topOffset}px`;
            win.el.style.left = "0px";
            win.el.style.width = `${window.innerWidth}px`;
            win.el.style.height = `${availHeight}px`;
            win.isMaximized = true;
        } else {
            if (win.prevRect) {
                Object.assign(win.el.style, win.prevRect);
            }
            win.isMaximized = false;
            this.rescaleAllWindows();
        }
    },

    rescaleAllWindows() {
        const vw = window.innerWidth;
        const topOffset = this.getTopOffset();
        const vh = window.innerHeight - this.getTaskbarHeight() - topOffset;

        Object.values(this.openWindows).forEach(win => {
            const el = win.el;
            if (win.isMaximized || vw <= 768) {
                el.style.left = vw <= 768 ? "8px" : "0px";
                el.style.top = vw <= 768 ? `${topOffset + 8}px` : `${topOffset}px`;
                el.style.width = vw <= 768 ? `${vw - 16}px` : `${vw}px`;
                el.style.height = vw <= 768 ? `${vh - 16}px` : `${vh}px`;
                return;
            }

            const curW = Math.min(el.offsetWidth, vw - 16);
            const curH = Math.min(el.offsetHeight, vh - 16);
            const curL = Math.max(0, Math.min(el.offsetLeft, vw - curW));
            const curT = Math.max(topOffset, Math.min(el.offsetTop, topOffset + vh - curH));

            el.style.width = `${curW}px`;
            el.style.height = `${curH}px`;
            el.style.left = `${curL}px`;
            el.style.top = `${curT}px`;
        });
    },

    makeDraggable(winEl, handle) {
        let offsetX = 0, offsetY = 0, isDragging = false;

        const startDrag = (clientX, clientY, target) => {
            if (target.classList.contains("win-btn") || window.innerWidth <= 768) return;
            isDragging = true;
            offsetX = clientX - winEl.offsetLeft;
            offsetY = clientY - winEl.offsetTop;
        };

        const onDrag = (clientX, clientY) => {
            if (!isDragging) return;
            const topOffset = this.getTopOffset();
            const maxLeft = window.innerWidth - winEl.offsetWidth;
            const maxTop = window.innerHeight - this.getTaskbarHeight() - winEl.offsetHeight;

            const nextLeft = Math.max(0, Math.min(clientX - offsetX, maxLeft));
            const nextTop = Math.max(topOffset, Math.min(clientY - offsetY, maxTop));

            winEl.style.left = `${nextLeft}px`;
            winEl.style.top = `${nextTop}px`;
        };

        handle.addEventListener("mousedown", (e) => startDrag(e.clientX, e.clientY, e.target));
        document.addEventListener("mousemove", (e) => onDrag(e.clientX, e.clientY));
        document.addEventListener("mouseup", () => { isDragging = false; });

        handle.addEventListener("touchstart", (e) => {
            const touch = e.touches[0];
            startDrag(touch.clientX, touch.clientY, e.target);
        }, { passive: true });
        document.addEventListener("touchmove", (e) => {
            if (!isDragging) return;
            const touch = e.touches[0];
            onDrag(touch.clientX, touch.clientY);
        }, { passive: true });
        document.addEventListener("touchend", () => { isDragging = false; });
    },

    setupEventListeners() {
        const loginSelect = document.getElementById("login-dm-select");
        if (loginSelect) {
            loginSelect.addEventListener("change", (e) => {
                this.setDesktopManager(e.target.value, false);
            });
        }

        const loginBtn = document.getElementById("login-btn");
        if (loginBtn) {
            loginBtn.addEventListener("click", () => {
                const chosenMode = loginSelect ? loginSelect.value : this.desktopManager;
                this.setDesktopManager(chosenMode, true);
            });
        }

        const ldmSwitch = document.getElementById("ldm-quick-switch");
        if (ldmSwitch) {
            ldmSwitch.addEventListener("change", (e) => {
                this.setDesktopManager(e.target.value, true);
            });
        }

        const lockBtn = document.getElementById("lock-btn");
        if (lockBtn) {
            lockBtn.addEventListener("click", () => {
                document.getElementById("start-menu").classList.add("hidden");
                document.getElementById("desktop").classList.add("hidden");
                document.getElementById("tty-desktop").classList.add("hidden");
                document.getElementById("boot-screen").classList.remove("hidden");
            });
        }

        const startBtn = document.getElementById("start-btn");
        if (startBtn) {
            startBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                document.getElementById("start-menu").classList.toggle("hidden");
            });
        }

        document.addEventListener("click", (e) => {
            const startMenu = document.getElementById("start-menu");
            const btn = document.getElementById("start-btn");
            if (startMenu && !startMenu.contains(e.target) && (!btn || !btn.contains(e.target))) {
                startMenu.classList.add("hidden");
            }
        });

        window.addEventListener("resize", () => this.rescaleAllWindows());
    },

    startClock() {
        const update = () => {
            const now = new Date();
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const clock = document.getElementById("clock");
            if (clock) clock.textContent = timeStr;
            const ldmClock = document.getElementById("ldm-clock");
            if (ldmClock) ldmClock.textContent = timeStr;
        };
        update();
        setInterval(update, 1000);
    }
};

window.addEventListener("DOMContentLoaded", () => AtherOS.init());
