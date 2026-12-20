export const APP_VERSION = '0.6.76';
const GITHUB_RELEASES_API = 'https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases/latest';
const GITHUB_LATEST_JSON = 'https://github.com/Al-Ghifari-ai/NORTH/releases/latest/download/latest.json';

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

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export async function fetchVersionReleaseNotes(version = APP_VERSION) {
  const cleanVer = String(version || APP_VERSION).replace(/^v/i, '');
  try {
    const res = await withTimeout(
      fetch(`https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases/tags/v${cleanVer}`, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      }),
      4500
    );
    if (!res.ok) return null;
    const data = await res.json();
    const body = String(data?.body || '').trim();
    if (!body) return null;
    const bullets = body
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^[-*•]\s+/.test(l))
      .map((l) => l.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim())
      .filter(Boolean)
      .slice(0, 5);
    return bullets.length ? bullets : null;
  } catch {
    return null;
  }
}

export async function checkForUpdate() {
  const invoke = getTauriInvoke();
  if (invoke) {
    // 1. Try seamless in-app updater with a fast 5s timeout so popup never stalls
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await withTimeout(check(), 5000);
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
      // Fall back cleanly below
    }

    try {
      const rustRes = await withTimeout(invoke('check_app_update', { currentVersion: APP_VERSION }), 5000);
      if (rustRes?.hasUpdate) return rustRes;
    } catch {
      // Fall through to direct latest.json check
    }

    // 2. Fast cache-busted latest.json check so update banner pops up immediately on launch
    try {
      const res = await withTimeout(fetch(`${GITHUB_LATEST_JSON}?t=${Date.now()}`, { cache: 'no-store' }), 4000);
      if (res.ok) {
        const meta = await res.json();
        const latestVersion = String(meta?.version || '').replace(/^v/i, '');
        if (latestVersion && isNewerVersion(latestVersion, APP_VERSION)) {
          return {
            hasUpdate: true,
            currentVersion: APP_VERSION,
            latestVersion,
            releaseUrl: 'https://github.com/Al-Ghifari-ai/NORTH/releases/latest',
            notes: String(meta?.notes || '').split('\n').slice(0, 4).join('\n'),
            seamless: false,
          };
        }
      }
    } catch {
      // ignore
    }

    return { hasUpdate: false, currentVersion: APP_VERSION, latestVersion: APP_VERSION };
  }

  // Fallback for browser dev mode
  let data = null;
  const res = await fetch(`${GITHUB_RELEASES_API}?t=${Date.now()}`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (res.ok) {
    data = await res.json();
  } else {
    const listRes = await fetch('https://api.github.com/repos/Al-Ghifari-ai/NORTH/releases?per_page=10', {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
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
  if (updateInfo?._tauriUpdate && typeof updateInfo._tauriUpdate.downloadAndInstall === 'function') {
    await updateInfo._tauriUpdate.downloadAndInstall((event) => {
      if (typeof onProgress === 'function') onProgress(event);
    });
    const { relaunch } = await import('@tauri-apps/plugin-process');
    await relaunch();
    return { seamlessInstalled: true };
  }

  // Try obtaining a live Tauri update handle right before falling back to browser
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const liveUpdate = await withTimeout(check(), 6000);
      if (liveUpdate?.available) {
        await liveUpdate.downloadAndInstall((event) => {
          if (typeof onProgress === 'function') onProgress(event);
        });
        const { relaunch } = await import('@tauri-apps/plugin-process');
        await relaunch();
        return { seamlessInstalled: true };
      }
    } catch {
      // fall through
    }
  }

  if (!updateInfo?.downloadUrl || !updateInfo?.assetName) {
    window.open(updateInfo?.releaseUrl || 'https://github.com/Al-Ghifari-ai/NORTH/releases', '_blank');
    return { openedBrowser: true };
  }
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
