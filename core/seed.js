// DATOS DE DEMOSTRACIÓN — todo lo que hay aquí es ficticio salvo la identidad
// pública del restaurante (nombre, dirección, lema y contacto público, pendiente
// de validación). Los platos son referencias gastronómicas; sus precios,
// ingredientes, alérgenos, fotos, aforo y mesas son inventados para la demo.

import { findTables } from './availability.js';
import { addDays, todayISO, weekday, randomToken, uid } from './util.js';

const IMG = (n) => `/img/demo/${n}.jpg`;

export function demoConfig() {
  return {
    isDemo: true,
    capacityValidated: false, // mientras sea false, ninguna solicitud se confirma sola
    restaurant: {
      name: 'La Gabriela',
      tagline: 'Cocina tradicional desde 2009',
      claim: 'Estamos aquí pa darte gloria',
      address: 'Plaza Plateros, 3',
      city: 'Jerez de la Frontera',
      province: 'Cádiz',
      postalCode: '11403',
      country: 'ES',
      phones: ['956 34 47 26', '692 17 09 65'],
      whatsapp: '34692170965',
      instagram: 'lagabrielajerez',
      email: '',
      geo: { lat: 36.68505, lng: -6.13617 },
      contactValidated: false, // contacto público localizado, pendiente de validar por el propietario
      foundedYear: 2009,
    },
    shifts: [
      { id: 'comida', name: 'Comida', start: '13:00', lastSeating: '15:30', end: '16:30', active: true },
      { id: 'cena', name: 'Cena', start: '20:00', lastSeating: '22:30', end: '23:30', active: true },
    ],
    // 0 = domingo … 6 = sábado (horario de demostración)
    hours: { weekly: { 0: ['comida'], 1: [], 2: ['comida', 'cena'], 3: ['comida', 'cena'], 4: ['comida', 'cena'], 5: ['comida', 'cena'], 6: ['comida', 'cena'] } },
    hoursValidated: false,
    slotMinutes: 30,
    durationMinutes: 105,
    closedDates: [],
    zones: [
      { id: 'interior', name: 'Interior', active: true },
      { id: 'terraza', name: 'Terraza', active: true },
    ],
    tables: [
      { id: 'I1', name: 'Interior 1', zone: 'interior', capacity: 2, combinable: false, active: true },
      { id: 'I2', name: 'Interior 2', zone: 'interior', capacity: 2, combinable: false, active: true },
      { id: 'I3', name: 'Interior 3', zone: 'interior', capacity: 4, combinable: true, active: true },
      { id: 'I4', name: 'Interior 4', zone: 'interior', capacity: 4, combinable: true, active: true },
      { id: 'I5', name: 'Interior 5', zone: 'interior', capacity: 4, combinable: true, active: true },
      { id: 'I6', name: 'Interior 6', zone: 'interior', capacity: 6, combinable: false, active: true },
      { id: 'T1', name: 'Terraza 1', zone: 'terraza', capacity: 2, combinable: false, active: true },
      { id: 'T2', name: 'Terraza 2', zone: 'terraza', capacity: 2, combinable: false, active: true },
      { id: 'T3', name: 'Terraza 3', zone: 'terraza', capacity: 4, combinable: true, active: true },
      { id: 'T4', name: 'Terraza 4', zone: 'terraza', capacity: 4, combinable: true, active: true },
      { id: 'T5', name: 'Terraza 5', zone: 'terraza', capacity: 6, combinable: false, active: true },
    ],
    maxCoversPerShift: { interior: 0, terraza: 0 }, // 0 = sin tope adicional (manda la suma de mesas)
    rules: {
      minPartySize: 1,
      maxPartySize: 10,
      minAdvanceMinutes: 120,
      maxAdvanceDays: 60,
      autoConfirm: false,
      cancelUntilMinutes: 120,
      conditions: 'Mantenemos la mesa 15 minutos de cortesía. Para grupos de más de 10 personas, contacta con nosotros por teléfono. La terraza depende del tiempo: si llueve, intentaremos reubicarte en el interior.',
    },
    assistant: {
      enabled: true,
      greeting: '¡Buenas! Soy el asistente de La Gabriela. Te ayudo con la carta, horarios y reservas. Si prefieres hablar con una persona, dímelo cuando quieras.',
      businessInfo: 'Restaurante de cocina tradicional jerezana en Plaza Plateros, en pleno centro de Jerez. Tapas, guisos de siempre y vinos de Jerez. Terraza en la plaza.',
      faq: [
        { q: '¿Tenéis opciones vegetarianas?', a: 'Sí, en la carta están marcadas. Pregunta al personal por las adaptaciones validadas.' },
        { q: '¿Se puede ir con perro?', a: 'Pendiente de confirmar por el restaurante.' },
      ],
      humanHours: { days: [2, 3, 4, 5, 6, 0], start: '12:00', end: '23:30' },
      handoffKeywords: ['persona', 'humano', 'encargado', 'queja', 'reclamación', 'hablar con alguien', 'human', 'person'],
      retentionDays: 90,
    },
    privacy: { controller: 'La Gabriela (titular pendiente de completar)', contactEmail: '', retentionReservationsDays: 365 },
  };
}

