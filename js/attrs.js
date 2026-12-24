// Ce que l'on veut savoir d'un vêtement modeste avant d'acheter. Fichier partagé boutique + admin.
export const OPACITY = [['opaque', 'Opaque'], ['leger', 'Légèrement transparent'], ['transparent', 'Transparent, à doubler']];
export const CUT = [['ample', 'Ample'], ['droite', 'Droite'], ['ajustee', 'Ajustée']];
export const LENGTH = [['sol', 'Jusqu\'au sol'], ['cheville', 'Aux chevilles'], ['mollet', 'Mi-mollet'], ['genou', 'Aux genoux'], ['hanches', 'Aux hanches']];
export const OCCASIONS = [['quotidien', 'Quotidien'], ['etudes', 'Études & travail'], ['priere', 'Prière'], ['fete', 'Aïd & fêtes'], ['mariage', 'Mariage & soirée'], ['sport', 'Sport']];
// Tissus reconnus dans le champ « Matière » : le filtre se remplit tout seul.
export const FABRICS = [['crepe', 'Crêpe'], ['jersey', 'Jersey'], ['nidha', 'Nidha', 'nida'], ['mousseline', 'Mousseline'], ['satin', 'Satin & soie', 'soie'], ['coton', 'Coton'], ['lin', 'Lin'], ['viscose', 'Viscose'], ['velours', 'Velours'], ['laine', 'Laine', 'maille'], ['jean', 'Jean', 'denim']];
export const labelOf = (list, k) => list.find((x) => x[0] === k)?.[1] || '';
