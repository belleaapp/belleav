// Ce que l'on veut savoir d'un vêtement modeste avant d'acheter. Fichier partagé boutique + admin.
export const OPACITY = [['opaque', 'Opaque'], ['leger', 'Légèrement transparent'], ['transparent', 'Transparent, à doubler']];
export const CUT = [['ample', 'Ample'], ['droite', 'Droite'], ['ajustee', 'Ajustée']];
export const LENGTH = [['sol', 'Jusqu\'au sol'], ['cheville', 'Aux chevilles'], ['mollet', 'Mi-mollet'], ['genou', 'Aux genoux'], ['hanches', 'Aux hanches']];
export const OCCASIONS = [['quotidien', 'Quotidien'], ['etudes', 'Études & travail'], ['priere', 'Prière'], ['fete', 'Aïd & fêtes'], ['mariage', 'Mariage & soirée'], ['sport', 'Sport']];
// Tissus reconnus dans le champ « Matière » : le filtre se remplit tout seul.
export const FABRICS = [['crepe', 'Crêpe'], ['jersey', 'Jersey'], ['nidha', 'Nidha', 'nida'], ['mousseline', 'Mousseline'], ['satin', 'Satin & soie', 'soie'], ['coton', 'Coton'], ['lin', 'Lin'], ['viscose', 'Viscose'], ['velours', 'Velours'], ['laine', 'Laine', 'maille'], ['jean', 'Jean', 'denim'], ['cuir', 'Cuir & simili', 'simili'], ['daim', 'Daim']];
// Types de chaussures et d'accessoires : [clé, nom, mots reconnus dans le nom du produit, dessin affiché sans photo]
export const TYPES = {
  shoe: [['ballerines', 'Ballerines', 'ballerine|babies', 'flat'], ['baskets', 'Baskets', 'basket|sneaker|tennis|running', 'sneaker'], ['sandales', 'Sandales', 'sandale|nu pied|tong', 'sandal'], ['mules', 'Mules & claquettes', 'mule|claquette|sabot|babouche', 'mule'], ['mocassins', 'Mocassins', 'mocassin|derby|richelieu', 'loafer'], ['escarpins', 'Escarpins', 'escarpin|talon', 'heel'], ['bottines', 'Bottines & bottes', 'bottine|botte|boots', 'boot']],
  acc: [['epingles', 'Épingles & magnets', 'epingle|magnet|aimant', 'pin'], ['broches', 'Broches & bijoux', 'broche|bijou|collier|bracelet|bague|boucle|parure', 'brooch'], ['bonnets', 'Bonnets & sous-hijabs', 'bonnet|sous hijab|bandeau', 'cap'], ['sacs', 'Sacs & pochettes', 'sac|cabas|pochette|cartable|portefeuille', 'bag'], ['ceintures', 'Ceintures', 'ceinture', 'belt'], ['manchettes', 'Manchettes & gants', 'manchette|gant|sous manche', 'cuff']],
};
export const HEEL = [['plat', 'Plat'], ['petit', 'Petit talon, 2 à 5 cm'], ['haut', 'Talon haut, plus de 5 cm'], ['compense', 'Semelle compensée']];
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ');
/** 'shoe' (pointures, talon), 'acc' (souvent taille unique) ou 'wear' (vêtement), d'après le type choisi puis la catégorie. */
export function kindOf(p) {
  const t = p.type && Object.keys(TYPES).find((k) => TYPES[k].some((x) => x[0] === p.type));
  if (t) return t;
  const c = String(p.category || '');
  return /chauss|soulier|basket|sneaker|sandal|shoe|bott|ballerin|mocassin|escarpin|claquette/.test(c) ? 'shoe' : /access|sacs?\b|bijou|ceinture|epingle|broche/.test(c) ? 'acc' : 'wear';
}
/** Le type choisi dans l'admin, sinon celui que dit le nom : « Ballerines à nœud » → ballerines. */
export function typeOf(p) {
  if (p.type) return p.type;
  const n = ' ' + plain(p._fr || p.name);
  return (TYPES[kindOf(p)] || []).find((x) => new RegExp(` (${x[2]})`).test(n))?.[0] || '';
}
export const drawingOf = (type) => Object.values(TYPES).flat().find((x) => x[0] === type)?.[3] || '';

/* Pointure et longueur du pied. Un point de pointure vaut 2/3 de cm de forme ; on garde 1 cm d'aisance devant l'orteil.
   C'est un repère : les marques varient d'une demi-pointure. */
export const footMax = (eu) => Math.round((eu / 1.5 - 1) * 10) / 10;
export const labelOf = (list, k) => list.find((x) => x[0] === k)?.[1] || '';
