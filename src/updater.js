export const APP_VERSION = '0.6.3.1';
const GITHUB_RELEASES_API = 'https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases/latest';

function getTauriInvoke() {
  if (typeof window === 'undefined') return null;
  if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
    return window.__TAURI_INTERNALS__.invoke;
  }
  if (window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke;
  }
  return null;
}

function isNewerVersion(latest, current) {
  const parse = (v) =>
    String(v || '')
      .trim()
      .replace(/^v/i, '')
      .split('.')
      .map((s) => parseInt(s.replace(/\D.*$/, ''), 10) || 0);
  const a = parse(latest);
  const b = parse(current);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av !== bv) return av > bv;
  }
  return false;
}

export async function checkForUpdate() {
  const invoke = getTauriInvoke();
  if (invoke) {
    // 1. Try seamless in-app updater (tauri-plugin-updater + signed latest.json)
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();
      if (update?.available) {
        return {
          hasUpdate: true,
          currentVersion: APP_VERSION,
          latestVersion: String(update.version || '').replace(/^v/i, ''),
          releaseUrl: 'https://github.com/Al-Ghifari-ai/NORTH/releases/latest',
          notes: String(update.body || '').split('\n').slice(0, 4).join('\n'),
          seamless: true,
          _tauriUpdate: update,
        };
      }
    } catch {
      // Fall back cleanly if pubkey/latest.json is not published yet
    }

    return invoke('check_app_update', { currentVersion: APP_VERSION });
  }

  // Fallback for browser dev mode
  let data = null;
  const res = await fetch(GITHUB_RELEASES_API, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (res.ok) {
    data = await res.json();
  } else {
    const listRes = await fetch('https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases?per_page=10', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (listRes.ok) {
      const list = await listRes.json();
      data = Array.isArray(list) ? list.find((r) => !r.draft) : null;
    }
    if (!data) {
      throw new Error(`Tidak dapat memeriksa rilis GitHub (HTTP ${res.status})`);
    }
  }
  const latestVersion = String(data.tag_name || '').replace(/^v/i, '');
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  const ext = isMac ? '.dmg' : '.exe';
  const matched = (data.assets || []).find((a) => String(a.name || '').toLowerCase().endsWith(ext));

  return {
    hasUpdate: isNewerVersion(latestVersion, APP_VERSION),
    currentVersion: APP_VERSION,
    latestVersion,
    releaseUrl: data.html_url || 'https://github.com/Al-Ghifari-ai/NORTH/releases',
    notes: String(data.body || '').split('\n').slice(0, 4).join('\n'),
    downloadUrl: matched?.browser_download_url || null,
    assetName: matched?.name || null,
  };
}

export async function downloadAndInstallUpdate(updateInfo, onProgress) {
  // 1. Seamless in-place update without installer wizard (preserves 100% of user data)
  if (updateInfo?._tauriUpdate && typeof updateInfo._tauriUpdate.downloadAndInstall === 'function') {
    await updateInfo._tauriUpdate.downloadAndInstall((event) => {
      if (typeof onProgress === 'function') onProgress(event);
    });
    const { relaunch } = await import('@tauri-apps/plugin-process');
    await relaunch();
    return { seamlessInstalled: true };
  }

  // 2. Fallback to GitHub Release installer
  if (!updateInfo?.downloadUrl || !updateInfo?.assetName) {
    window.open(updateInfo?.releaseUrl || 'https://github.com/Al-Ghifari-ai/NORTH/releases', '_blank');
    return { openedBrowser: true };
  }
  const invoke = getTauriInvoke();
  if (invoke) {
    const path = await invoke('download_and_install_update', {
      downloadUrl: updateInfo.downloadUrl,
      assetName: updateInfo.assetName,
    });
    return { installedPath: path };
  }
  window.open(updateInfo.downloadUrl, '_blank');
  return { openedBrowser: true };
}
