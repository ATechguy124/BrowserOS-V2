const AtherApps = [
    {
        id: "notes",
        name: "Notes",
        icon: AtherConfig.appIcons.notes,
        width: 400,
        height: 320,
        render: () => {
            const savedText = localStorage.getItem("atheros_notes") || "Welcome to AtherOS Notes! Your text saves automatically.";
            return `
                <textarea id="notes-area" style="width:100%; height:100%; background:transparent; border:none; color:white; resize:none; outline:none; font-size:14px; line-height:1.5;">${savedText}</textarea>
            `;
        },
        onInit: (winEl) => {
            const area = winEl.querySelector("#notes-area");
            area.addEventListener("input", () => {
                localStorage.setItem("atheros_notes", area.value);
            });
        }
    },
    {
        id: "terminal",
        name: "Terminal",
        icon: AtherConfig.appIcons.terminal,
        width: 480,
        height: 320,
        render: () => `
            <div style="font-family:monospace; font-size:13px; color:#22c55e; height:100%; display:flex; flex-direction:column;">
                <div id="term-output" style="flex:1; overflow-y:auto; margin-bottom:8px;">
                    AtherOS Kernel v1.0.0<br>Type 'help' for available commands.<br><br>
                </div>
                <div style="display:flex; gap:6px;">
                    <span>${AtherConfig.userName.toLowerCase()}@atheros:~$</span>
                    <input id="term-input" type="text" style="flex:1; background:transparent; border:none; color:white; font-family:monospace; outline:none;" autofocus>
                </div>
            </div>
        `,
        onInit: (winEl) => {
            const input = winEl.querySelector("#term-input");
            const output = winEl.querySelector("#term-output");
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    const cmd = input.value.trim();
                    output.innerHTML += `<div><span style="color:#38bdf8;">$ ${cmd}</span></div>`;
                    
                    if (cmd === "help") {
                        output.innerHTML += `<div>Commands: help, clear, whoami, date, about</div>`;
                    } else if (cmd === "clear") {
                        output.innerHTML = "";
                    } else if (cmd === "whoami") {
                        output.innerHTML += `<div>${AtherConfig.userName}</div>`;
                    } else if (cmd === "date") {
                        output.innerHTML += `<div>${new Date().toString()}</div>`;
                    } else if (cmd === "about") {
                        output.innerHTML += `<div>${AtherConfig.osName} - Modular Web OS</div>`;
                    } else if (cmd !== "") {
                        output.innerHTML += `<div>Command not found: ${cmd}</div>`;
                    }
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
        id: "settings",
        name: "Settings",
        icon: AtherConfig.appIcons.settings,
        width: 440,
        height: 380,
        render: () => `
            <div style="display:flex; flex-direction:column; gap:15px; font-size:13px;">
                <h3>Personalize AtherOS</h3>
                <p style="color:var(--text-muted);">Test custom icons live here, or edit <b>js/config.js</b> to make them permanent on GitHub.</p>
                
                <div>
                    <label><b>Change OS Icon:</b></label><br>
                    <input type="file" id="upload-os-icon" accept="image/*" style="margin-top:5px;">
                </div>

                <div>
                    <label><b>Change User Avatar:</b></label><br>
                    <input type="file" id="upload-user-icon" accept="image/*" style="margin-top:5px;">
                </div>

                <div>
                    <label><b>Change Username:</b></label><br>
                    <input type="text" id="change-username" value="${AtherConfig.userName}" style="margin-top:5px; padding:5px; border-radius:4px; border:none;">
                    <button id="save-username" class="btn-primary" style="padding:5px 10px;">Apply</button>
                </div>
            </div>
        `,
        onInit: (winEl) => {
            const readImage = (input, callback) => {
                input.addEventListener("change", (e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => callback(reader.result);
                    reader.readAsDataURL(file);
                });
            };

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
];