const cat = (id, order, es, en, fr, de) => ({ id, order, names: { es, en, fr, de }, active: true, isDemo: true });

export function demoCategories() {
  return [
    cat('entrantes', 1, 'Entrantes', 'Starters', 'Entrées', 'Vorspeisen'),
    cat('tapas-frias', 2, 'Tapas frías', 'Cold tapas', 'Tapas froides', 'Kalte Tapas'),
    cat('tapas-calientes', 3, 'Tapas calientes', 'Hot tapas', 'Tapas chaudes', 'Warme Tapas'),
    cat('guisos', 4, 'Guisos tradicionales', 'Traditional stews', 'Ragoûts traditionnels', 'Traditionelle Schmorgerichte'),
    cat('carnes', 5, 'Carnes', 'Meat', 'Viandes', 'Fleisch'),
    cat('pescados', 6, 'Pescados', 'Fish', 'Poissons', 'Fisch'),
    cat('arroces', 7, 'Arroces', 'Rice dishes', 'Riz', 'Reisgerichte'),
    cat('postres', 8, 'Postres', 'Desserts', 'Desserts', 'Desserts'),
    cat('bebidas', 9, 'Bebidas', 'Drinks', 'Boissons', 'Getränke'),
    cat('vinos-jerez', 10, 'Vinos de Jerez', 'Sherry wines', 'Vins de Xérès', 'Sherryweine'),
  ];
}

function p(id, categoryId, data) {
  return {
    id, categoryId,
    name: data.name,
    description: data.description,
    ingredients: data.ingredients || [],
    price: data.price,
    priceUnit: data.priceUnit || '',
    allergens: data.allergens || [],
    allergensVerified: data.allergensVerified ?? true,
    dietary: data.dietary || [],
    available: data.available ?? true,
    active: true,
    photo: data.photo || '',
    photoIsDemo: !!data.photo,
    featured: !!data.featured,
    modifications: data.modifications || [],
    translations: data.translations || {},
    wine: data.wine || null,
    pairing: data.pairing || [],
    order: data.order || 0,
    isDemo: true,
    updatedAt: new Date().toISOString(),
  };
}

const tr = (en, fr, de, status = 'revisada') => ({
  en: { ...en, status }, fr: { ...fr, status }, de: { ...de, status },
});

