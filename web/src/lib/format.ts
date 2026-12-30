/** CSS class for a stat-product percentage: green near the best spread, red when far off. */
export const pctClass = (p: number) => (p >= 98 ? 'pct-hi' : p >= 90 ? 'pct-mid' : 'pct-lo')

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** How a mode is shown: the Mega Edition leagues just say "Great League" etc. (the data keeps the full name). */
export const modeLabel = (mode: string) => mode.replace(/: Mega Edition$/, '')
