import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { t } from './i18n.js';
import {
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  PROVIDERS,
  getProvider,
  cliGetUsage,
  cliStartLogin,
  cliSubmitLoginCode,
  testProviderConnection,
  fetchAvailableModels,
} from './providers.js';

const CLI_PROVIDERS = PROVIDERS.filter((p) => p.type === 'cli');
const API_PROVIDERS = PROVIDERS.filter((p) => p.type !== 'cli');

function formatCliError(err, lang) {
  const raw = typeof err === 'string' ? err : err?.message || 'Uji koneksi gagal';
  if (raw.includes('CODEX_QUOTA_LIMIT:')) {
    const resetTime = raw.split('CODEX_QUOTA_LIMIT:')[1]?.trim();
    const base = t(lang, 'codexQuotaFreeMsg');
    return resetTime ? `${base} (Reset: ${resetTime})` : base;
  }
  return raw;
}

function QuotaRing({ percent, connected, loading }) {
  const size = 38;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const hasPct = typeof percent === 'number' && !Number.isNaN(percent);
  const clamped = hasPct ? Math.max(0, Math.min(100, percent)) : connected ? 100 : 0;
  const offset = circ - (clamped / 100) * circ;

  const ringColor = !connected
    ? 'rgba(148, 163, 184, 0.45)'
    : hasPct && clamped >= 85
      ? '#ef4444'
      : hasPct && clamped >= 65
        ? '#f59e0b'
        : '#10b981';

  return (
    <div className={`ph-ring-wrap ${loading ? 'is-loading' : ''}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ph-ring-svg">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="ph-ring-track"
          strokeDasharray={!connected && !loading ? '3 3' : undefined}
        />
        {(connected || hasPct) && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={ringColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="ph-ring-fill"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <span className="ph-ring-label">
        {loading ? '·' : hasPct ? `${clamped}%` : connected ? <Check size={14} strokeWidth={2.5} /> : '–'}
      </span>
    </div>
  );
}


function GlassModelSelect({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);

  const updateMenuPos = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const openUp = spaceBelow < 210 && spaceAbove > spaceBelow;
    const maxH = Math.max(120, Math.min(250, openUp ? spaceAbove : spaceBelow));

    setMenuStyle({
      position: 'fixed',
      left: `${Math.max(12, Math.min(rect.left, window.innerWidth - rect.width - 12))}px`,
      width: `${rect.width}px`,
      ...(openUp
        ? { bottom: `${window.innerHeight - rect.top + 6}px`, top: 'auto' }
        : { top: `${rect.bottom + 6}px`, bottom: 'auto' }),
      maxHeight: `${maxH}px`,
      zIndex: 9999,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateMenuPos();
    const onDocClick = (e) => {
      if (
        wrapRef.current &&
        !wrapRef.current.contains(e.target) &&
        (!menuRef.current || !menuRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      updateMenuPos();
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, updateMenuPos]);

  return (
    <div ref={wrapRef} className={`glass-select ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="glass-select-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="glass-select-val">{value || options[0] || '-'}</span>
        <ChevronDown size={15} className={`glass-select-chev ${open ? 'open' : ''}`} />
      </button>
      {open &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            className="glass-select-menu glass-select-portal"
            style={menuStyle}
          >
            {options.map((opt) => {
              const active = opt === value;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`glass-select-opt ${active ? 'active' : ''}`}
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                >
                  <span>{opt}</span>
                  {active && <Check size={14} />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}

export default function ProvidersHub({
  lang = 'id',
  state,
  activeProvider,
  activeModel,
  updateState,
  applyResolvedModels,
  showToast,
}) {
  const [section, setSection] = useState(activeProvider.type === 'cli' ? 'cli' : 'api');
  const [usageMap, setUsageMap] = useState({});
  const [loadingMap, setLoadingMap] = useState({});
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [expandedCli, setExpandedCli] = useState(
    activeProvider.type === 'cli' ? activeProvider.id : CLI_PROVIDERS[0]?.id || 'codex'
  );
  const [rowStatus, setRowStatus] = useState({});
  const [busyRow, setBusyRow] = useState({});
  const [codeDraftMap, setCodeDraftMap] = useState({});
  const [codeBusyMap, setCodeBusyMap] = useState({});
  const [manualCodeOpen, setManualCodeOpen] = useState({});

  // API Key / Router editor state
  const [editingApiId, setEditingApiId] = useState(
    activeProvider.type !== 'cli' ? activeProvider.id : 'gemini'
  );
  const [showKey, setShowKey] = useState(false);
  const [apiTesting, setApiTesting] = useState(false);
  const [apiStatus, setApiStatus] = useState(null);

  const editingApiProvider = getProvider(editingApiId);
  const editingApiKey = state.apiKeys?.[editingApiId] || '';
  const editingDetectedModels = state.detectedModels?.[editingApiId] || [];
  const editingSelectedModel =
    state.selectedModels?.[editingApiId] ||
    (editingApiId === 'custom' || editingApiId === 'ollama' || editingApiId === 'lmstudio'
      ? state.customConfig?.model || editingDetectedModels[0] || editingApiProvider.defaultModel
      : editingDetectedModels[0] || editingApiProvider.defaultModel);

  async function fetchOneUsage(cliKind, passive = true) {
    setLoadingMap((prev) => ({ ...prev, [cliKind]: true }));
    try {
      const res = await cliGetUsage(cliKind, passive);
      setUsageMap((prev) => ({ ...prev, [cliKind]: res }));
      if (res?.loggedIn && res.models?.length > 0) {
        const cur = state.selectedModels?.[cliKind];
        applyResolvedModels(cliKind, cur && res.models.includes(cur) ? cur : res.models[0], res.models);
      }
    } catch (err) {
      const msg = typeof err === 'string' ? err : err?.message || 'Gagal membaca usage';
      setUsageMap((prev) => ({
        ...prev,
        [cliKind]: {
          cliKind,
          installed: false,
          loggedIn: false,
          headline: 'Tidak dapat memeriksa status',
          detail: msg,
          models: [],
        },
      }));
    } finally {
      setLoadingMap((prev) => ({ ...prev, [cliKind]: false }));
    }
  }

  async function refreshAllUsage() {
    if (refreshingAll) return;
    setRefreshingAll(true);
    await Promise.allSettled(CLI_PROVIDERS.map((p) => fetchOneUsage(p.cliKind, true)));
    setRefreshingAll(false);
  }

  useEffect(() => {
    refreshAllUsage();
  }, []);

  async function handleSubmitLoginCode(cliKind) {
    const code = (codeDraftMap[cliKind] || '').trim();
    if (!code || codeBusyMap[cliKind]) return;
    setCodeBusyMap((prev) => ({ ...prev, [cliKind]: true }));
    try {
      await cliSubmitLoginCode(cliKind, code);
      setCodeDraftMap((prev) => ({ ...prev, [cliKind]: '' }));
      setRowStatus((prev) => ({ ...prev, [cliKind]: { ok: true, msg: t(lang, 'phCodeSent') } }));
    } catch (err) {
      const msg = typeof err === 'string' ? err : err?.message || 'Gagal mengirim kode';
      setRowStatus((prev) => ({ ...prev, [cliKind]: { ok: false, msg } }));
    } finally {
      setCodeBusyMap((prev) => ({ ...prev, [cliKind]: false }));
    }
  }

  async function handleConnectCli(cliKind) {
    if (busyRow[cliKind]) return;
    setExpandedCli(cliKind);
    setBusyRow((prev) => ({ ...prev, [cliKind]: 'login' }));
    setRowStatus((prev) => ({ ...prev, [cliKind]: null }));
    try {
      const msg = await cliStartLogin(cliKind);
      setRowStatus((prev) => ({ ...prev, [cliKind]: { ok: true, msg } }));
      updateState((prev) => ({
        ...prev,
        providerId: cliKind,
        cliConnectedMap: { ...(prev.cliConnectedMap || {}), [cliKind]: true },
      }));
      await fetchOneUsage(cliKind, false);
      showToast?.(`${getProvider(cliKind).name} terhubung`);
    } catch (err) {
      const msg = typeof err === 'string' ? err : err?.message || 'Login gagal';
      setRowStatus((prev) => ({ ...prev, [cliKind]: { ok: false, msg } }));
    } finally {
      setBusyRow((prev) => ({ ...prev, [cliKind]: null }));
    }
  }

  async function handleTestCli(cliKind) {
    if (busyRow[cliKind]) return;
    setBusyRow((prev) => ({ ...prev, [cliKind]: 'test' }));
    setRowStatus((prev) => ({ ...prev, [cliKind]: null }));
    try {
      const res = await testProviderConnection({
        providerId: cliKind,
        apiKey: '',
        customConfig: state.customConfig,
        modelOverride: state.selectedModels?.[cliKind] || '',
      });
      applyResolvedModels(cliKind, res.model, res.models);
      setUsageMap((prev) => ({
        ...prev,
        [cliKind]: {
          ...(prev[cliKind] || {}),
          cliKind,
          installed: true,
          loggedIn: true,
          headline: prev[cliKind]?.headline && prev[cliKind]?.loggedIn
            ? prev[cliKind].headline
            : `${t(lang, 'phConnectedReady')} · ${res.model}`,
          models: res.models?.length ? res.models : prev[cliKind]?.models || [],
        },
      }));
      setRowStatus((prev) => ({
        ...prev,
        [cliKind]: { ok: true, msg: `${t(lang, 'phConnectedReady')} · ${res.model}` },
      }));
      updateState((prev) => ({
        ...prev,
        providerId: cliKind,
        cliConnectedMap: { ...(prev.cliConnectedMap || {}), [cliKind]: true },
      }));
      fetchOneUsage(cliKind, false);
      showToast?.(`${getProvider(cliKind).name} · ${t(lang, 'phConnectedReady')}`);
    } catch (err) {
      const msg = formatCliError(err, lang);
      setRowStatus((prev) => ({ ...prev, [cliKind]: { ok: false, msg } }));
    } finally {
      setBusyRow((prev) => ({ ...prev, [cliKind]: null }));
    }
  }

  async function handleTestApi() {
    if (apiTesting) return;
    setApiTesting(true);
    setApiStatus(null);
    try {
      const res = await testProviderConnection({
        providerId: editingApiId,
        apiKey: editingApiKey,
        customConfig: state.customConfig,
        modelOverride:
          editingApiId === 'custom' || editingApiId === 'ollama' || editingApiId === 'lmstudio'
            ? state.customConfig?.model || ''
            : editingSelectedModel,
      });
      applyResolvedModels(editingApiId, res.model, res.models);
      updateState({ providerId: editingApiId });
      setApiStatus({
        ok: true,
        msg: `Terhubung · ${res.models?.length || 1} model terdeteksi · Aktif: ${res.model}`,
      });
      showToast?.(`${editingApiProvider.name} aktif`);
    } catch (err) {
      const msg = typeof err === 'string' ? err : err?.message || 'Koneksi gagal';
      setApiStatus({ ok: false, msg });
    } finally {
      setApiTesting(false);
    }
  }

  async function handleUseApiProvider() {
    updateState({ providerId: editingApiId });
    if (
      (editingApiKey.trim() || editingApiId === 'custom' || editingApiId === 'ollama' || editingApiId === 'lmstudio') &&
      editingDetectedModels.length === 0
    ) {
      try {
        const models = await fetchAvailableModels({
          providerId: editingApiId,
          apiKey: editingApiKey,
          customConfig: state.customConfig,
          timeoutMs: 8000,
        });
        if (models.length > 0) {
          applyResolvedModels(editingApiId, models[0], models);
        }
      } catch {
        // non-blocking
      }
    }
    showToast?.(`Beralih ke ${editingApiProvider.name}`);
  }

  const showEndpointFields =
    editingApiId === 'custom' || editingApiId === 'ollama' || editingApiId === 'lmstudio';

  return (
    <div className="ph-scroll-area">
      <div className="inner-panel-card ph-sheet anim-card-scale-in">
        {/* Top editorial header */}
        <div className="ph-header">
          <div>
            <div className="ph-active-chip">
              <span className="ph-live-dot" />
              <span>
                {t(lang, 'phActive')}: <strong>{activeProvider.name}</strong>
                {activeModel ? ` · ${activeModel}` : ''}
              </span>
            </div>
            <h2 className="ph-title">{t(lang, 'phTitle')}</h2>
            <p className="ph-sub">
              {t(lang, 'phSub')}
            </p>
          </div>
          <button
            type="button"
            className="ph-ghost-btn"
            disabled={refreshingAll}
            onClick={refreshAllUsage}
          >
            <RefreshCw size={14} className={refreshingAll ? 'spin-icon' : ''} />
            <span>{refreshingAll ? t(lang, 'phChecking') : t(lang, 'phRefresh')}</span>
          </button>
        </div>

        {/* Minimalist animated segmented switcher */}
        <div className="ph-seg-track">
          <div className={`ph-seg-slider ${section === 'api' ? 'is-right' : ''}`} />
          <button
            type="button"
            className={`ph-seg-tab ${section === 'cli' ? 'active' : ''}`}
            onClick={() => setSection('cli')}
          >
            <Sparkles size={14} />
            <span>{t(lang, 'phCliTab')}</span>
          </button>
          <button
            type="button"
            className={`ph-seg-tab ${section === 'api' ? 'active' : ''}`}
            onClick={() => setSection('api')}
          >
            <Zap size={14} />
            <span>{t(lang, 'phApiTab')}</span>
          </button>
        </div>

        {/* SECTION 1: CLI PACKAGES & LIVE USAGE */}
        {section === 'cli' && (
          <div className="ph-list" key="cli-list">
            {CLI_PROVIDERS.map((prov, idx) => {
              const info = usageMap[prov.cliKind];
              const isLoading = Boolean(loadingMap[prov.cliKind]);
              const isActive = state.providerId === prov.id;
              const isExpanded = expandedCli === prov.id;
              const isConnected = Boolean(info?.loggedIn || state.cliConnectedMap?.[prov.cliKind]);
              const isInstalled = Boolean(info?.installed);
              const rawPct = info?.percentUsed;
              const headlineLooksRemaining = /\b(remaining|left|tersisa|sisa)\b/i.test(info?.headline || '');
              const pct =
                typeof rawPct === 'number' && !Number.isNaN(rawPct) && headlineLooksRemaining && rawPct >= 95 && (state.cliUsageCounts?.[prov.cliKind] || 0) < 25
                  ? Math.max(0, 100 - rawPct)
                  : rawPct;
              const models =
                state.detectedModels?.[prov.id]?.length > 0
                  ? state.detectedModels[prov.id]
                  : info?.models?.length > 0
                    ? info.models
                    : prov.models || [];
              const selectedM = state.selectedModels?.[prov.id] || models[0] || prov.defaultModel || '';
              const statusBanner = rowStatus[prov.cliKind];
              const busy = busyRow[prov.cliKind];

              return (
                <div
                  key={prov.id}
                  className={`ph-row ${isExpanded ? 'is-expanded' : ''} ${isActive ? 'is-active' : ''}`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <div
                    className="ph-row-main"
                    onClick={() => setExpandedCli(isExpanded ? null : prov.id)}
                  >
                    <QuotaRing percent={pct} connected={isConnected} loading={isLoading} />

                    <div className="ph-row-info">
                      <div className="ph-row-title-line">
                        <span className="ph-row-name">{prov.name}</span>
                        <span className="ph-row-plan">{prov.planLabel}</span>
                        {isActive && <span className="ph-active-tag">{t(lang, 'phActive')}</span>}
                      </div>

                      <div className="ph-row-headline">
                        {isLoading
                          ? t(lang, 'phChecking')
                          : !isInstalled
                            ? t(lang, 'phNotInstalled')
                            : !isConnected
                              ? t(lang, 'phNotLoggedIn')
                              : info?.headline || t(lang, 'phActive')}
                      </div>
                      {!isLoading && (
                        <div className="ph-row-detail">
                          {!isInstalled
                            ? t(lang, 'phInstallHint')
                            : !isConnected
                              ? t(lang, 'phClickConnectHint')
                              : `${t(lang, 'phLocalUsageLabel')}: ${state.cliUsageCounts?.[prov.cliKind] || 0}${typeof pct === 'number' && !Number.isNaN(pct) ? ` · ${pct}%` : ` · ${t(lang, 'phUsageUnavailable')}`}`}
                        </div>
                      )}

                      {typeof pct === 'number' && !Number.isNaN(pct) && (
                        <div className="ph-bar-track">
                          <div
                            className={`ph-bar-fill ${pct >= 85 ? 'warn-high' : pct >= 65 ? 'warn-mid' : ''}`}
                            style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="ph-row-actions" onClick={(e) => e.stopPropagation()}>
                      {!isInstalled && !isLoading ? (
                        <a
                          href={prov.docsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ph-pill-btn subtle"
                        >
                          <span>{t(lang, 'phDownload')}</span>
                          <ExternalLink size={12} />
                        </a>
                      ) : !isConnected ? (
                        <button
                          type="button"
                          className="ph-pill-btn primary"
                          disabled={Boolean(busy)}
                          onClick={() => handleConnectCli(prov.cliKind)}
                        >
                          {busy === 'login' ? t(lang, 'phConnecting') : t(lang, 'phConnect')}
                        </button>
                      ) : isActive ? (
                        <button
                          type="button"
                          className="ph-pill-btn subtle"
                          disabled={Boolean(busy)}
                          onClick={() => fetchOneUsage(prov.cliKind, false)}
                        >
                          <RefreshCw size={12} className={isLoading ? 'spin-icon' : ''} />
                          <span>{t(lang, 'phUsageBtn')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ph-pill-btn primary"
                          disabled={Boolean(busy)}
                          onClick={() => handleTestCli(prov.cliKind)}
                        >
                          {busy === 'test' ? t(lang, 'phActivating') : t(lang, 'phUse')}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`ph-chevron-btn ${isExpanded ? 'open' : ''}`}
                        onClick={() => setExpandedCli(isExpanded ? null : prov.id)}
                        aria-label="Detail"
                      >
                        <ChevronDown size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Smooth spring-animated inline drawer */}
                  <div className={`ph-drawer ${isExpanded ? 'open' : ''}`}>
                    <div className="ph-drawer-inner">
                      {models.length > 0 && (
                        <div className="ph-drawer-field">
                          <label className="ph-field-label">{t(lang, 'phActiveModel')}</label>
                          <GlassModelSelect
                            value={selectedM}
                            options={models}
                            onChange={(m) => applyResolvedModels(prov.id, m, models)}
                          />
                        </div>
                      )}

                      <div className="ph-drawer-btns">
                        {isInstalled && (
                          <>

                            <button
                              type="button"
                              className="ph-pill-btn subtle"
                              disabled={Boolean(busy)}
                              onClick={() => handleConnectCli(prov.cliKind)}
                            >
                              {busy === 'login' ? t(lang, 'phConnecting') : t(lang, 'phRelogin')}
                            </button>
                            <button
                              type="button"
                              className="ph-pill-btn subtle"
                              disabled={isLoading}
                              onClick={() => fetchOneUsage(prov.cliKind, false)}
                            >
                              {t(lang, 'phRefreshUsage')}
                            </button>
                            <button
                              type="button"
                              className="ph-pill-btn subtle"
                              onClick={() =>
                                setManualCodeOpen((prev) => ({
                                  ...prev,
                                  [prov.cliKind]: !prev[prov.cliKind],
                                }))
                              }
                            >
                              {t(lang, 'pasteWebCodeBtn')}
                            </button>
                          </>
                        )}
                      </div>

                      {(busy === 'login' || manualCodeOpen[prov.cliKind] || (prov.cliKind === 'antigravity' && isInstalled && !isConnected)) && (
                        <div className="ph-code-paste-box anim-ai-rise">
                          <div className="ph-code-hint">{t(lang, 'phPasteCodeHint')}</div>
                          <div className="ph-code-row">
                            <input
                              type="text"
                              className="ph-code-input"
                              placeholder={t(lang, 'phPasteCodePlaceholder')}
                              value={codeDraftMap[prov.cliKind] || ''}
                              onChange={(e) =>
                                setCodeDraftMap((prev) => ({ ...prev, [prov.cliKind]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSubmitLoginCode(prov.cliKind);
                              }}
                            />
                            <button
                              type="button"
                              className="ph-pill-btn primary"
                              disabled={!codeDraftMap[prov.cliKind]?.trim() || Boolean(codeBusyMap[prov.cliKind])}
                              onClick={() => handleSubmitLoginCode(prov.cliKind)}
                            >
                              {t(lang, 'phSubmitCode')}
                            </button>
                          </div>
                        </div>
                      )}

                      {statusBanner && (
                        <div className={`ph-inline-status ${statusBanner.ok ? 'ok' : 'err'}`}>
                          {statusBanner.msg}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* SECTION 2: API KEY & CUSTOM ROUTER (9ROUTER / OLLAMA / LM STUDIO) */}
        {section === 'api' && (
          <div className="ph-api-wrap" key="api-panel">
            <div className="ph-api-pills">
              {API_PROVIDERS.map((p, idx) => {
                const selected = editingApiId === p.id;
                const isLiveActive = state.providerId === p.id;
                const hasKey = Boolean(state.apiKeys?.[p.id]?.trim());
                return (
                  <button
                    key={p.id}
                    type="button"
                    style={{ animationDelay: `${idx * 22}ms` }}
                    className={`ph-api-pill ${selected ? 'selected' : ''}`}
                    onClick={() => {
                      setEditingApiId(p.id);
                      setApiStatus(null);
                      setShowKey(false);
                    }}
                  >
                    {(hasKey || isLiveActive) && (
                      <span className={`ph-mini-dot ${isLiveActive ? 'live' : ''}`} />
                    )}
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="ph-api-editor">
              <div className="ph-api-editor-head">
                <div>
                  <div className="ph-row-name">{editingApiProvider.name}</div>
                  <div className="ph-row-detail">
                    {editingApiId === 'custom'
                      ? 'Cocok untuk 9Router (http://localhost:20128/v1), LiteLLM, atau endpoint OpenAI-compatible lain.'
                      : `Endpoint: ${editingApiProvider.baseUrl}`}
                  </div>
                </div>
                {state.providerId === editingApiId && <span className="ph-active-tag">Aktif</span>}
              </div>

              <div className="ph-field-stack">
                {showEndpointFields && (
                  <>
                    <div className="ph-drawer-field">
                      <label className="ph-field-label">Nama Model AI</label>
                      <input
                        type="text"
                        className="ph-input"
                        placeholder="Nama model (kosongkan untuk deteksi otomatis via /models)"
                        value={state.customConfig?.model || ''}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            customConfig: { ...prev.customConfig, model: e.target.value },
                            selectedModels: { ...prev.selectedModels, [editingApiId]: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="ph-drawer-field">
                      <label className="ph-field-label">Base URL</label>
                      <input
                        type="text"
                        className="ph-input"
                        placeholder={`Base URL (${editingApiProvider.baseUrl})`}
                        value={state.customConfig?.baseUrl || ''}
                        onChange={(e) =>
                          updateState((prev) => ({
                            ...prev,
                            customConfig: { ...prev.customConfig, baseUrl: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </>
                )}

                <div className="ph-drawer-field">
                  {showEndpointFields && <label className="ph-field-label">API Key</label>}
                  <div className="ph-input-wrap">
                    <input
                      type={showKey ? 'text' : 'password'}
                      className="ph-input"
                      placeholder={
                        editingApiProvider.needsKey
                          ? `Tempel API key ${editingApiProvider.name}...`
                          : 'API key (opsional untuk router / lokal)...'
                      }
                      value={editingApiKey}
                      onChange={(e) =>
                        updateState((prev) => ({
                          ...prev,
                          apiKeys: { ...prev.apiKeys, [editingApiId]: e.target.value },
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="ph-eye-btn"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label="Toggle API Key"
                    >
                      {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {editingDetectedModels.length > 0 && (
                  <div className="ph-drawer-field">
                    <label className="ph-field-label">
                      Model terdeteksi ({editingDetectedModels.length})
                    </label>
                    <select
                      className="ph-select"
                      value={editingSelectedModel}
                      onChange={(e) =>
                        applyResolvedModels(editingApiId, e.target.value, editingDetectedModels)
                      }
                    >
                      {editingDetectedModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {apiStatus && (
                <div className={`ph-inline-status ${apiStatus.ok ? 'ok' : 'err'}`}>
                  {apiStatus.msg}
                </div>
              )}

              <div className="ph-drawer-btns">
                <button
                  type="button"
                  className="ph-pill-btn subtle"
                  disabled={apiTesting}
                  onClick={handleTestApi}
                >
                  {apiTesting ? 'Mendeteksi & Menguji...' : 'Uji & Deteksi Model'}
                </button>
                <button
                  type="button"
                  className="ph-pill-btn primary"
                  disabled={apiTesting}
                  onClick={handleTestApi}
                >
                  Gunakan {editingApiProvider.name}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