export function demoProducts() {
  return [
    p('salmorejo', 'entrantes', {
      name: 'Salmorejo', price: 7.5, order: 1,
      description: 'Crema fría de tomate maduro, pan y aceite de oliva virgen extra, con huevo duro y virutas de jamón.',
      ingredients: ['tomate', 'pan', 'aceite de oliva virgen extra', 'ajo', 'vinagre de Jerez', 'huevo', 'jamón serrano'],
      allergens: ['gluten', 'huevo', 'sulfitos'],
      modifications: [{ id: 'sin-jamon', es: 'Sin jamón (apto vegetariano)', en: 'Without ham (vegetarian)', fr: 'Sans jambon (végétarien)', de: 'Ohne Schinken (vegetarisch)', validated: true }],
      translations: tr(
        { description: 'Chilled cream of ripe tomato, bread and extra virgin olive oil, topped with boiled egg and ham shavings.' },
        { description: 'Crème froide de tomates mûres, pain et huile d’olive vierge extra, avec œuf dur et copeaux de jambon.' },
        { description: 'Kalte Creme aus reifen Tomaten, Brot und nativem Olivenöl extra, mit gekochtem Ei und Schinkenspänen.' }),
    }),
    p('queso-sierra', 'entrantes', {
      name: 'Queso de cabra de la Sierra de Cádiz', price: 12, order: 2, dietary: ['vegetariano', 'sin_gluten'],
      description: 'Tabla de queso curado de cabra con picos de Jerez aparte.',
      ingredients: ['queso de cabra curado'], allergens: ['lacteos'],
      translations: tr(
        { description: 'Board of cured goat cheese, served with Jerez breadsticks on the side.' },
        { description: 'Plateau de fromage de chèvre affiné, gressins de Jerez à part.' },
        { description: 'Platte mit gereiftem Ziegenkäse, Brotstangen aus Jerez separat.' }),
    }),
    p('ensaladilla', 'tapas-frias', {
      name: 'Ensaladilla de la casa', price: 4, priceUnit: 'tapa', order: 1, featured: true,
      description: 'La de siempre: patata cocida, zanahoria, atún y mayonesa casera. Para mojar con picos.',
      ingredients: ['patata', 'zanahoria', 'atún', 'huevo', 'mayonesa casera', 'aceite de girasol'],
      allergens: ['huevo', 'pescado'], dietary: ['sin_gluten'],
      translations: tr(
        { name: 'House Russian salad', description: 'The classic: boiled potato, carrot, tuna and homemade mayonnaise.' },
        { name: 'Salade russe maison', description: 'La classique : pomme de terre, carotte, thon et mayonnaise maison.' },
        { name: 'Hausgemachter Kartoffelsalat', description: 'Der Klassiker: Kartoffeln, Karotten, Thunfisch und hausgemachte Mayonnaise.' }),
    }),
    p('papas-alinas', 'tapas-frias', {
      name: 'Papas aliñás', price: 3.5, priceUnit: 'tapa', order: 2, dietary: ['vegetariano', 'vegano', 'sin_gluten'],
      description: 'Patata cocida aliñada con cebolleta, perejil, aceite de oliva y vinagre de Jerez.',
      ingredients: ['patata', 'cebolleta', 'perejil', 'aceite de oliva virgen extra', 'vinagre de Jerez', 'sal'],
      allergens: ['sulfitos'],
      translations: tr(
        { name: 'Dressed potatoes', description: 'Boiled potatoes dressed with spring onion, parsley, olive oil and sherry vinegar.' },
        { name: 'Pommes de terre assaisonnées', description: 'Pommes de terre à la cébette, persil, huile d’olive et vinaigre de Xérès.' },
        { name: 'Angemachte Kartoffeln', description: 'Kartoffeln mit Frühlingszwiebel, Petersilie, Olivenöl und Sherryessig.' }, 'auto'),
    }),
    p('albondigas-choco', 'tapas-calientes', {
      name: 'Albóndigas de choco', price: 4.5, priceUnit: 'tapa', order: 1, photo: IMG('albondigas'), featured: true,
      description: 'Albóndigas de choco en salsa marinera, receta de la casa.',
      ingredients: ['choco (sepia)', 'pan rallado', 'huevo', 'ajo', 'perejil', 'tomate', 'cebolla', 'vino fino'],
      allergens: ['moluscos', 'gluten', 'huevo', 'sulfitos'],
      translations: tr(
        { name: 'Cuttlefish meatballs', description: 'Cuttlefish meatballs in a seafood-style sauce, house recipe.' },
        { name: 'Boulettes de seiche', description: 'Boulettes de seiche en sauce marinière, recette maison.' },
        { name: 'Sepia-Bällchen', description: 'Sepia-Bällchen in Fischersoße nach Hausrezept.' }),
    }),
    p('rinones-jerez', 'tapas-calientes', {
      name: 'Riñones al Jerez', price: 5, priceUnit: 'tapa', order: 2,
      description: 'Riñones salteados y terminados con vino de Jerez.',
      ingredients: ['riñones de cerdo', 'cebolla', 'ajo', 'vino fino', 'aceite de oliva', 'harina de trigo'],
      allergens: ['sulfitos', 'gluten'],
      translations: tr(
        { name: 'Kidneys in sherry', description: 'Sautéed kidneys finished with sherry wine.' },
        { name: 'Rognons au xérès', description: 'Rognons sautés et déglacés au vin de Xérès.' },
        { name: 'Nieren in Sherry', description: 'Gebratene Nieren, mit Sherry abgelöscht.' }, 'auto'),
    }),
    p('gambas-ajillo', 'tapas-calientes', {
      name: 'Gambas al ajillo', price: 9, order: 3, photo: IMG('gambas'), dietary: ['sin_gluten'],
      description: 'Gambas en cazuela de barro con ajo, guindilla y aceite de oliva.',
      ingredients: ['gambas', 'ajo', 'guindilla', 'aceite de oliva virgen extra', 'perejil'],
      allergens: ['crustaceos'],
      translations: tr(
        { name: 'Garlic prawns', description: 'Prawns sizzled in a clay pot with garlic, chilli and olive oil.' },
        { name: 'Crevettes à l’ail', description: 'Crevettes en cassolette avec ail, piment et huile d’olive.' },
        { name: 'Knoblauchgarnelen', description: 'Garnelen im Tontopf mit Knoblauch, Chili und Olivenöl.' }),
    }),
    p('espinacas-garbanzos', 'tapas-calientes', {
      name: 'Espinacas con garbanzos', price: 4, priceUnit: 'tapa', order: 4, dietary: ['vegetariano', 'vegano'],
      description: 'Guiso sevillano-jerezano de espinacas, garbanzos, comino y pan frito majado.',
      ingredients: ['espinacas', 'garbanzos', 'ajo', 'pan frito', 'comino', 'pimentón', 'vinagre de Jerez'],
      allergens: ['gluten', 'sulfitos'],
      translations: {},
    }),
    p('carrillada-oloroso', 'guisos', {
      name: 'Carrillada al oloroso', price: 14, order: 1, photo: IMG('guiso'), featured: true, pairing: ['oloroso'],
      description: 'Carrillada de cerdo ibérico guisada a fuego lento en vino oloroso. Melosa, de cuchara y pan.',
      ingredients: ['carrillada de cerdo ibérico', 'vino oloroso', 'cebolla', 'zanahoria', 'apio', 'ajo', 'laurel', 'patatas fritas'],
      allergens: ['sulfitos', 'apio'], dietary: ['sin_gluten'],
      modifications: [{ id: 'guarnicion-ensalada', es: 'Guarnición de ensalada en lugar de patatas', en: 'Side salad instead of fries', fr: 'Salade au lieu des frites', de: 'Salat statt Pommes', validated: true }],
      translations: tr(
        { name: 'Pork cheeks in oloroso', description: 'Iberian pork cheeks slow-cooked in oloroso sherry. Tender and rich.' },
        { name: 'Joues de porc à l’oloroso', description: 'Joues de porc ibérique mijotées dans du xérès oloroso. Fondantes.' },
        { name: 'Schweinebäckchen in Oloroso', description: 'Iberische Schweinebäckchen, langsam in Oloroso-Sherry geschmort.' }),
    }),
    p('rabo-toro', 'guisos', {
      name: 'Rabo de toro', price: 16, order: 2, photo: IMG('rabo'), pairing: ['oloroso', 'palo-cortado'],
      description: 'Guiso tradicional de rabo de toro al vino tinto y Jerez, deshuesado a la vista.',
      ingredients: ['rabo de toro', 'vino tinto', 'vino oloroso', 'cebolla', 'zanahoria', 'puerro', 'apio', 'tomate'],
      allergens: ['sulfitos', 'apio'], dietary: ['sin_gluten'], allergensVerified: false,
      translations: tr(
        { name: 'Oxtail stew', description: 'Traditional oxtail stew braised in red wine and sherry.' },
        { name: 'Queue de taureau', description: 'Ragoût traditionnel de queue de taureau au vin rouge et au xérès.' },
        { name: 'Ochsenschwanz-Ragout', description: 'Traditionell in Rotwein und Sherry geschmorter Ochsenschwanz.' }),
    }),
    p('presa-iberica', 'carnes', {
      name: 'Presa ibérica a la brasa', price: 18, order: 1, photo: IMG('carne'), dietary: ['sin_gluten'],
      description: 'Presa de cerdo ibérico a la brasa con sal en escamas y patatas.',
      ingredients: ['presa de cerdo ibérico', 'sal en escamas', 'patatas', 'aceite de oliva'],
      allergens: [],
      translations: tr(
        { name: 'Grilled Iberian pork “presa”', description: 'Chargrilled Iberian pork shoulder with flaky salt and potatoes.' },
        { name: 'Presa ibérique grillée', description: 'Presa de porc ibérique à la braise, fleur de sel et pommes de terre.' },
        { name: 'Gegrillte iberische Presa', description: 'Iberisches Schweinefleisch vom Grill mit Flockensalz und Kartoffeln.' }),
    }),
    p('atun-encebollado', 'pescados', {
      name: 'Atún encebollado', price: 17, order: 1, photo: IMG('atun'), featured: true, pairing: ['fino'],
      description: 'Atún de almadraba con cebolla pochada lentamente, al estilo gaditano.',
      ingredients: ['atún', 'cebolla', 'aceite de oliva', 'vino fino', 'laurel', 'pimienta'],
      allergens: ['pescado', 'sulfitos'], dietary: ['sin_gluten'],
      translations: tr(
        { name: 'Tuna with slow-cooked onions', description: 'Almadraba tuna with slowly stewed onions, Cádiz style.' },
        { name: 'Thon aux oignons', description: 'Thon de madrague aux oignons fondants, à la mode de Cadix.' },
        { name: 'Thunfisch mit Zwiebeln', description: 'Almadraba-Thunfisch mit langsam geschmorten Zwiebeln nach Art von Cádiz.' }),
    }),
    p('pulpo-brasa', 'pescados', {
      name: 'Pulpo a la brasa', price: 19, order: 2, photo: IMG('pulpo'), dietary: ['sin_gluten'], pairing: ['manzanilla'],
      description: 'Pata de pulpo a la brasa sobre cremoso de patata y pimentón de la Vera.',
      ingredients: ['pulpo', 'patata', 'aceite de oliva', 'pimentón', 'sal en escamas', 'mantequilla'],
      allergens: ['moluscos', 'lacteos'],
      translations: tr(
        { name: 'Chargrilled octopus', description: 'Grilled octopus leg on creamy potato with smoked paprika.' },
        { name: 'Poulpe grillé', description: 'Tentacule de poulpe à la braise sur crème de pomme de terre et paprika.' },
        { name: 'Gegrillter Pulpo', description: 'Gegrillter Pulpo auf Kartoffelcreme mit geräuchertem Paprika.' }),
    }),
    p('arroz-marinero', 'arroces', {
      name: 'Arroz marinero', price: 16, priceUnit: 'por persona (mín. 2)', order: 1, photo: IMG('arroz'), available: false,
      description: 'Arroz meloso con marisco y fumet casero. Por encargo, mínimo dos personas.',
      ingredients: ['arroz', 'gambas', 'mejillones', 'calamar', 'fumet de pescado', 'tomate', 'pimiento', 'azafrán'],
      allergens: ['crustaceos', 'moluscos', 'pescado'], dietary: ['sin_gluten'],
      translations: tr(
        { name: 'Seafood rice', description: 'Creamy rice with seafood and homemade fish stock. Minimum two people.' },
        { name: 'Riz aux fruits de mer', description: 'Riz crémeux aux fruits de mer et fumet maison. Minimum deux personnes.' },
        { name: 'Meeresfrüchtereis', description: 'Cremiger Reis mit Meeresfrüchten und hausgemachtem Fischfond. Ab zwei Personen.' }),
    }),
    p('tocino-cielo', 'postres', {
      name: 'Tocino de cielo', price: 5, order: 1, dietary: ['vegetariano', 'sin_gluten'],
      description: 'El dulce jerezano por excelencia: yema y almíbar, nacido de las bodegas.',
      ingredients: ['yema de huevo', 'azúcar', 'agua', 'caramelo'],
      allergens: ['huevo'],
      translations: tr(
        { name: '“Tocino de cielo”', description: 'Jerez’s signature sweet: egg yolk and syrup custard, born in the wineries.' },
        { name: '« Tocino de cielo »', description: 'Le dessert emblématique de Jerez : flan de jaunes d’œufs au sirop.' },
        { name: '„Tocino de cielo“', description: 'Die typische Süßspeise aus Jerez: Eigelb-Pudding mit Sirup.' }),
    }),
    p('tarta-queso', 'postres', {
      name: 'Tarta de queso', price: 5.5, order: 2, photo: IMG('tarta'), dietary: ['vegetariano'],
      description: 'Tarta de queso cremosa con frutos rojos.',
      ingredients: ['queso crema', 'nata', 'huevo', 'azúcar', 'galleta', 'mantequilla', 'frutos rojos'],
      allergens: ['lacteos', 'huevo', 'gluten'],
      translations: tr(
        { name: 'Cheesecake', description: 'Creamy cheesecake with red berries.' },
        { name: 'Gâteau au fromage', description: 'Gâteau au fromage crémeux aux fruits rouges.' },
        { name: 'Käsekuchen', description: 'Cremiger Käsekuchen mit roten Beeren.' }),
    }),
    p('helado-px', 'postres', {
      name: 'Helado de pasas al Pedro Ximénez', price: 5, order: 3, photo: IMG('postre'), dietary: ['vegetariano', 'sin_gluten'], pairing: ['pedro-ximenez'],
      description: 'Helado de vainilla con pasas maceradas y un chorreón de Pedro Ximénez.',
      ingredients: ['leche', 'nata', 'azúcar', 'vainilla', 'pasas', 'vino Pedro Ximénez'],
      allergens: ['lacteos', 'sulfitos'],
      translations: tr(
        { name: 'Raisin ice cream with Pedro Ximénez', description: 'Vanilla ice cream with soaked raisins and a pour of PX sherry.' },
        { name: 'Glace aux raisins et Pedro Ximénez', description: 'Glace vanille, raisins macérés et un trait de PX.' },
        { name: 'Rosineneis mit Pedro Ximénez', description: 'Vanilleeis mit eingelegten Rosinen und einem Schuss PX.' }),
    }),
    p('rebujito', 'bebidas', {
      name: 'Rebujito (jarra)', price: 12, order: 1, photo: IMG('bebida'), dietary: ['vegetariano', 'vegano', 'sin_gluten'],
      description: 'Manzanilla con refresco de lima-limón, hielo y hierbabuena.',
      ingredients: ['manzanilla', 'refresco de lima-limón', 'hielo', 'hierbabuena'], allergens: ['sulfitos'],
      translations: tr(
        { name: 'Rebujito (jug)', description: 'Manzanilla sherry with lemon-lime soda, ice and mint.' },
        { name: 'Rebujito (carafe)', description: 'Manzanilla, soda citron-citron vert, glace et menthe.' },
        { name: 'Rebujito (Krug)', description: 'Manzanilla mit Zitronenlimonade, Eis und Minze.' }),
    }),
    p('agua', 'bebidas', {
      name: 'Agua mineral', price: 2, order: 2, dietary: ['vegetariano', 'vegano', 'sin_gluten'],
      description: 'Botella de 50 cl.', ingredients: ['agua mineral'], allergens: [],
      translations: tr({ name: 'Mineral water', description: '50 cl bottle.' }, { name: 'Eau minérale', description: 'Bouteille de 50 cl.' }, { name: 'Mineralwasser', description: 'Flasche 50 cl.' }),
    }),
    p('cerveza', 'bebidas', {
      name: 'Caña de cerveza', price: 2, order: 3, dietary: ['vegetariano', 'vegano'],
      description: 'Cerveza de barril bien tirada.', ingredients: ['agua', 'malta de cebada', 'lúpulo'], allergens: ['gluten'],
      translations: tr({ name: 'Draught beer', description: 'Small glass of draught beer.' }, { name: 'Bière pression', description: 'Petit verre de bière pression.' }, { name: 'Fassbier', description: 'Kleines Glas Fassbier.' }),
    }),
    ...demoWines(),
  ];
}

