const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = 'node_modules';
const itemsToFix = {};
const pnpmStoreDir = 'node_modules/.pnpm';

// Collect junction entries in root node_modules
const entries = fs.readdirSync(root);
for (const entry of entries) {
    if (entry === '.pnpm') continue;
    const fullPath = path.join(root, entry);
    let stat;
    try { stat = fs.lstatSync(fullPath); } catch (e) { continue; }

    if (entry.startsWith('@')) {
        try {
            const subs = fs.readdirSync(fullPath);
            for (const sub of subs) {
                const subPath = path.join(fullPath, sub);
                let subStat;
                try { subStat = fs.lstatSync(subPath); } catch (e) { continue; }
                if (subStat.isReparsePoint()) {
                    itemsToFix[subPath] = entry + '/' + sub;
                }
            }
        } catch (e) {}
    } else {
        if (stat.isReparsePoint()) {
            itemsToFix[fullPath] = entry;
        }
    }
}

console.log('Found ' + Object.keys(itemsToFix).length + ' junction entries to fix');

// Find matching pnpm store directories
const pnpmDirs = fs.readdirSync(pnpmStoreDir);
const pnpmFixTargets = {};

for (const [juncPath, name] of Object.entries(itemsToFix)) {
    let pkgName;
    if (name.includes('/')) {
        const [scope, bareName] = name.split('/');
        pkgName = scope + '+' + bareName;
    } else {
        pkgName = name;
    }

    const matches = pnpmDirs.filter(d => d.startsWith(pkgName + '@'));
    if (matches.length === 0) continue;

    const storeDir = matches[0];
    let srcPath;
    if (name.includes('/')) {
        const [scope, bareName] = name.split('/');
        srcPath = path.join(pnpmStoreDir, storeDir, 'node_modules', scope, bareName);
    } else {
        srcPath = path.join(pnpmStoreDir, storeDir, 'node_modules', name);
    }

    if (fs.existsSync(srcPath) && fs.existsSync(path.join(srcPath, 'package.json'))) {
        pnpmFixTargets[juncPath] = srcPath;
    } else {
        console.log('  SKIP ' + name + ': store not found');
    }
}

console.log('Found ' + Object.keys(pnpmFixTargets).length + ' fixable entries');

// Fix: remove junction and copy real content
let fixed = 0, failed = 0;
for (const [juncPath, srcPath] of Object.entries(pnpmFixTargets)) {
    try {
        execSync(`rmdir "${juncPath}"`, { stdio: 'ignore', timeout: 10000 });
        execSync(`xcopy /E /I /Q /Y "${srcPath}" "${juncPath}"`, { stdio: 'ignore', timeout: 30000 });
        fixed++;
        const name = path.basename(juncPath);
        const parent = path.basename(path.dirname(juncPath));
        const displayName = parent.startsWith('@') ? parent + '/' + name : name;
        console.log('  OK ' + displayName);
    } catch (e) {
        console.error('  FAIL ' + juncPath + ': ' + e.message);
        failed++;
    }
}

console.log('Done: fixed ' + fixed + ', failed ' + failed);
