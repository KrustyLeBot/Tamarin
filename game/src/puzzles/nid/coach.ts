// One short line per teaching level, shown at the top of the play screen.
const COACH: Record<string, string> = {
  'sentier-1': 'Le tamarin rentre à son nid tout seul… mais il fonce dans le piège. Pose une banane pour l’attirer ailleurs.',
  'sentier-2': 'Les flèches montrent ce qui va se passer. Touche une case : elles changent avant que tu confirmes.',
  'sentier-3': 'Les repères dorés sous les bananes sont le « par » : reste dessous pour décrocher trois étoiles.',
  'rochers-1': 'Les rochers ne s’écartent pas : le tamarin ne fait qu’un pas qui le rapproche, sinon il reste sur place.',
  'ocelot-1': 'Un léopard chasse le tamarin. Il ne traverse ni rocher, ni piège, ni banane : une banane lui barre aussi la route.',
  'meute-1': 'Plusieurs léopards, les mêmes règles. Fais-les se gêner entre eux.',
};

export const coachFor = (levelId: string): string | null => COACH[levelId] ?? null;
