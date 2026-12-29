// Solblikk – skins (temaer). Fargene ligger som CSS-variabler i css/app.css (:root[data-skin=…]).
// Kart og kamera har egne faste farger, så de er like lesbare i alle skins.
export const SKINS = [
  { id: 'dark', name: 'Mørk', theme: '#101A2E' },
  { id: 'light', name: 'Lys', theme: '#ECEFF4' },
  { id: 'himmel', name: 'Himmel', theme: '#CBE6FA' },
  { id: 'solnedgang', name: 'Solnedgang', theme: '#2A1245' },
];
export const DEFAULT_SKIN = 'dark';
export const SKIN_KEY = 'skin';

export const isSkin = (id) => SKINS.some((s) => s.id === id);
export const skinOrDefault = (id) => (isSkin(id) ? id : DEFAULT_SKIN);

/** Setter skinet på siden og tilpasser fargen på nettleserlinjen. */
export function applySkin(id, doc = document) {
  const skin = SKINS.find((s) => s.id === skinOrDefault(id));
  doc.documentElement.setAttribute('data-skin', skin.id);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', skin.theme);
  return skin;
}
