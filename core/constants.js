// Constantes de dominio compartidas por servidor y cliente.
// Los alérgenos son los 14 del Reglamento (UE) 1169/2011. Sus nombres están
// traducidos a mano en este diccionario: NUNCA se generan con IA.

export const LANGS = ['es', 'en', 'fr', 'de'];
export const LANG_LABELS = { es: 'Español', en: 'English', fr: 'Français', de: 'Deutsch' };

export const ALLERGENS = {
  gluten: { es: 'Gluten', en: 'Gluten', fr: 'Gluten', de: 'Gluten', icon: '🌾' },
  crustaceos: { es: 'Crustáceos', en: 'Crustaceans', fr: 'Crustacés', de: 'Krebstiere', icon: '🦐' },
  huevo: { es: 'Huevo', en: 'Egg', fr: 'Œuf', de: 'Ei', icon: '🥚' },
  pescado: { es: 'Pescado', en: 'Fish', fr: 'Poisson', de: 'Fisch', icon: '🐟' },
  cacahuetes: { es: 'Cacahuetes', en: 'Peanuts', fr: 'Arachides', de: 'Erdnüsse', icon: '🥜' },
  soja: { es: 'Soja', en: 'Soy', fr: 'Soja', de: 'Soja', icon: '🫘' },
  lacteos: { es: 'Lácteos', en: 'Milk', fr: 'Lait', de: 'Milch', icon: '🥛' },
  frutos_cascara: { es: 'Frutos de cáscara', en: 'Tree nuts', fr: 'Fruits à coque', de: 'Schalenfrüchte', icon: '🌰' },
  apio: { es: 'Apio', en: 'Celery', fr: 'Céleri', de: 'Sellerie', icon: '🥬' },
  mostaza: { es: 'Mostaza', en: 'Mustard', fr: 'Moutarde', de: 'Senf', icon: '🟡' },
  sesamo: { es: 'Sésamo', en: 'Sesame', fr: 'Sésame', de: 'Sesam', icon: '⚪' },
  sulfitos: { es: 'Sulfitos', en: 'Sulphites', fr: 'Sulfites', de: 'Sulfite', icon: '🍷' },
  altramuces: { es: 'Altramuces', en: 'Lupin', fr: 'Lupin', de: 'Lupinen', icon: '🌼' },
  moluscos: { es: 'Moluscos', en: 'Molluscs', fr: 'Mollusques', de: 'Weichtiere', icon: '🐙' },
};

export const DIETARY = {
  vegetariano: { es: 'Vegetariano', en: 'Vegetarian', fr: 'Végétarien', de: 'Vegetarisch' },
  vegano: { es: 'Vegano', en: 'Vegan', fr: 'Végan', de: 'Vegan' },
  sin_gluten: { es: 'Sin gluten', en: 'Gluten-free', fr: 'Sans gluten', de: 'Glutenfrei' },
};

export const RESERVATION_STATUSES = ['pendiente', 'confirmada', 'rechazada', 'cancelada', 'finalizada'];
// Estados que ocupan mesa: una solicitud pendiente también bloquea capacidad,
// así nunca se aceptan más solicitudes de las que caben.
export const ACTIVE_STATUSES = ['pendiente', 'confirmada'];
export const ORIGINS = ['web', 'whatsapp', 'panel'];

export const STATUS_LABELS = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
  finalizada: 'Finalizada',
};

export const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const TIMEZONE = 'Europe/Madrid';
