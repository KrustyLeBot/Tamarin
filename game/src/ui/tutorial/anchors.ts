// Lets the tutorial point at a cell of the clearing without knowing the board's layout.
export const anchors: { cell: ((cell: number) => { x: number; y: number }) | null } = { cell: null };
