import { useI18n } from "../i18n/provider";
import { inlineDirection } from "../ui/direction";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Dialog } from "../ui/primitives/dialog";
import { Icon } from "../ui/icon";
import { MediaGlyph } from "./glyph";
import { formatDuration } from "./video-model";
import "./viewer.css";

export type ViewerItem =
  | {
      kind: "image";
      src: string;
      alt: string;
      thumb?: string | undefined;
      /** Authored text and credit, shown exactly as on the page. */
      caption?: string | undefined;
    }
  | {
      kind: "video";
      src: string;
      alt: string;
      durationMs?: number | undefined;
      poster?: string | undefined;
      /** Re-grants an expired private URL; playback resumes at currentTime. */
      renew?: (() => Promise<string>) | undefined;
    };

export type MediaViewerProps = {
  items: readonly ViewerItem[];
  open: boolean;
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  /** Opened by activating the video itself (a user gesture): play it. */
  autoplay?: boolean;
  /** Dialog name, e.g. "{listing title} media". */
  label?: string;
  /** A dialog of its own with a title and the position, without zoom buttons
   * or thumbnails (AccountDetail board). Clicking the picture still zooms. */
  framed?: boolean;
  /** Control that opened the viewer; focus returns there on close. */
  returnFocus?: HTMLElement | null | undefined;
};

type Zoom = { index: number; scale: number; x: number; y: number };
const MIN = 1,
  MAX = 4,
  STEP = 0.5;
const clampScale = (scale: number) => Math.min(MAX, Math.max(MIN, scale));

/** Viewer open state plus the opener for focus return. */
export function useMediaViewer() {
  const [state, setState] = useState({
    open: false,
    index: 0,
    autoplay: false,
  });
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const open = useCallback(
    (
      index: number,
      options: { autoplay?: boolean; opener?: HTMLElement | null } = {},
    ) => {
      const from =
        options.opener ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      // Safari does not focus buttons on pointer click; make the return target explicit.
      from?.focus({ preventScroll: true });
      setOpener(from);
      setState({ open: true, index, autoplay: !!options.autoplay });
    },
    [],
  );
  const onIndexChange = useCallback((index: number) => {
    setState((previous) => ({ ...previous, index, autoplay: false }));
  }, []);
  const onClose = useCallback(() => {
    setState((previous) => ({ ...previous, open: false, autoplay: false }));
  }, []);
  return {
    open,
    isOpen: state.open,
    index: state.index,
    props: {
      open: state.open,
      index: state.index,
      autoplay: state.autoplay,
      onIndexChange,
      onClose,
      returnFocus: opener,
    },
  };
}

