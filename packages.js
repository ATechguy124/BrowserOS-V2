export class PackageManager {
  constructor() {
    const savedPackages = localStorage.getItem('webconsole_packages');
    this.installed = savedPackages ? JSON.parse(savedPackages) : [];
    this.isUpdated = false;

    // Available packages in the simulated repository
    this.repository = {
      cowsay: {
        name: 'cowsay',
        version: '3.03+dfsg2-8',
        size: '20.4 kB',
        description: 'configurable talking cow'
      }
    };
  }

  save() {
    localStorage.setItem('webconsole_packages', JSON.stringify(this.installed));
  }

  hasPackage(pkgName) {
    return this.installed.includes(pkgName);
  }

  async update(printLine) {
    const steps = [
      'Hit:1 http://archive.webconsole.os/ubuntu focal InRelease',
      'Get:2 http://archive.webconsole.os/ubuntu focal-updates InRelease [114 kB]',
      'Get:3 http://security.webconsole.os/ubuntu focal-security InRelease [114 kB]',
      'Fetched 228 kB in 1s (312 kB/s)',
      'Reading package lists... Done',
      'Building dependency tree... Done',
      'All packages are up to date.'
    ];

    for (const line of steps) {
      printLine(line);
      await new Promise(r => setTimeout(r, 220));
    }
    this.isUpdated = true;
  }

  async install(pkgName, printLine) {
    if (!pkgName) {
      printLine('E: Package name missing. Usage: apt install <package>', 'error');
      return;
    }

    printLine('Reading package lists... Done');
    printLine('Building dependency tree... Done');

    const pkg = this.repository[pkgName];
    if (!pkg) {
      printLine(`E: Unable to locate package ${pkgName}`, 'error');
      return;
    }

    if (this.hasPackage(pkgName)) {
      printLine(`${pkgName} is already the newest version (${pkg.version}).`);
      printLine('0 upgraded, 0 newly installed, 0 to remove.');
      return;
    }

    printLine('The following NEW packages will be installed:');
    printLine(`  ${pkg.name}`);
    printLine(`0 upgraded, 1 newly installed, 0 to remove.`);
    printLine(`Need to get ${pkg.size} of archives.`);
    await new Promise(r => setTimeout(r, 300));

    printLine(`Get:1 http://archive.webconsole.os/ubuntu focal/universe amd64 ${pkg.name} all ${pkg.version} [${pkg.size}]`);
    await new Promise(r => setTimeout(r, 400));

    printLine(`Fetched ${pkg.size} in 0s (512 kB/s)`);
    printLine(`Selecting previously unselected package ${pkg.name}.`);
    printLine(`(Reading database ... 14208 files and directories currently installed.)`);
    printLine(`Preparing to unpack .../${pkg.name}_${pkg.version}_all.deb ...`);
    await new Promise(r => setTimeout(r, 300));

    printLine(`Unpacking ${pkg.name} (${pkg.version}) ...`);
    await new Promise(r => setTimeout(r, 300));

    printLine(`Setting up ${pkg.name} (${pkg.version}) ...`, 'success');

    this.installed.push(pkgName);
    this.save();
  }
}

export function generateCowsay(words) {
  const text = words.length > 0 ? words.join(' ') : 'Moo!';
  const border = '-'.repeat(text.length + 2);

  return [
    ` ${border}`,
    `< ${text} >`,
    ` ${border}`,
    '        \\   ^__^',
    '         \\  (oo)\\_______',
    '            (__)\\       )\\/\\',
    '                ||----w |',
    '                ||     ||'
  ].join('\n');
}
