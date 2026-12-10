// Adapted from Astro Cactus. Share the theme with fenced blocks and the Code component.
export default {
  themes: ["github-light", "github-dark"],
  defaultProps: { wrap: true },
  themeCssSelector: (theme) => `[data-theme="${theme.type}"]`,
  useThemedScrollbars: false,
  styleOverrides: {
    borderRadius: "var(--radius)",
    codeFontFamily: "var(--font-mono)",
    codeFontSize: "0.875rem",
    codePaddingInline: "1rem",
    frames: { frameBoxShadowCssValue: "none" },
  },
};
