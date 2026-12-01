import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ADMIN_SESSION_EVENT, readAdminToken } from "./admin-session";
import { isCustomerColorAvailable, modelOf, sanitizeCustomerPartNames, type BootModel, type PartColorNames, type PartId } from "./simulator-config";
import { createWhiteSpecialDraft, selectSpecial, specialOverrides, specialSolidOverrides, meshSelection, laceSelection, beadSelection, selectMesh, selectMeshPattern, selectLaces, selectBeads, type MeshPatternName, type SpecialAssets, type SpecialDraft } from "./simulator-special";
import { MESH_COLORS, LACE_COLORS, type MeshColor, type LaceColor } from "./mesh-laces";
import type { BeadSelection } from "./bead-material";
import { useMeshLaces } from "./use-mesh-laces";
import { useSpecialSolids } from "./use-special-solids";
import { isSpecialSolid, isSpecialSolidAvailable } from "./special-solids";
import { isSpecialPattern } from "./special-patterns";
import { useSpecialPatterns } from "./use-special-patterns";
import { isPublicSpecialPattern, type SimulatorAudience } from "./simulator-catalog";
import { FLOWER_A } from "./simulator-special";
import { expandPatternAssets, type PatternAssetWire } from "./pattern-asset-wire";
import { completeDesign } from "./design-order";

export type SimulatorEntry = "basic" | "customer" | "admin";
type ValidatedAccess = { entry: SimulatorEntry; credential?: string; allowed: boolean };

declare const specialDraftSnapshotBrand: unique symbol;
/** In-memory undo handle. Its private draft is never persisted or exposed to callers. */
export type SpecialDraftSnapshot = Readonly<{ [specialDraftSnapshotBrand]: true }>;
type SavedSpecialDraft = {
  generation: number;
  epoch: number;
  model: BootModel;
  audience: SimulatorAudience;
  draft: SpecialDraft;
};

function copySpecialDraft(draft: SpecialDraft): SpecialDraft {
  return {
    ...draft,
    names: { ...draft.names },
    flowers: { ...draft.flowers },
    ...(draft.solids ? { solids: { ...draft.solids } } : {}),
    ...(draft.patterns ? { patterns: { ...draft.patterns } } : {}),
  };
}

