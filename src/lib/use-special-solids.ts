import { useEffect, useState } from "react";
import type { BootModel } from "./simulator-config";
import { loadSpecialSolidLayers, type SpecialSolidLayers } from "./special-solids";

export function useSpecialSolids(active: boolean, model: BootModel, canUsePrivateCatalog: boolean) {
  const [loaded, setLoaded] = useState<{ model: BootModel; canUsePrivateCatalog: boolean; layers: SpecialSolidLayers } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoaded(null); setFailed(false);
    if (active) void loadSpecialSolidLayers(model, controller.signal, canUsePrivateCatalog).then(layers => {
      if (!controller.signal.aborted) setLoaded({ model, canUsePrivateCatalog, layers });
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [active, model, canUsePrivateCatalog]);
  const ready = active && loaded?.model === model && loaded.canUsePrivateCatalog === canUsePrivateCatalog;
  return { ready, failed, loading: active && !ready && !failed, layers: ready ? loaded.layers : {} };
}
