import type { KindDef, ModDef } from '../core/types';

// The first four are the default verger; the others come with troupes, packs and items.
// A fruit that ripens later gives more Pulpe: timing a festin is the price of a richer one.
export const KINDS: KindDef[] = [
  { id: 'banane', name: 'banane', plural: 'bananes', gender: 'f', color: '#f7d038', art: 'banana', ripen: 0, pulpe: 8 },
  { id: 'fraise', name: 'fraise', plural: 'fraises', gender: 'f', color: '#ef4458', art: 'strawberry', ripen: 1, pulpe: 12 },
  { id: 'raisin', name: 'raisin', plural: 'raisins', gender: 'm', color: '#a66bf0', art: 'grapes', ripen: 2, pulpe: 16 },
  { id: 'kiwi', name: 'kiwi', plural: 'kiwis', gender: 'm', color: '#7cc242', art: 'kiwi_fruit', ripen: 3, pulpe: 20 },
  { id: 'cerise', name: 'cerise', plural: 'cerises', gender: 'f', color: '#d81e5b', art: 'cherries', ripen: 0, pulpe: 10 },
  { id: 'myrtille', name: 'myrtille', plural: 'myrtilles', gender: 'f', color: '#4d8df6', art: 'blueberries', ripen: 1, pulpe: 14 },
  { id: 'orange', name: 'orange', plural: 'oranges', gender: 'f', color: '#ff9736', art: 'tangerine', ripen: 2, pulpe: 18 },
  { id: 'ananas', name: 'ananas', plural: 'ananas', gender: 'm', color: '#e0b436', art: 'pineapple', ripen: 4, pulpe: 30 },
];

export const MODS: ModDef[] = [
  { id: 'dore', name: 'Doré', desc: 'Rapporte **2 noix** quand il est mangé.', art: 'coin', noix: 2 },
  { id: 'juteux', name: 'Juteux', desc: '**+15 Pulpe**.', art: 'droplet', pulpe: 15 },
  { id: 'epice', name: 'Épicé', desc: '**+2 Zeste**.', art: 'hot_pepper', zeste: 2 },
  { id: 'givre', name: 'Givré', desc: '**×1,5 Zeste**.', art: 'snowflake', xZeste: 1.5 },
  { id: 'jumeau', name: 'Jumeau', desc: 'Compte pour **2 mangeurs** dans le festin.', art: 'people_hugging', feeds: 1 },
  { id: 'cameleon', name: 'Caméléon', desc: 'Compte comme **n’importe quel fruit** pour le bonus de même fruit.', art: 'rainbow', wild: true },
  { id: 'explosif', name: 'Explosif', desc: 'Mangé, il fait **mûrir aussitôt** les fruits voisins.', art: 'collision', burst: true },
  { id: 'murissant', name: 'Mûrissant', desc: 'Gagne **+4 Pulpe** pour toujours chaque fois qu’il est mangé.', art: 'seedling', grow: 4 },
  { id: 'precoce', name: 'Précoce', desc: 'Mûrit **1 jour plus tôt**.', art: 'sunrise', ripen: -1 },
];