export function useSpecialSimulator(
  model: BootModel, persistedNames: PartColorNames, entry: SimulatorEntry = "basic", shareToken?: string,
) {
  // A customer preview always uses customer credentials, including for a signed-in owner.
  const credential = entry === "admin" ? readAdminToken() : shareToken;
  const [access, setAccess] = useState<ValidatedAccess | null>(null);
  const matchesEntry = access !== null && access.entry === entry && access.credential === credential;
  const available = entry !== "basic" && matchesEntry && access.allowed;
  const accessChecked = entry === "basic" || matchesEntry;
  const audience: SimulatorAudience = available && entry === "admin" ? "admin" : "public";
  // Project the shared ordinary draft for this audience without rewriting the
  // owner's saved colors when opening a customer view on the same device.
  const baseNames = useMemo(
    () => audience === "admin" ? persistedNames : sanitizeCustomerPartNames(persistedNames),
    [audience, persistedNames],
  );
  const audienceRef = useRef<SimulatorAudience>("public");
  const granted = useRef(false);
  const [active, setActive] = useState(false);
  const enabled = available && active;
  const [busy, setBusy] = useState(false);
  const [assets, setAssets] = useState<(SpecialAssets & { model: BootModel }) | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<BootModel, SpecialDraft>>>({});
  const generation = useRef(0);
  const namesRef = useRef(baseNames);
  namesRef.current = baseNames;
  const snapshots = useRef(new WeakMap<SpecialDraftSnapshot, SavedSpecialDraft>());
  const recommendationEpoch = useRef(0);
  const recommendationContext = useRef({ model, enabled, audience, entry, credential });
  const previousContext = recommendationContext.current;
  if (previousContext.model !== model || previousContext.enabled !== enabled
    || previousContext.audience !== audience || previousContext.entry !== entry || previousContext.credential !== credential) {
    recommendationEpoch.current++;
    recommendationContext.current = { model, enabled, audience, entry, credential };
  }

  const clear = useCallback(() => {
    generation.current++;
    snapshots.current = new WeakMap();
    granted.current = false;
    setAccess(null); setActive(false); setAssets(null); setDrafts({}); setBusy(false);
    audienceRef.current = "public";
  }, []);

  const request = useCallback(async (action: "ping" | "assets", assetModel?: BootModel, signal?: AbortSignal) => {
    const admin = entry === "admin";
    if (entry === "basic" || (admin && (!credential || credential !== readAdminToken()))) throw new Error("AUTH");
    const expected = admin ? "admin" : "public";
    const res = await fetch("/api/simulator-special", {
      method: "POST", cache: "no-store", signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action, audience: expected,
        ...(admin ? { token: credential } : { shareToken: credential }),
        ...(action === "assets" ? { model: assetModel, compact: true } : {}),
      }),
    });
    if (!res.ok) throw new Error(res.status === 401 ? "AUTH" : "SPECIAL_UNAVAILABLE");
    const data = await res.json();
    if (data.audience !== expected || (admin && credential !== readAdminToken())) throw new Error("AUTH");
    return action === "assets" ? { ...data, patterns: expandPatternAssets(data as PatternAssetWire) } : data;
  }, [entry, credential]);

  const validate = useCallback(async () => {
    if (entry === "basic") return false;
    const current = generation.current;
    try {
      await request("ping");
      if (current !== generation.current) return false;
      if (!granted.current) {
        granted.current = true;
        audienceRef.current = entry === "admin" ? "admin" : "public";
        setAccess({ entry, credential, allowed: true });
        setActive(true);
      }
      return true;
    } catch {
      if (current === generation.current) {
        clear();
        setAccess({ entry, credential, allowed: false });
      }
      return false;
    }
  }, [entry, credential, request, clear]);

  useEffect(() => {
    clear();
    if (entry === "basic") return;
    void validate();
    if (entry === "customer") return () => { generation.current++; };
    const focus = () => { void validate(); };
    const visible = () => { if (!document.hidden) void validate(); };
    const timer = window.setInterval(() => { if (!document.hidden) void validate(); }, 30000);
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(ADMIN_SESSION_EVENT) : null;
    const sessionChanged = () => { clear(); void validate(); };
    if (channel) channel.onmessage = sessionChanged;
    window.addEventListener(ADMIN_SESSION_EVENT, sessionChanged);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visible);
    return () => {
      generation.current++;
      clearInterval(timer); channel?.close();
      window.removeEventListener(ADMIN_SESSION_EVENT, sessionChanged);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [entry, validate, clear]);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const current = generation.current;
    setBusy(true); setAssets(null);
    request("assets", model, controller.signal).then((data: SpecialAssets) => {
      if (controller.signal.aborted || current !== generation.current) return;
      setDrafts(prev => ({ ...prev, [model]: prev[model] ?? { names: { ...namesRef.current }, flowers: {} } }));
      setAssets({ ...data, model });
    }).catch((error: Error) => {
      if (controller.signal.aborted || current !== generation.current) return;
      clear();
      setAccess({ entry, credential, allowed: false });
      toast.error(error.message === "AUTH" ? (entry === "admin" ? "관리자 로그인이 필요합니다." : "공유 링크를 확인해주세요.") : "스페셜 소재를 불러오지 못했습니다. 다시 눌러주세요.");
    }).finally(() => { if (!controller.signal.aborted && current === generation.current) setBusy(false); });
    return () => controller.abort();
  }, [enabled, model, entry, credential, request, clear]);

  const currentAssets = enabled && assets?.model === model ? assets : null;
  const draft = enabled ? drafts[model] : undefined;
  const mesh = meshSelection(draft), laces = laceSelection(draft);
  const beads = beadSelection(draft);
  const meshPattern = draft?.meshPattern;
  const meshPatternAsset = meshPattern ? currentAssets?.patterns?.[meshPattern] : undefined;
  const split = useMeshLaces(Boolean(enabled && currentAssets && draft), model, mesh, laces, beads,
    meshPattern && meshPatternAsset ? { name: meshPattern, asset: meshPatternAsset } : undefined);
  const meshPatternReady = !meshPattern || Boolean(meshPatternAsset && split.patternReady);
  const meshPatternFailed = Boolean(meshPattern && currentAssets && (!meshPatternAsset || split.patternFailed));
  const solids = useSpecialSolids(Boolean(enabled && currentAssets && draft), model, audience === "admin");
  const patterns = useSpecialPatterns(Boolean(enabled && currentAssets && draft), model, draft?.patterns ?? {}, currentAssets?.patterns);
  const needsSolids = Object.keys(draft?.solids ?? {}).length > 0;
  const needsPatterns = Object.keys(draft?.patterns ?? {}).length > 0;
  const actionGeneration = generation.current;
  const actionEpoch = recommendationEpoch.current;
  const isCurrent = () => generation.current === actionGeneration
    && recommendationEpoch.current === actionEpoch
    && audienceRef.current === audience && enabled;
  const canReplaceDraft = () => isCurrent() && audience === "admin"
    && Boolean(currentAssets && draft && split.ready);
  const updateDraft = (update: (current: SpecialDraft) => SpecialDraft) => {
    if (!isCurrent()) return;
    setDrafts(prev => {
      const current = prev[model];
      return current && isCurrent() ? { ...prev, [model]: update(current) } : prev;
    });
  };
  const replaceDraft = (next: SpecialDraft) => {
    if (!canReplaceDraft()) return false;
    setDrafts(prev => canReplaceDraft() ? { ...prev, [model]: copySpecialDraft(next) } : prev);
    return true;
  };
  return {
    available, enabled, accessChecked, isAdmin: audience === "admin", canUsePrivateCatalog: audience === "admin", assetsReady: Boolean(currentAssets), busy: busy || split.loading || Boolean(meshPattern && split.patternLoading) || solids.loading || patterns.loading,
    validate: async () => isCurrent() && await validate() && isCurrent(),
    mesh, meshPattern, laces, beads, meshReady: split.ready, meshFailed: split.failed,
    meshPatternReady, meshPatternFailed,
    solidsReady: solids.ready, solidsFailed: solids.failed,
    patternsReady: patterns.ready, patternsFailed: patterns.failed,
    previewReady: split.ready && meshPatternReady && (!needsSolids || solids.ready) && (!needsPatterns || patterns.ready),
    toggle: () => {
      if (available && audience === "admin") {
        // Invalidate pending async recommendation callbacks immediately, before
        // React commits the mode change.
        recommendationEpoch.current++;
        setActive(value => !value);
      }
    },
    snapshotDraft: (): SpecialDraftSnapshot | null => {
      if (!canReplaceDraft() || !draft) return null;
      const handle = Object.freeze({}) as SpecialDraftSnapshot;
      snapshots.current.set(handle, {
        generation: actionGeneration, epoch: actionEpoch, model, audience,
        draft: copySpecialDraft(draft),
      });
      return handle;
    },
    applyRecommendation: (input: PartColorNames, meshColor: MeshColor, laceColor: LaceColor): boolean => {
      const names = completeDesign(input);
      if (!canReplaceDraft() || !names || modelOf(names) !== model
        || !MESH_COLORS.includes(meshColor) || !LACE_COLORS.includes(laceColor)) return false;
      // Mesh, laces and visible L/beads are distinct from names.l (the hidden
      // linked layer). Existing helpers preserve that backing-layer contract.
      const next = selectLaces(selectMesh({ ...createWhiteSpecialDraft(model), names }, meshColor), laceColor);
      if (!completeDesign(next.names)) return false;
      return replaceDraft(next);
    },
    restoreDraft: (snapshot: SpecialDraftSnapshot): boolean => {
      const saved = snapshots.current.get(snapshot);
      if (!saved || saved.generation !== actionGeneration || saved.epoch !== actionEpoch
        || saved.model !== model || saved.audience !== audience) return false;
      return replaceDraft(saved.draft);
    },
    // Replace the draft even during loading. The asset response keeps an existing
    // draft, so a delayed response cannot restore the choices just cleared.
    reset: () => { if (isCurrent()) setDrafts(prev => isCurrent() ? { ...prev, [model]: createWhiteSpecialDraft(model) } : prev); },
    names: draft?.names ?? baseNames,
    swatch: currentAssets?.swatch,
    flowers: draft?.flowers ?? {},
    solids: draft?.solids ?? {},
    patterns: draft?.patterns ?? {},
    patternAssets: currentAssets?.patterns ?? {},
    layers: currentAssets?.layers ?? {},
    overrides: { ...specialOverrides(draft, currentAssets), ...specialSolidOverrides(draft, solids.layers), ...patterns.layers, ...(split.layer ? { a: split.layer } : {}) },
    selectMesh: (color: MeshColor) => {
      if (!currentAssets || !split.ready) return;
      updateDraft(current => selectMesh(current, color));
    },
    selectMeshPattern: (name: MeshPatternName) => {
      if (!canReplaceDraft() || name !== "BLUE LEOPARD" || !currentAssets?.patterns?.[name]) return;
      updateDraft(current => selectMeshPattern(current, name));
    },
    selectLaces: (color: LaceColor) => {
      if (!currentAssets || !split.ready) return;
      updateDraft(current => selectLaces(current, color));
    },
    selectBeads: (color: BeadSelection) => {
      if (!currentAssets || !split.ready || model !== "high") return;
      updateDraft(current => selectBeads(current, color));
    },
    select: (part: PartId, name: string) => {
      if (audience === "public" && (
        !isCustomerColorAvailable(name) || name === FLOWER_A || (isSpecialPattern(name) && !isPublicSpecialPattern(name))
      )) return;
      if (isSpecialSolid(name) && !isSpecialSolidAvailable(name, audience === "admin")) return;
      if (!currentAssets || busy || (isSpecialSolid(name) && !solids.ready) || (isSpecialPattern(name) && !currentAssets.patterns?.[name])) return;
      updateDraft(current => selectSpecial(current, part, name));
    },
  };
}
