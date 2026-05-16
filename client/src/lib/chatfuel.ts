const CAIQUE_WHATSAPP_NUMBER = '351910603386';

export const openChatFuel = (message?: string) => {
  const greeting = message || 'Ola! Gostaria de mais informacoes sobre imoveis.';
  const whatsappUrl = `https://wa.me/${CAIQUE_WHATSAPP_NUMBER}?text=${encodeURIComponent(greeting)}`;
  window.open(whatsappUrl, '_blank');
};

export const openCaiqueWhatsApp = openChatFuel;

export const isChatFuelLoaded = (): boolean => {
  return true;
};