function wine(id, order, name, type, desc, pairingNote, en, fr, de, price = 3, photo) {
  return p(id, 'vinos-jerez', {
    name, price, priceUnit: 'copa', order, photo: photo ? IMG(photo) : '',
    description: desc, ingredients: ['uva ' + (type === 'Pedro Ximénez' ? 'Pedro Ximénez' : 'Palomino')],
    allergens: ['sulfitos'], dietary: ['vegetariano', 'sin_gluten'],
    wine: { type, pairingNote, servingTemp: type === 'Pedro Ximénez' || type === 'Oloroso' ? '12–14 °C' : '6–8 °C' },
    translations: tr({ description: en }, { description: fr }, { description: de }),
  });
}

function demoWines() {
  return [
    wine('fino', 1, 'Fino', 'Fino', 'Seco, punzante y salino. Crianza biológica bajo velo de flor.', 'Con atún encebollado, ensaladilla y aceitunas.',
      'Dry, sharp and saline. Biologically aged under a veil of flor.', 'Sec, vif et salin. Élevage biologique sous voile de flor.', 'Trocken, frisch und salzig. Biologisch unter Florhefe gereift.', 3, 'vino-copa'),
    wine('manzanilla', 2, 'Manzanilla', 'Manzanilla', 'La prima marinera del fino, criada en Sanlúcar. Fresca y delicada.', 'Con pescado, pulpo a la brasa y frituras.',
      'The seaside cousin of fino, aged in Sanlúcar. Fresh and delicate.', 'La cousine marine du fino, élevée à Sanlúcar. Fraîche et délicate.', 'Der maritime Verwandte des Fino aus Sanlúcar. Frisch und fein.'),
    wine('amontillado', 3, 'Amontillado', 'Amontillado', 'Empieza como fino y termina oxidativo: avellana, madera y salinidad.', 'Con riñones al Jerez y quesos curados.',
      'Starts as fino and ends oxidative: hazelnut, wood and salinity.', 'Commence comme un fino et finit oxydatif : noisette, bois, salinité.', 'Beginnt als Fino und reift oxidativ: Haselnuss, Holz, Salz.', 3.5),
    wine('oloroso', 4, 'Oloroso', 'Oloroso', 'Crianza oxidativa, seco y envolvente. Nuez, cuero y especias.', 'Con carrillada al oloroso y rabo de toro.',
      'Oxidatively aged, dry and full. Walnut, leather and spice.', 'Élevage oxydatif, sec et enveloppant. Noix, cuir, épices.', 'Oxidativ gereift, trocken und vollmundig. Walnuss, Leder, Gewürze.', 3.5, 'vino-brindis'),
    wine('palo-cortado', 5, 'Palo cortado', 'Palo cortado', 'El raro de la familia: la finura del amontillado con el cuerpo del oloroso.', 'Con carnes guisadas y sobremesa.',
      'The rare one: amontillado finesse with oloroso body.', 'Le rare de la famille : la finesse de l’amontillado, le corps de l’oloroso.', 'Die Rarität: Feinheit des Amontillado, Fülle des Oloroso.', 4.5),
    wine('pedro-ximenez', 6, 'Pedro Ximénez', 'Pedro Ximénez', 'Dulce natural de uva pasificada al sol. Pasa, higo y café.', 'Con el helado de pasas o el tocino de cielo.',
      'Naturally sweet from sun-dried grapes. Raisin, fig and coffee.', 'Doux naturel de raisins passerillés. Raisin sec, figue, café.', 'Natursüß aus sonnengetrockneten Trauben. Rosine, Feige, Kaffee.', 3.5),
  ];
}

