/* City Map Studio — Positions des blocs de texte : neuf positions « ligne-colonne » (top-left … bottom-right) et leur découpage. */
type Row = 'top' | 'middle' | 'bottom';
type Col = 'left' | 'center' | 'right';
type RowCol = readonly [Row, Col];
const ROWS: readonly Row[] = ['top', 'middle', 'bottom'], COLS: readonly Col[] = ['left', 'center', 'right'];
/** Découpe une position (« top-left ») en ligne et colonne */
const splitPos = (p: string): RowCol => { const [r, c] = p.split('-'); return [ROWS.includes(r as Row) ? r as Row : 'middle', COLS.includes(c as Col) ? c as Col : 'center']; };
/** Tiers (0, 1, 2) d'une fraction de la zone */
const third = (v: number) => v < 1/3 ? 0 : v > 2/3 ? 2 : 1;
const rowOf = (y: number): Row => ROWS[third(y)], colOf = (x: number): Col => COLS[third(x)];
const joinPos = (r: Row, c: Col) => `${r}-${c}`;
export {colOf, joinPos, rowOf, splitPos, third};
export type {Col, Row, RowCol};
