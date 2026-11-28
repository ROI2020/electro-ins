// Datos del sitio. El build y el servidor de desarrollo reemplazan los marcadores
// con frontend/site.config.json (único lugar donde se cambian).
export const WHATSAPP_NUMBER = '%WA_NUMBER%';
export const whatsappUrl = (text) =>
  `https://wa.me/${WHATSAPP_NUMBER}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