// --------- Reservas ficticias (nombres y teléfonos inventados) ---------

function openDates(config, from, n) {
  const out = [];
  let d = from;
  for (let i = 0; out.length < n && i < 30; i++) {
    const ids = config.hours.weekly[String(weekday(d))] || [];
    if (ids.length) out.push({ date: d, shifts: ids });
    d = addDays(d, 1);
  }
  return out;
}

export function demoReservations(config, today = todayISO()) {
  const days = openDates(config, today, 6);
  const yest = addDays(today, -1);
  const pick = (i) => days[Math.min(i, days.length - 1)];
  const T = (d, shift, early) => (d.shifts.includes(shift) ? (shift === 'cena' ? (early ? '20:30' : '21:30') : (early ? '13:30' : '14:30')) : '14:00');
  const rows = [
    // [nombre, tel, día, turno/hora, comensales, zona, estado, origen, notas]
    ['María Fernández (demo)', '+34600000101', pick(0), 'comida', 2, 'interior', 'confirmada', 'web', 'Celebran aniversario.'],
    ['John Carter (demo)', '+44700900101', pick(0), 'comida-early', 4, 'terraza', 'confirmada', 'web', ''],
    ['Antonio Ruiz (demo)', '+34600000102', pick(0), 'cena', 6, 'interior', 'pendiente', 'web', 'Una persona celíaca en el grupo.'],
    ['Cliente WhatsApp (demo)', '+34600000103', pick(1), 'comida', 4, 'terraza', 'pendiente', 'whatsapp', 'Solicitud recogida por el asistente.'],
    ['Lucía Gómez (demo)', '+34600000104', pick(1), 'cena-early', 2, 'terraza', 'confirmada', 'whatsapp', ''],
    ['Familia Moreno (demo)', '+34600000105', pick(2), 'comida', 8, 'interior', 'pendiente', 'web', 'Trona para un bebé.'],
    ['Pierre Dubois (demo)', '+33600000106', pick(2), 'cena', 3, 'interior', 'confirmada', 'web', ''],
    ['Carmen Salas (demo)', '+34600000107', pick(3), 'comida', 2, 'terraza', 'cancelada', 'web', 'Cancelada por la clienta desde el enlace.'],
    ['Grupo Peña (demo)', '+34600000108', pick(3), 'cena', 10, 'terraza', 'rechazada', 'whatsapp', 'Sin hueco para 10 en terraza.'],
    ['Klaus Weber (demo)', '+49150000109', pick(4), 'comida-early', 2, 'interior', 'pendiente', 'web', ''],
    ['Rocío Navarro (demo)', '+34600000110', pick(5), 'comida', 5, 'interior', 'confirmada', 'panel', 'Reserva tomada por teléfono.'],
  ];
  const res = [];
  const mk = ([name, phone, d, slot, party, zone, status, origin, notes], date) => {
    const [shift, early] = slot.split('-');
    const time = T(d || { shifts: ['comida'] }, shift, !!early);
    const r = {
      id: uid('r_'), code: 'GAB-DEMO' + String(res.length + 1).padStart(2, '0'), token: randomToken(),
      name, phone, email: '', date: date || d.date, time, partySize: party, zone, notes,
      adminNotes: '', status, origin, tableIds: [], isDemo: true,
      consentAt: new Date().toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      history: [{ at: new Date().toISOString(), action: 'creada', by: origin === 'panel' ? 'personal' : origin, note: 'Dato de demostración' }],
    };
    if (['pendiente', 'confirmada'].includes(status)) {
      r.tableIds = findTables(config, res, r) || [];
      if (!r.tableIds.length) r.status = 'rechazada';
    }
    res.push(r);
  };
  rows.forEach((row) => mk(row));
  // Una reserva de ayer ya finalizada
  mk(['Paco Jiménez (demo)', '+34600000111', { shifts: ['cena'] }, 'cena', 4, 'terraza', 'finalizada', 'web', ''], yest);
  return res;
}

