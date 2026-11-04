import { Capacitor, registerPlugin } from "@capacitor/core";

const nativeFeedback = registerPlugin<{ tap(): Promise<void> }>(
  "InterfaceHaptics",
);

export function createTapFeedback(
  send: () => Promise<void>,
  now = () => performance.now(),
) {
  let last = -Infinity;
  return () => {
    const time = now();
    if (time - last < 70) return;
    last = time;
    try {
      void send().catch(() => undefined);
    } catch {
      /* Feedback must never interrupt an action. */
    }
  };
}
const feedback = createTapFeedback(() => nativeFeedback.tap());
export const tapFeedback = () => {
  if (Capacitor.getPlatform() === "android") feedback();
};

export function installInterfaceFeedback(): void {
  const root = document.documentElement;
  root.dataset.platform = Capacitor.getPlatform();
  const orientation = () => {
    const type = screen.orientation?.type;
    root.dataset.orientation = type
      ? type.startsWith("portrait")
        ? "portrait"
        : "landscape"
      : innerHeight >= innerWidth
        ? "portrait"
        : "landscape";
  };
  orientation();
  screen.orientation?.addEventListener("change", orientation);
  window.addEventListener("orientationchange", orientation);
  if (Capacitor.getPlatform() !== "android") return;
  document.addEventListener(
    "click",
    (event) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>(
        'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]',
      );
      if (
        button &&
        !button.matches(":disabled") &&
        button.getAttribute("aria-disabled") !== "true" &&
        !button.closest("[inert]")
      )
        tapFeedback();
    },
    true,
  );
}
