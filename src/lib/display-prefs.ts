// Display settings (text size, contrast, motion). Kept on each phone or
// tablet in localStorage, because the right size depends on the person and
// the screen in front of them, not on their login. Applied as data-*
// attributes on <html>; globals.css does the rest.

export const PREFS_KEY = "sm.display";

export type DisplayPrefs = {
  text: "small" | "normal" | "large" | "xlarge";
  contrast: "normal" | "high";
  motion: "normal" | "reduce";
};

export const DEFAULT_PREFS: DisplayPrefs = { text: "normal", contrast: "normal", motion: "normal" };

export const TEXT_SIZES: { value: DisplayPrefs["text"]; label: string; sample: string }[] = [
  { value: "small", label: "Smaller", sample: "15px" },
  { value: "normal", label: "Normal", sample: "17px" },
  { value: "large", label: "Large", sample: "19px" },
  { value: "xlarge", label: "Extra large", sample: "21px" },
];

/** Runs in <head> before the page paints. Must stay tiny and never throw. */
export const DISPLAY_PREFS_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"{}");var d=document.documentElement;if(p.text&&p.text!=="normal")d.dataset.text=p.text;if(p.contrast==="high")d.dataset.contrast="high";if(p.motion==="reduce")d.dataset.motion="reduce";}catch(e){}})();`;

export function readPrefs(): DisplayPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<DisplayPrefs>;
    return {
      text: TEXT_SIZES.some((t) => t.value === p.text) ? p.text! : "normal",
      contrast: p.contrast === "high" ? "high" : "normal",
      motion: p.motion === "reduce" ? "reduce" : "normal",
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function applyPrefs(p: DisplayPrefs) {
  const d = document.documentElement.dataset;
  if (p.text === "normal") delete d.text;
  else d.text = p.text;
  if (p.contrast === "high") d.contrast = "high";
  else delete d.contrast;
  if (p.motion === "reduce") d.motion = "reduce";
  else delete d.motion;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* private mode: works for this visit only */
  }
}