export function demoConversations(reservations) {
  const wa = reservations.find((r) => r.origin === 'whatsapp' && r.status === 'pendiente');
  const now = Date.now();
  const at = (minAgo) => new Date(now - minAgo * 60000).toISOString();
  const c1 = { id: 'c_demo1', phone: '+34600000103', name: 'Cliente WhatsApp (demo)', mode: 'bot', isDemo: true, lastMessageAt: at(40), unread: 0, state: {} };
  const c2 = { id: 'c_demo2', phone: '+34600000112', name: 'Cliente (demo)', mode: 'humano', isDemo: true, lastMessageAt: at(15), unread: 1, state: {}, handoffReason: 'Pide hablar con el encargado por un evento' };
  const m = (convId, role, text, minAgo, extra = {}) => ({ id: uid('m_'), conversationId: convId, role, text, at: at(minAgo), ...extra });
  const messages = [
    m('c_demo1', 'cliente', 'Hola, ¿tenéis mesa para cuatro personas mañana?', 50),
    m('c_demo1', 'asistente', '¡Buenas! Claro, vamos a comprobarlo. ¿Preferís comer en la terraza o en el interior?', 50, { tools: [] }),
    m('c_demo1', 'cliente', 'En la terraza.', 48),
    m('c_demo1', 'asistente', `Perfecto. Para mañana en terraza tengo hueco a las ${wa?.time || '14:30'}. ¿Os viene bien? Si es así, dime un nombre para la reserva.`, 48, { tools: ['consultar_disponibilidad'] }),
    m('c_demo1', 'cliente', 'Sí, a nombre de Cliente WhatsApp', 45),
    m('c_demo1', 'asistente', `Listo. He registrado tu solicitud con el código ${wa?.code || 'GAB-DEMO04'}. Está pendiente: el restaurante la revisa y te confirmamos por aquí. ¡Gracias!`, 44, { tools: ['registrar_solicitud_reserva'] }),
    m('c_demo2', 'cliente', 'Buenas, queremos hacer una comida de empresa de 25 personas, ¿podéis?', 20),
    m('c_demo2', 'asistente', 'Para grupos de ese tamaño prefiero pasarte con el equipo del restaurante, que te lo organiza mejor. Te atiende una persona en cuanto pueda.', 19, { tools: ['transferir_a_humano'] }),
    m('c_demo2', 'sistema', 'Conversación transferida a atención humana.', 19),
    m('c_demo2', 'cliente', 'Vale, gracias, espero.', 15),
  ];
  return { conversations: [c1, c2], messages };
}

export function buildDemoState(today = todayISO()) {
  const config = demoConfig();
  const reservations = demoReservations(config, today);
  const { conversations, messages } = demoConversations(reservations);
  return {
    config,
    categories: demoCategories(),
    products: demoProducts(),
    reservations,
    conversations,
    messages,
    errors: [
      { id: uid('e_'), at: new Date().toISOString(), service: 'whatsapp', code: 'credenciales_pendientes', message: 'WhatsApp Business no está conectado: faltan credenciales de Meta. Integración pendiente.', isDemo: true },
    ],
    audit: [],
    notifications: reservations.filter((r) => r.status === 'pendiente').map((r) => ({ id: uid('n_'), at: r.createdAt, type: 'nueva_reserva', reservationId: r.id, read: false, text: `Nueva solicitud (${r.origin}): ${r.name}, ${r.partySize} pax, ${r.date} ${r.time}` })),
    seededAt: new Date().toISOString(),
  };
}
