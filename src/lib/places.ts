/**
 * Places people name that no stop is called after ("Gran Vía", "Renfe"), with the stops that serve
 * them, best first. Checked by hand against OpenStreetMap and the operator's stops (18 Dec 2026).
 * Kept in the app: nothing typed in the search leaves the phone.
 */
export interface Place {
  /** Heading over its stops: "Cerca del Espolón". */
  title: string;
  /** Ways of saying it. Every word typed must start a word of one of them. */
  names: string[];
  /** Stop ids, best first. */
  stops: string[];
  /** Where it is, for the distance to each stop; left out for streets, towns and districts. */
  at?: { lat: number; lon: number };
  /** Goes before stops of that very name: "Villamediana" is also a street in the centre. */
  first?: boolean;
}

export const PLACES: Place[] = [
  // Centre
  { title: "Cerca del Espolón", names: ["el Espolón", "paseo del Espolón"], stops: ["104", "103", "809"], at: { lat: 42.46468, lon: -2.4455 } },
  { title: "En Gran Vía", names: ["Gran Vía Juan Carlos I"], stops: ["61", "81", "154", "21", "43"] },
  { title: "Cerca del Teatro Bretón", names: ["teatro Bretón de los Herreros"], stops: ["809", "81", "61"], at: { lat: 42.46488, lon: -2.44851 } },
  { title: "Cerca del Museo de La Rioja", names: ["museo de La Rioja"], stops: ["809", "840"], at: { lat: 42.4658, lon: -2.44877 } },
  { title: "Cerca de la Biblioteca de La Rioja", names: ["biblioteca de La Rioja"], stops: ["840", "845", "809"], at: { lat: 42.46658, lon: -2.44907 } },
  { title: "Cerca del Parlamento de La Rioja", names: ["parlamento de La Rioja"], stops: ["840", "845", "809"], at: { lat: 42.46648, lon: -2.44954 } },
  { title: "Cerca del Puente de Piedra", names: ["puente de Piedra"], stops: ["506", "507"], at: { lat: 42.47058, lon: -2.44395 } },
  // Health
  { title: "En Cascajos", names: ["barrio de Cascajos"], stops: ["39", "135", "814"], first: true },
  { title: "Centro de salud Espartero", names: ["centro de salud General Espartero", "ambulatorio Espartero"], stops: ["653"], at: { lat: 42.45947, lon: -2.44318 }, first: true },
  { title: "Centro de salud Cascajos", names: ["centro de salud Cascajos", "ambulatorio Cascajos"], stops: ["814", "135", "39"], at: { lat: 42.4549, lon: -2.435 }, first: true },
  { title: "Centro de salud Siete Infantes", names: ["centro de salud Siete Infantes de Lara", "ambulatorio Siete Infantes de Lara"], stops: ["78", "144"], at: { lat: 42.45909, lon: -2.46104 }, first: true },
  { title: "Centro de salud Joaquín Elizalde", names: ["centro de salud Joaquín Elizalde", "ambulatorio Joaquín Elizalde"], stops: ["25", "231"], at: { lat: 42.4664, lon: -2.43205 }, first: true },
  { title: "Centro de salud Gonzalo de Berceo", names: ["centro de salud Gonzalo de Berceo", "ambulatorio Gonzalo de Berceo"], stops: ["138", "40"], at: { lat: 42.46666, lon: -2.46077 } },
  { title: "Centro de salud La Guindalera", names: ["centro de salud La Guindalera", "ambulatorio La Guindalera"], stops: ["602"], at: { lat: 42.45038, lon: -2.4567 }, first: true },
  { title: "Cerca del CARPA", names: ["CARPA", "centro de alta resolución"], stops: ["156", "159"], at: { lat: 42.46187, lon: -2.4305 } },
  // Errands and travel
  { title: "Cerca de las estaciones de tren y autobús", names: ["estación de autobuses", "estación de tren", "estación Renfe", "tren"], stops: ["611", "676"], at: { lat: 42.45755, lon: -2.44266 } },
  { title: "Cerca de la comisaría de Policía", names: ["comisaría de Policía Nacional"], stops: ["433", "837", "191"], at: { lat: 42.45127, lon: -2.4655 } },
  { title: "Cerca de Hacienda", names: ["Hacienda", "Agencia Tributaria"], stops: ["81", "61", "809"], at: { lat: 42.46455, lon: -2.44793 } },
  { title: "Cerca de la Delegación del Gobierno", names: ["delegación del Gobierno"], stops: ["809"], at: { lat: 42.46538, lon: -2.44623 } },
  { title: "Cerca de Extranjería", names: ["oficina de extranjería", "extranjeros"], stops: ["599", "189"], at: { lat: 42.45993, lon: -2.43441 } },
  { title: "Cerca de la oficina de empleo", names: ["oficina de empleo", "SEPE", "INEM", "paro"], stops: ["12", "59"], at: { lat: 42.464, lon: -2.44082 } },
  { title: "Cerca de los juzgados", names: ["juzgados", "juzgado"], stops: ["126", "31"], at: { lat: 42.46369, lon: -2.45826 } },
  // Studies
  { title: "Cerca de la Universidad", names: ["universidad de La Rioja"], stops: ["91", "92", "90", "55", "193", "210", "211"] },
  { title: "Cerca del instituto Sagasta", names: ["instituto Práxedes Mateo Sagasta", "IES Sagasta"], stops: ["69", "28", "803"], at: { lat: 42.46557, lon: -2.4428 } },
  { title: "Cerca del instituto D'Elhúyar", names: ["instituto Hermanos D'Elhúyar", "IES Elhúyar"], stops: ["189", "142"], at: { lat: 42.46154, lon: -2.43627 } },
  { title: "Cerca del instituto Batalla de Clavijo", names: ["instituto Batalla de Clavijo", "IES Batalla de Clavijo"], stops: ["844", "841"], at: { lat: 42.46939, lon: -2.45614 } },
  // Shops and sport
  { title: "Cerca del centro comercial Berceo", names: ["centro comercial Berceo"], stops: ["129", "84", "209", "208"], at: { lat: 42.46269, lon: -2.42055 } },
  { title: "Cerca de El Corte Inglés", names: ["El Corte Inglés"], stops: ["129", "84"], at: { lat: 42.4626, lon: -2.42156 } },
  { title: "Cerca del centro comercial Parque Rioja", names: ["centro comercial Parque Rioja"], stops: ["191", "190", "433"], at: { lat: 42.45205, lon: -2.4684 } },
  { title: "Cerca del Adarraga", names: ["polideportivo Adarraga"], stops: ["42", "228", "13"], at: { lat: 42.47253, lon: -2.45239 } },
  // Districts and towns
  { title: "En Yagüe", names: ["barrio de Yagüe"], stops: ["56", "83", "195", "201"] },
  { title: "En La Guindalera", names: ["barrio de La Guindalera"], stops: ["218", "222"] },
  { title: "En Villamediana de Iregua", names: ["Villamediana de Iregua"], stops: ["858", "597"], first: true },
  { title: "En Lardero", names: ["Lardero"], stops: ["38", "44", "99"], first: true },
];
