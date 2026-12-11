/**
 * Top 10 "Os Mais Vendidos", escolhido por curadoria. Os ids são linhas de
 * `catalogo_clientes` (o catálogo do link do WhatsApp); o /catalogo do site
 * usa os `codigo` dessas linhas para achar os mesmos produtos em products_cache.
 * "primeira"/"segunda" escolhe a foto inicial do card no /catalogo-clientes.
 */
export const MAIS_VENDIDOS_LISTA: { id: string; foto: "primeira" | "segunda" }[] = [
  { id: "2e41f8b0-bbe5-4127-9c63-b49859a2c0ca", foto: "segunda" },  // Garrafa Quencher 1,2L Canudo Inox
  { id: "b72a6742-313b-48ac-84d3-90f448d2a8c6", foto: "segunda" },  // Copo Térmico Cuia Premium 350 mL
  { id: "c9265e47-1d90-423b-94ff-658f13e2e9e9", foto: "primeira" }, // Mochila De Nylon Usb 20L (a mais barata)
  { id: "8ea735b4-c48e-4557-8b15-21c22d68396f", foto: "primeira" }, // Garrafa Led Termômetro 500 Ml
  { id: "04c91bbf-cbed-4937-b81f-96729763af76", foto: "primeira" }, // Kit Churrasco No Estojo C/ 2 Peças
  { id: "1ff86f83-6e28-43bb-9b09-387fb9398fb5", foto: "segunda" },  // Copo Térmico 473mL C/ Abridor
  { id: "f9226a67-26d2-4fa0-bb6b-dacd485cac0e", foto: "segunda" },  // Guarda-Chuva Automático
  { id: "93d613ec-5dec-4cf6-9df0-187caacf9212", foto: "segunda" },  // Bolsa Térmica 15L
  { id: "7e898310-cb14-439f-b5c3-7efebf46a8e0", foto: "segunda" },  // Kit Vinho 5Pçs Formato Garrafa
  { id: "ffe422eb-f2fe-445a-b12f-670daa75b104", foto: "primeira" }, // Fone De Ouvido Bluetooth
];
