// Observe permission changes and travel only on the local device. The caller
// stores the choice of mode, but coordinates are transient.
export function observePosition({
  geo,
  permissions,
  win,
  doc,
  settings,
  emit,
  started,
}) {
  let active = true,
    watch = null,
    generation = 0,
    access,
    asked = false,
    fix = null;
  const automatic = () => settings().auto !== false;
  function stop() {
    generation++;
    if (watch != null) geo?.clearWatch(watch);
    watch = null;
  }
  function send(v, status) {
    if (!active) return;
    fix = v;
    emit(v, status);
  }
  function begin() {
    if (!active) return;
    stop();
    if (!automatic()) return send(null, "idle");
    started();
    asked = true;
    if (!geo) return send(null, "missing");
    const seq = generation;
    send(fix, "pending");
    try {
      watch = geo.watchPosition(
        ({ coords }) => {
          if (seq !== generation || !active || !automatic()) return;
          const { latitude, longitude, accuracy } = coords;
          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180
          )
            return send(null, "missing");
          send(
            ["موقعي", +latitude.toFixed(3), +longitude.toFixed(3)],
            accuracy > 10000 ? "coarse" : "live",
          );
        },
        (err) => {
          if (seq !== generation || !active) return;
          if (err.code === 1) stop();
          send(null, err.code === 1 ? "denied" : "missing");
        },
        { enableHighAccuracy: true, maximumAge: 60000, timeout: 15000 },
      );
    } catch {
      send(null, "missing");
    }
  }
  function sync() {
    if (!active) return;
    if (!automatic()) {
      stop();
      send(null, "idle");
      return;
    }
    if (access?.state === "denied") {
      stop();
      send(null, "denied");
      return;
    }
    if (doc.hidden) return;
    if (access?.state === "granted" || settings().auto === true || asked)
      begin();
  }
  function storage(e) {
    if (!e.key || e.key === "noor-prayer") sync();
  }
  try {
    permissions
      ?.query({ name: "geolocation" })
      .then((result) => {
        if (!active) return;
        access = result;
        access.addEventListener?.("change", sync);
        if (watch === null) sync();
      })
      .catch(() => {});
  } catch {}
  win.addEventListener("noor-locate", begin);
  win.addEventListener("storage", storage);
  win.addEventListener("pageshow", sync);
  doc.addEventListener("visibilitychange", sync);
  if (settings().auto === true) begin();
  return () => {
    active = false;
    stop();
    fix = null;
    access?.removeEventListener?.("change", sync);
    win.removeEventListener("noor-locate", begin);
    win.removeEventListener("storage", storage);
    win.removeEventListener("pageshow", sync);
    doc.removeEventListener("visibilitychange", sync);
  };
}
