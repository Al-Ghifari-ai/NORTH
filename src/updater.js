export const APP_VERSION = '0.7.5';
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
      .slice(0, 6);
    return bullets.length ? bullets : null;
  } catch {
    return null;
  }
}

async function fetchLatestJsonFastBrowser() {
  const res = await withTimeout(
    fetch(`${GITHUB_LATEST_JSON}?t=${Date.now()}`, { cache: 'no-store' }),
    4000
  );
  if (!res.ok) return null;
  const meta = await res.json();
  const latestVersion = String(meta?.version || '').replace(/^v/i, '');
  if (!latestVersion) return null;
  return {
    hasUpdate: isNewerVersion(latestVersion, APP_VERSION),
    currentVersion: APP_VERSION,
    latestVersion,
    releaseUrl: 'https://github.com/Al-Ghifari-ai/NORTH/releases/latest',
    notes: String(meta?.notes || '').split('\n').slice(0, 4).join('\n'),
    seamless: true,
  };
}

/**
 * Instant CORS-free update check on launch:
 * Races native Rust `check_latest_json_fast` (~300ms, bypasses WebView2 CORS)
 * with `tauri-plugin-updater` `check()` so the update popup appears immediately on app open.
 */
export async function checkForUpdate() {
  const invoke = getTauriInvoke();
  if (invoke) {
    const rustFastPromise = (async () => {
      try {
        const res = await withTimeout(
          invoke('check_latest_json_fast', { currentVersion: APP_VERSION }),
          4500
        );
        if (res?.latestVersion) return res;
      } catch {
        // ignore
      }
      return null;
    })();

    const tauriCheckPromise = (async () => {
      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const update = await withTimeout(check(), 5500);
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
        // ignore
      }
      return null;
    })();

    // Fast path: wait up to 1.4s for tauri-plugin-updater, otherwise immediately use Rust fast check
    const [fastRes, quickTauri] = await Promise.all([
      rustFastPromise,
      Promise.race([tauriCheckPromise, new Promise((r) => setTimeout(() => r(null), 1400))]),
    ]);

    if (quickTauri?.hasUpdate) return quickTauri;
    if (fastRes?.hasUpdate) {
      tauriCheckPromise.then((late) => {
        if (late?._tauriUpdate) fastRes._tauriUpdate = late._tauriUpdate;
      });
      return fastRes;
    }

    const lateTauri = await tauriCheckPromise;
    if (lateTauri?.hasUpdate) return lateTauri;

    try {
      const rustFallback = await withTimeout(
        invoke('check_app_update', { currentVersion: APP_VERSION }),
        4500
      );
      if (rustFallback?.hasUpdate) return rustFallback;
    } catch {
      // ignore
    }

    return { hasUpdate: false, currentVersion: APP_VERSION, latestVersion: APP_VERSION };
  }

  // Browser dev fallback
  const fast = await fetchLatestJsonFastBrowser().catch(() => null);
  if (fast) return fast;

  const res = await fetch(`${GITHUB_RELEASES_API}?t=${Date.now()}`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Tidak dapat memeriksa rilis GitHub (HTTP ${res.status})`);
  const data = await res.json();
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
