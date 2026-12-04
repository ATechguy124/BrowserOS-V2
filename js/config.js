const AtherConfig = {
    // 1. OS Branding & Icon
    osName: "AtherOS",
    // Replace with "assets/icons/os-logo.png" to use your own file
    osIcon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='45' fill='%2338bdf8'/><polygon points='50,20 75,75 50,62 25,75' fill='%230f172a'/></svg>",

    // 2. User Profile & Avatar
    userName: "Admin",
    // Replace with "assets/icons/user-avatar.png" to use your own file
    userAvatar: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='%236366f1'/><circle cx='50' cy='38' r='18' fill='white'/><path d='M20,85 C20,65 80,65 80,85' fill='white'/></svg>",

    // 3. Default Wallpaper (Can be a CSS gradient or "url('assets/wallpaper.jpg')")
    wallpaper: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #311042 100%)",

    // 4. App Icons Registry
    // Swap any of these strings with paths like "assets/icons/notes.png"
    appIcons: {
        notes: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='10' y='6' width='44' height='52' rx='6' fill='%23facc15'/><line x1='18' y1='20' x2='46' y2='20' stroke='%23854d0e' stroke-width='4'/><line x1='18' y1='32' x2='46' y2='32' stroke='%23854d0e' stroke-width='4'/><line x1='18' y1='44' x2='34' y2='44' stroke='%23854d0e' stroke-width='4'/></svg>",
        terminal: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='6' y='10' width='52' height='44' rx='6' fill='%231e293b' stroke='%2394a3b8' stroke-width='3'/><polyline points='16,24 26,32 16,40' fill='none' stroke='%2322c55e' stroke-width='4'/><line x1='30' y1='40' x2='46' y2='40' stroke='%2322c55e' stroke-width='4'/></svg>",
        calculator: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect x='12' y='6' width='40' height='52' rx='6' fill='%2338bdf8'/><rect x='18' y='12' width='28' height='12' fill='%230f172a'/><circle cx='22' cy='34' r='3' fill='white'/><circle cx='32' cy='34' r='3' fill='white'/><circle cx='42' cy='34' r='3' fill='white'/><circle cx='22' cy='46' r='3' fill='white'/><circle cx='32' cy='46' r='3' fill='white'/><circle cx='42' cy='46' r='3' fill='white'/></svg>",
        settings: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='22' fill='%2364748b'/><circle cx='32' cy='32' r='10' fill='%230f172a'/></svg>"
    }
};