/** Full-screen lightbox for pictures and one video (UX §5.3). */
export function MediaViewer({
  items,
  open,
  index,
  onIndexChange,
  onClose,
  autoplay = false,
  label,
  framed = false,
  returnFocus,
}: MediaViewerProps) {
  const { t, locale, formatNumber } = useI18n("media");
  const dialogRef = useRef<HTMLDialogElement>(null),
    stageRef = useRef<HTMLDivElement>(null),
    imageRef = useRef<HTMLImageElement>(null),
    videoRef = useRef<HTMLVideoElement>(null),
    stripRef = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const autoplayFor = useRef(-1);
  const opened = useRef(false);
  const count = items.length;
  const current = Math.max(0, Math.min(index, count - 1));
  const item = items.at(current);
  const [zoomState, setZoom] = useState<Zoom>({
    index: current,
    scale: 1,
    x: 0,
    y: 0,
  });
  // Zoom resets whenever the item changes.
  const zoom =
    zoomState.index === current
      ? zoomState
      : { index: current, scale: 1, x: 0, y: 0 };
  const [interacting, setInteracting] = useState(false);
  const [failedImage, setFailedImage] = useState("");
  /** Strip thumbnails whose picture failed: they show the neutral glyph. */
  const [failedThumbs, setFailedThumbs] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [videoFailed, setVideoFailed] = useState("");
  const [override, setOverride] = useState<{
    index: number;
    src: string;
    time: number;
    playing: boolean;
  }>();
  const lastTime = useRef(0);
  const renewals = useRef(0);
  const retryRef = useRef<HTMLButtonElement>(null);
  const retrying = useRef(false);
  const gesture = useRef({
    pointers: new Map<number, { x: number; y: number }>(),
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
    pinch: 0,
    pinchScale: 1,
    pinched: false,
    lastTap: 0,
    lastTapX: 0,
    lastTapY: 0,
    type: "mouse",
    // Pointer capture retargets the click to the stage, so the press origin
    // decides between zooming the picture and closing from the backdrop.
    onImage: false,
  });

  /*
   * Native modal (the shared Dialog opens and closes it): top layer, inert
   * background, Esc, focus trap. This records the opener and the autoplay
   * request before the dialog opens.
   */
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      restore.current =
        returnFocus ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      autoplayFor.current = autoplay ? current : -1;
      opened.current = true;
    } else if (!open && dialog.open) {
      videoRef.current?.pause();
    }
    // `current`/`autoplay` are read only at the moment of opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally keyed on open only
  }, [open, returnFocus]);

  /* Lock page scroll while open. */
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  /*
   * A failed video replaces the focused player (or the Try again button) with
   * new content. Keep focus inside the viewer: on the new Try again button
   * when focus was lost or a retry failed again.
   */
  useEffect(() => {
    if (!open || !videoFailed) return;
    const active = document.activeElement;
    if (
      retrying.current ||
      !active ||
      active === document.body ||
      !dialogRef.current?.contains(active)
    )
      retryRef.current?.focus({ preventScroll: true });
    retrying.current = false;
  }, [open, videoFailed]);

  /* Focus: stage/video on open; keep focus usable while navigating. */
  const kind = item?.kind;
  useEffect(() => {
    if (!open || !kind) return;
    const target = kind === "video" ? videoRef.current : stageRef.current;
    const active = document.activeElement;
    if (
      opened.current ||
      !active ||
      active === document.body ||
      !dialogRef.current?.contains(active) ||
      (active instanceof HTMLButtonElement && active.disabled)
    )
      target?.focus({ preventScroll: true });
    opened.current = false;
    if (kind === "video" && autoplayFor.current === current) {
      autoplayFor.current = -1;
      void videoRef.current?.play().catch(() => undefined);
    }
    const thumb = stripRef.current?.querySelector<HTMLElement>(
      '[aria-current="true"]',
    );
    if (thumb && typeof thumb.scrollIntoView === "function")
      thumb.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [open, current, kind]);

  /* Ctrl/⌘ + wheel and trackpad pinch zoom (plain wheel never zooms). */
  const measure = useCallback(() => {
    const stage = stageRef.current,
      image = imageRef.current;
    return {
      stageWidth: stage?.clientWidth ?? 0,
      stageHeight: stage?.clientHeight ?? 0,
      width: image?.offsetWidth ?? 0,
      height: image?.offsetHeight ?? 0,
      rect: stage?.getBoundingClientRect(),
    };
  }, []);
  const zoomTo = useCallback(
    (scale: number, client?: { x: number; y: number }) => {
      const box = measure();
      setZoom((previous) => {
        const base =
          previous.index === current
            ? previous
            : { index: current, scale: 1, x: 0, y: 0 };
        const next = clampScale(scale);
        if (next === 1) return { index: current, scale: 1, x: 0, y: 0 };
        let x = (base.x * next) / base.scale,
          y = (base.y * next) / base.scale;
        if (client && box.rect) {
          // Keep the point under the pointer fixed while zooming.
          const px = client.x - (box.rect.left + box.rect.width / 2);
          const py = client.y - (box.rect.top + box.rect.height / 2);
          x = px - (next * (px - base.x)) / base.scale;
          y = py - (next * (py - base.y)) / base.scale;
        }
        const maxX = Math.max(0, (box.width * next - box.stageWidth) / 2);
        const maxY = Math.max(0, (box.height * next - box.stageHeight) / 2);
        return {
          index: current,
          scale: next,
          x: Math.max(-maxX, Math.min(maxX, x)),
          y: Math.max(-maxY, Math.min(maxY, y)),
        };
      });
    },
    [current, measure],
  );
  const panTo = useCallback(
    (x: number, y: number) => {
      const box = measure();
      setZoom((previous) => {
        if (previous.index !== current || previous.scale === 1) return previous;
        const maxX = Math.max(
          0,
          (box.width * previous.scale - box.stageWidth) / 2,
        );
        const maxY = Math.max(
          0,
          (box.height * previous.scale - box.stageHeight) / 2,
        );
        return {
          ...previous,
          x: Math.max(-maxX, Math.min(maxX, x)),
          y: Math.max(-maxY, Math.min(maxY, y)),
        };
      });
    },
    [current, measure],
  );
  const image = item?.kind === "image";
  const scale = zoom.scale;
  const imageSrc = image ? item.src : "";
  /*
   * Zoom and pan through CSSOM: the content security policy forbids inline
   * style attributes in rendered markup (audit invariant 14).
   */
  useLayoutEffect(() => {
    const element = imageRef.current;
    if (!element) return;
    element.style.transform = `translate(${String(zoom.x)}px, ${String(zoom.y)}px) scale(${String(scale)})`;
  }, [open, current, imageSrc, failedImage, zoom.x, zoom.y, scale]);
  useEffect(() => {
    const stage = stageRef.current;
    if (!open || !stage || !image) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomTo(scale * Math.exp(-event.deltaY * 0.01), {
        x: event.clientX,
        y: event.clientY,
      });
    };
    // Safari trackpad pinch arrives as non-standard gesture events.
    let gestureBase = scale;
    const gestureStart = (event: Event) => {
      event.preventDefault();
      gestureBase = scale;
    };
    const gestureChange = (event: Event) => {
      event.preventDefault();
      if ("scale" in event && typeof event.scale === "number")
        zoomTo(gestureBase * event.scale);
    };
    stage.addEventListener("wheel", wheel, { passive: false });
    stage.addEventListener("gesturestart", gestureStart);
    stage.addEventListener("gesturechange", gestureChange);
    return () => {
      stage.removeEventListener("wheel", wheel);
      stage.removeEventListener("gesturestart", gestureStart);
      stage.removeEventListener("gesturechange", gestureChange);
    };
  }, [open, image, scale, zoomTo]);

  function go(next: number) {
    const target = Math.max(0, Math.min(count - 1, next));
    if (target === current) return;
    videoRef.current?.pause();
    renewals.current = 0;
    onIndexChange(target);
  }

  /* Pointer: click/double-tap zoom, drag pan, pinch, swipe at 1×. */
  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!image) return;
    const state = gesture.current;
    state.type = event.pointerType;
    state.onImage = event.target === imageRef.current;
    state.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture unavailable. */
    }
    if (state.pointers.size === 2) {
      const [a, b] = [...state.pointers.values()];
      if (a && b) {
        state.pinch = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        state.pinchScale = scale;
        state.pinched = true;
        state.moved = true;
      }
      return;
    }
    state.startX = event.clientX;
    state.startY = event.clientY;
    state.originX = zoom.x;
    state.originY = zoom.y;
    state.moved = false;
    state.pinched = false;
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = gesture.current;
    if (!state.pointers.has(event.pointerId)) return;
    state.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (state.pointers.size >= 2) {
      const [a, b] = [...state.pointers.values()];
      if (!a || !b) return;
      setInteracting(true);
      zoomTo(
        (state.pinchScale * Math.hypot(a.x - b.x, a.y - b.y)) / state.pinch,
        { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      );
      return;
    }
    const dx = event.clientX - state.startX,
      dy = event.clientY - state.startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) state.moved = true;
    if (scale > 1 && state.moved) {
      setInteracting(true);
      panTo(state.originX + dx, state.originY + dy);
    }
  }
  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const state = gesture.current;
    if (!state.pointers.delete(event.pointerId)) return;
    if (state.pointers.size > 0) return;
    setInteracting(false);
    if (event.pointerType !== "touch" || state.pinched) return;
    const dx = event.clientX - state.startX,
      dy = event.clientY - state.startY;
    if (scale === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      go(current + (dx < 0 ? 1 : -1) * inlineDirection(event.currentTarget));
      return;
    }
    if (state.moved) return;
    const now = Date.now();
    if (
      now - state.lastTap < 300 &&
      Math.hypot(
        event.clientX - state.lastTapX,
        event.clientY - state.lastTapY,
      ) < 30
    ) {
      state.lastTap = 0;
      zoomTo(scale > 1 ? 1 : 2.5, { x: event.clientX, y: event.clientY });
      return;
    }
    state.lastTap = now;
    state.lastTapX = event.clientX;
    state.lastTapY = event.clientY;
  }
  function stageClick(event: MouseEvent<HTMLDivElement>) {
    const state = gesture.current;
    if (state.moved) {
      state.moved = false;
      return;
    }
    const onImage = event.target === imageRef.current || state.onImage;
    state.onImage = false;
    if (onImage) {
      // Desktop: click toggles Fit ↔ 2× at the pointer. Touch uses double-tap.
      if (state.type !== "touch")
        zoomTo(scale > 1 ? 1 : 2, { x: event.clientX, y: event.clientY });
      return;
    }
    // Backdrop area around the media closes the viewer.
    if (
      !framed &&
      (event.target === event.currentTarget ||
        (event.target instanceof HTMLElement &&
          event.target.classList.contains("media-viewer-item")))
    )
      onClose();
  }

  function keyDown(event: KeyboardEvent<HTMLDialogElement>) {
    const inVideo =
      event.target instanceof HTMLVideoElement ||
      (event.target instanceof Element && !!event.target.closest("video"));
    const key = event.key;
    let handled = true;
    if (key === "ArrowLeft" && !inVideo)
      go(current - inlineDirection(event.currentTarget));
    else if (key === "ArrowRight" && !inVideo)
      go(current + inlineDirection(event.currentTarget));
    else if (key === "Home" && !inVideo) go(0);
    else if (key === "End" && !inVideo) go(count - 1);
    else if ((key === "+" || key === "=") && image) zoomTo(scale + STEP);
    else if (key === "-" && image) zoomTo(scale - STEP);
    else if (key === "0" && image) zoomTo(1);
    else handled = false;
    if (handled) event.preventDefault();
  }

  function videoError() {
    if (!item || item.kind !== "video") return;
    const element = videoRef.current;
    const playing = !!element && !element.paused;
    if (item.renew && renewals.current < 2) {
      // An expired private grant: re-grant and resume where playback was.
      renewals.current++;
      item
        .renew()
        .then((src) => {
          setOverride({
            index: current,
            src,
            time: lastTime.current,
            playing,
          });
        })
        .catch(() => {
          setVideoFailed(item.src);
        });
      return;
    }
    setVideoFailed(item.src);
  }
  function retryVideo() {
    if (!item || item.kind !== "video") return;
    renewals.current = 0;
    // The button is replaced by the player: keep focus on the stage meanwhile.
    retrying.current = true;
    stageRef.current?.focus({ preventScroll: true });
    setVideoFailed("");
    if (item.renew)
      void item
        .renew()
        .then((src) => {
          setOverride({
            index: current,
            src,
            time: lastTime.current,
            playing: true,
          });
        })
        .catch(() => {
          setVideoFailed(item.src);
        });
    else
      setOverride({
        index: current,
        src: item.src,
        time: lastTime.current,
        playing: true,
      });
  }

  const position = t("media:viewer.position", {
    defaultValue: "{{current}} of {{total}}",
    current: formatNumber(current + 1),
    total: formatNumber(count),
  });
  const live = item
    ? item.kind === "video"
      ? t("media:viewer.videoPosition", {
          defaultValue: "Video, {{position}}",
          position,
        })
      : t("media:viewer.picturePosition", {
          defaultValue: "Picture {{position}}",
          position,
        })
    : "";
  const videoSrc =
    item?.kind === "video"
      ? override?.index === current
        ? override.src
        : item.src
      : "";

  const name =
    label ?? t("media:viewer.mediaViewer", { defaultValue: "Media viewer" });
  const step = (direction: "previous" | "next") => {
    const back = direction === "previous";
    return (
      <button
        type="button"
        className={
          framed
            ? "button secondary media-viewer-step"
            : "media-viewer-button media-viewer-nav"
        }
        data-direction={direction}
        aria-label={
          back
            ? t("viewer.previous", { defaultValue: "Previous" })
            : t("viewer.next", { defaultValue: "Next" })
        }
        disabled={back ? current === 0 : current >= count - 1}
        onClick={() => {
          go(current + (back ? -1 : 1));
        }}
      >
        {framed ? (
          <Icon name={back ? "arrow-left" : "arrow-right"} directional />
        ) : (
          <span aria-hidden="true">{back ? "‹" : "›"}</span>
        )}
      </button>
    );
  };

  return (
    <Dialog
      ref={dialogRef}
      open={open}
      className={framed ? "media-viewer-framed" : "media-viewer"}
      title={framed ? name : undefined}
      closeLabel={t("viewer.close", { defaultValue: "Close" })}
      aria-label={framed ? undefined : name}
      onClose={() => {
        videoRef.current?.pause();
        onClose();
        const target = restore.current;
        restore.current = null;
        if (target?.isConnected) target.focus({ preventScroll: true });
      }}
      onKeyDown={keyDown}
      onClick={(event) => {
        if (!framed && event.target === event.currentTarget) onClose();
      }}
    >
      {open && item && (
        <>
          {!framed && (
            <div className="media-viewer-top">
              {count > 1 && (
                <span className="media-viewer-counter" aria-hidden="true">
                  {formatNumber(current + 1)} / {formatNumber(count)}
                </span>
              )}
              {item.kind === "image" && (
                <div
                  className="media-viewer-zoom"
                  role="group"
                  aria-label={t("viewer.zoom", { defaultValue: "Zoom" })}
                >
                  <button
                    type="button"
                    className="media-viewer-button"
                    aria-label={t("viewer.zoomOut", {
                      defaultValue: "Zoom out",
                    })}
                    disabled={scale <= MIN}
                    onClick={() => {
                      zoomTo(scale - STEP);
                    }}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className="media-viewer-button media-viewer-fit"
                    aria-label={t("viewer.fitToScreen", {
                      defaultValue: "Fit to screen",
                    })}
                    disabled={scale === 1}
                    onClick={() => {
                      zoomTo(1);
                    }}
                  >
                    {t("viewer.fit", { defaultValue: "Fit" })}
                  </button>
                  <button
                    type="button"
                    className="media-viewer-button"
                    aria-label={t("viewer.zoomIn", { defaultValue: "Zoom in" })}
                    disabled={scale >= MAX}
                    onClick={() => {
                      zoomTo(scale + STEP);
                    }}
                  >
                    +
                  </button>
                </div>
              )}
              <button
                type="button"
                className="media-viewer-button media-viewer-close"
                aria-label={t("viewer.closeViewer", {
                  defaultValue: "Close viewer",
                })}
                onClick={onClose}
              >
                <span className="media-viewer-close-text">
                  {t("viewer.close", { defaultValue: "Close" })}
                </span>{" "}
                <span aria-hidden="true">×</span>
              </button>
            </div>
          )}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Pointer zoom, pan and backdrop close; the keyboard uses +/-/0, arrows and the buttons. */}
          <div
            ref={stageRef}
            className="media-viewer-stage"
            tabIndex={-1}
            role="group"
            aria-label={
              item.kind === "image"
                ? t("media:viewer.picturePosition", {
                    defaultValue: "Picture {{position}}",
                    position,
                  })
                : t("media:viewer.videoPosition", {
                    defaultValue: "Video, {{position}}",
                    position,
                  })
            }
            data-zoomed={scale > 1 || undefined}
            data-interacting={interacting || undefined}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
            onPointerCancel={pointerUp}
            onClick={stageClick}
          >
            <div
              className="media-viewer-item"
              key={`${String(current)}:${item.src}`}
            >
              {item.kind === "image" ? (
                failedImage === item.src ? (
                  <p className="media-viewer-failure">
                    {t("viewer.pictureUnavailable", {
                      defaultValue: "Picture unavailable",
                    })}
                  </p>
                ) : (
                  <img
                    ref={imageRef}
                    src={item.src}
                    alt={item.alt}
                    draggable={false}
                    onError={() => {
                      setFailedImage(item.src);
                    }}
                  />
                )
              ) : videoFailed === item.src ? (
                <div className="media-viewer-failure" role="alert">
                  <p>
                    {t("viewer.videoCanTPlayHere", {
                      defaultValue: "Video can’t play here.",
                    })}
                  </p>
                  <button
                    ref={retryRef}
                    type="button"
                    className="media-viewer-button media-viewer-retry"
                    onClick={retryVideo}
                  >
                    {t("viewer.tryAgain", { defaultValue: "Try again" })}
                  </button>
                </div>
              ) : (
                // eslint-disable-next-line jsx-a11y/media-has-caption -- MEDIA202 UX §5.3/§10: uploaded videos have no captions; the listing description is the text alternative.
                <video
                  key={videoSrc}
                  ref={videoRef}
                  src={videoSrc}
                  poster={item.poster}
                  aria-label={item.alt}
                  controls
                  playsInline
                  preload="metadata"
                  onError={videoError}
                  onTimeUpdate={(event) => {
                    lastTime.current = event.currentTarget.currentTime;
                  }}
                  onPlaying={() => {
                    renewals.current = 0;
                    retrying.current = false;
                  }}
                  onLoadedMetadata={(event) => {
                    const resume =
                      override?.index === current ? override : null;
                    if (!resume) return;
                    const element = event.currentTarget;
                    if (resume.time > 0) element.currentTime = resume.time;
                    if (resume.playing)
                      void element.play().catch(() => undefined);
                  }}
                />
              )}
            </div>
          </div>
          {item.kind === "image" && item.caption && (
            // Long credits scroll here, so keyboard users must be able to reach them.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrollable caption region.
            <p className="media-viewer-caption" tabIndex={0}>
              {item.caption}
            </p>
          )}
          {framed && count > 1 && (
            <div className="media-viewer-steps">
              {step("previous")}
              <span aria-hidden="true">
                {item.kind === "video"
                  ? t("media:viewer.videoStep", {
                      defaultValue: "Video · {{position}}",
                      position,
                    })
                  : position}
              </span>
              {step("next")}
            </div>
          )}
          {!framed && count > 1 && (
            <div className="media-viewer-bottom">
              {step("previous")}
              <div
                ref={stripRef}
                className="media-viewer-strip"
                role="group"
                aria-label={t("viewer.chooseItem", {
                  defaultValue: "Choose item",
                })}
              >
                {items.map((entry, position) => (
                  <button
                    // Items are positional; the same URL may repeat.
                    key={position}
                    type="button"
                    className="media-viewer-thumb"
                    aria-label={
                      entry.kind === "video"
                        ? t("media:copy.video", { defaultValue: "Video" })
                        : t("media:viewer.pictureNumber", {
                            defaultValue: "Picture {{number}}",
                            number: formatNumber(position + 1),
                          })
                    }
                    aria-current={position === current ? "true" : undefined}
                    onClick={() => {
                      go(position);
                    }}
                  >
                    {entry.kind === "image" ? (
                      failedThumbs.has(entry.thumb ?? entry.src) ? (
                        <span className="media-viewer-thumb-failed">
                          <MediaGlyph kind="image" />
                        </span>
                      ) : (
                        <img
                          src={entry.thumb ?? entry.src}
                          alt=""
                          loading="lazy"
                          onError={() => {
                            const failed = entry.thumb ?? entry.src;
                            setFailedThumbs((old) =>
                              old.has(failed) ? old : new Set(old).add(failed),
                            );
                          }}
                        />
                      )
                    ) : (
                      <span className="media-viewer-thumb-video">
                        <MediaGlyph kind="play" />
                        {entry.durationMs ? (
                          <span>
                            {formatDuration(entry.durationMs, locale)}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              {step("next")}
            </div>
          )}
          <p className="media-viewer-live" role="status">
            {live}
          </p>
        </>
      )}
    </Dialog>
  );
}
