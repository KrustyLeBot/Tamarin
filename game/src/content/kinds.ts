import type { KindDef, ModDef } from '../core/types';

// The first five are the default orchard; the others come with troupes and items.
export const KINDS: KindDef[] = [
  { id: 'banane', name: 'banane', plural: 'bananes', gender: 'f', color: '#f7d038', art: 'banana' },
  { id: 'fraise', name: 'fraise', plural: 'fraises', gender: 'f', color: '#ef4458', art: 'strawberry' },
  { id: 'raisin', name: 'raisin', plural: 'raisins', gender: 'm', color: '#a66bf0', art: 'grapes' },
  { id: 'kiwi', name: 'kiwi', plural: 'kiwis', gender: 'm', color: '#7cc242', art: 'kiwi_fruit' },
  { id: 'myrtille', name: 'myrtille', plural: 'myrtilles', gender: 'f', color: '#4d8df6', art: 'blueberries' },
  { id: 'orange', name: 'orange', plural: 'oranges', gender: 'f', color: '#ff9736', art: 'tangerine' },
  { id: 'cerise', name: 'cerise', plural: 'cerises', gender: 'f', color: '#d81e5b', art: 'cherries' },
  { id: 'ananas', name: 'ananas', plural: 'ananas', gender: 'm', color: '#e0b436', art: 'pineapple' },
];

export const MODS: ModDef[] = [
  { id: 'dore', name: 'Doré', desc: 'Rapporte **2 noix** quand il est cueilli.', art: 'coin', noix: 2 },
  { id: 'juteux', name: 'Juteux', desc: '**+25 Pulpe**.', art: 'droplet', pulpe: 25 },
  { id: 'epice', name: 'Épicé', desc: '**+3 Zeste**.', art: 'hot_pepper', zeste: 3 },
  { id: 'givre', name: 'Givré', desc: '**×1,5 Zeste**.', art: 'snowflake', xZeste: 1.5 },
  { id: 'jumeau', name: 'Jumeau', desc: 'Compte pour **2 fruits** dans la longueur de la chaîne.', art: 'people_hugging', extraLength: 1 },
  { id: 'cameleon', name: 'Caméléon', desc: 'Se relie à **n’importe quel fruit**.', art: 'rainbow', wild: true },
  { id: 'explosif', name: 'Explosif', desc: 'Cueille aussi les **8 fruits voisins**, qui donnent leur Pulpe.', art: 'collision', blast: true },
  { id: 'murissant', name: 'Mûrissant', desc: 'Gagne **+4 Pulpe** pour toujours à chaque cueillette.', art: 'seedling', ripen: 4 },
];
