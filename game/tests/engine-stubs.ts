// Minimal content for the engine tests, so they do not depend on the shipped totems and predators.
import { REG, register } from '../src/core/registry';
import { KINDS, MODS } from '../src/content/kinds';

if (!REG.kinds.size) {
  register.kinds(KINDS);
  register.mods(MODS);
  register.troupes([{ id: 'empereur', name: 'Test', species: '', desc: '', art: 'monkey', setup: () => {} }]);
  register.bosses([
    { id: 'stub', name: 'Stub', desc: '', art: 'leopard' },
    { id: 'stub_final', name: 'Stub final', desc: '', art: 'tiger', final: true },
  ]);
}
