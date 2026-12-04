const AtherOS = {
    zIndexCounter: 100,
    openWindows: {},

    init() {
        this.applyBranding();
        this.renderDesktopIcons();
        this.renderStartMenu();
        this.setupEventListeners();
        this.startClock();
    },

    applyBranding() {
        document.title = AtherConfig.osName;
        document.getElementById("boot-os-name").textContent = AtherConfig.osName;
        document.body.style.background = AtherConfig.wallpaper;

        this.updateOSIcon(AtherConfig.osIcon);
        this.updateUserAvatar(AtherConfig.userAvatar);
        this.updateUserName(AtherConfig.userName);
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

    renderDesktopIcons() {
        const container = document.getElementById("desktop-icons");
        container.innerHTML = "";
        AtherApps.forEach(app => {
            const el = document.createElement("div");
            el.className = "desktop-icon";
            el.innerHTML = `<img src="${app.icon}" alt="${app.name}"><span>${app.name}</span>`;
            el.addEventListener("dblclick", () => this.openApp(app.id));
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
        if (this.openWindows[appId]) {
            const existing = this.openWindows[appId];
            existing.el.classList.remove("hidden");
            this.focusWindow(appId);
            return;
        }

        const app = AtherApps.find(a => a.id === appId);
        if (!app) return;

        const winEl = document.createElement("div");
        winEl.className = "window glass";
        winEl.style.width = `${app.width}px`;
        winEl.style.height = `${app.height}px`;
        winEl.style.left = `${80 + Object.keys(this.openWindows).length * 30}px`;
        winEl.style.top = `${60 + Object.keys(this.openWindows).length * 30}px`;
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

        // Taskbar item
        const taskItem = document.createElement("div");
        taskItem.className = "taskbar-item active";
        taskItem.innerHTML = `<img src="${app.icon}" alt=""><span>${app.name}</span>`;
        taskItem.addEventListener("click", () => {
            if (winEl.classList.contains("hidden")) {
                winEl.classList.remove("hidden");
                this.focusWindow(appId);
            } else {
                this.focusWindow(appId);
            }
        });
        document.getElementById("taskbar-apps").appendChild(taskItem);

        this.openWindows[appId] = { el: winEl, taskItem, isMaximized: false };

        // Window Controls
        winEl.addEventListener("mousedown", () => this.focusWindow(appId));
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
        if (!win.isMaximized) {
            win.prevRect = {
                top: win.el.style.top,
                left: win.el.style.left,
                width: win.el.style.width,
                height: win.el.style.height
            };
            win.el.style.top = "0px";
            win.el.style.left = "0px";
            win.el.style.width = "100%";
            win.el.style.height = "calc(100% - 48px)";
            win.isMaximized = true;
        } else {
            Object.assign(win.el.style, win.prevRect);
            win.isMaximized = false;
        }
    },

    makeDraggable(winEl, handle) {
        let offsetX = 0, offsetY = 0, isDragging = false;

        handle.addEventListener("mousedown", (e) => {
            if (e.target.classList.contains("win-btn")) return;
            isDragging = true;
            offsetX = e.clientX - winEl.offsetLeft;
            offsetY = e.clientY - winEl.offsetTop;
        });

        document.addEventListener("mousemove", (e) => {
            if (!isDragging) return;
            winEl.style.left = `${e.clientX - offsetX}px`;
            winEl.style.top = `${Math.max(0, e.clientY - offsetY)}px`;
        });

        document.addEventListener("mouseup", () => {
            isDragging = false;
        });
    },

    setupEventListeners() {
        // Login
        document.getElementById("login-btn").addEventListener("click", () => {
            document.getElementById("boot-screen").classList.add("hidden");
            document.getElementById("desktop").classList.remove("hidden");
        });

        // Lock
        document.getElementById("lock-btn").addEventListener("click", () => {
            document.getElementById("start-menu").classList.add("hidden");
            document.getElementById("desktop").classList.add("hidden");
            document.getElementById("boot-screen").classList.remove("hidden");
        });

        // Start Menu Toggle
        document.getElementById("start-btn").addEventListener("click", (e) => {
            e.stopPropagation();
            document.getElementById("start-menu").classList.toggle("hidden");
        });

        document.addEventListener("click", (e) => {
            const startMenu = document.getElementById("start-menu");
            if (!startMenu.contains(e.target) && e.target.id !== "start-btn") {
                startMenu.classList.add("hidden");
            }
        });
    },

    startClock() {
        const update = () => {
            const now = new Date();
            document.getElementById("clock").textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        };
        update();
        setInterval(update, 1000);
    }
};

window.addEventListener("DOMContentLoaded", () => AtherOS.init());
